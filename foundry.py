"""Windows host. A single local process owns the window and the temporary wake request."""
import argparse
import hashlib
import ctypes as C
from ctypes import wintypes as W
from concurrent.futures import ThreadPoolExecutor
from collections import deque
from datetime import datetime
import json
import logging
from logging.handlers import RotatingFileHandler
import os
from pathlib import Path
import shutil
import sqlite3
import subprocess
import time

from telemetry import HOME, T3, Repos, build_view, discover

ROOT = Path(__file__).resolve().parent
RUNTIME = ROOT / ".runtime"
FEED = RUNTIME / "feed.js"
kernel = C.WinDLL("kernel32", use_last_error=True)
user = C.WinDLL("user32", use_last_error=True)
kernel.CreateMutexW.restype = W.HANDLE
kernel.CreateMutexW.argtypes = [W.LPVOID, W.BOOL, W.LPCWSTR]
kernel.CloseHandle.argtypes = [W.HANDLE]
kernel.SetThreadExecutionState.argtypes = [W.DWORD]
kernel.SetThreadExecutionState.restype = W.DWORD
kernel.CreateToolhelp32Snapshot.restype = W.HANDLE
user.IsWindow.argtypes = [W.HWND]
user.IsWindowVisible.argtypes = [W.HWND]
user.GetWindowThreadProcessId.argtypes = [W.HWND, C.POINTER(W.DWORD)]
user.GetClassNameW.argtypes = [W.HWND, W.LPWSTR, C.c_int]
user.GetWindowTextW.argtypes = [W.HWND, W.LPWSTR, C.c_int]
user.GetForegroundWindow.restype = W.HWND
user.GetDC.argtypes = [W.HWND]
user.GetDC.restype = W.HDC
user.ReleaseDC.argtypes = [W.HWND, W.HDC]
user.ClientToScreen.argtypes = [W.HWND, C.POINTER(W.POINT)]
user.GetClientRect.argtypes = [W.HWND, C.POINTER(W.RECT)]
gdi = C.WinDLL("gdi32")
gdi.GetPixel.argtypes = [W.HDC, C.c_int, C.c_int]
gdi.GetPixel.restype = W.DWORD
user.ShowWindowAsync.argtypes = [W.HWND, C.c_int]
user.SetForegroundWindow.argtypes = [W.HWND]
user.IsIconic.argtypes = [W.HWND]
CONTINUOUS = 0x80000000
AWAKE = CONTINUOUS | 3
INTERVAL = 4
WINDOW = RUNTIME / "window.json"
DISPLAY_ID = hashlib.sha256(os.path.normcase(str(ROOT)).encode()).hexdigest()[:16]
TITLE = "foundry \u00b7 T3 Code"
STARTING_TITLE = f"{TITLE} \u00b7 {DISPLAY_ID}"


class Memory(C.Structure):
    _fields_ = [("size", W.DWORD), ("load", W.DWORD)] + [(s, C.c_ulonglong) for s in
        ("total", "avail", "page", "pageFree", "virt", "virtFree", "extended")]


class Process(C.Structure):
    _fields_ = [("size", W.DWORD), ("refs", W.DWORD), ("pid", W.DWORD), ("heap", C.c_size_t),
                ("module", W.DWORD), ("threads", W.DWORD), ("parent", W.DWORD), ("priority", W.LONG),
                ("flags", W.DWORD), ("name", W.WCHAR * 260)]


def builds():
    # Only executable names. Avoid WMI, command-line capture and per-tick child processes.
    snap = kernel.CreateToolhelp32Snapshot(2, 0)
    if snap == C.c_void_p(-1).value:
        return None
    entry = Process()
    entry.size = C.sizeof(entry)
    count = 0
    try:
        ok = kernel.Process32FirstW(W.HANDLE(snap), C.byref(entry))
        while ok:
            if entry.name.lower() in {"ninja.exe","msbuild.exe","cargo.exe","bazel.exe","rustc.exe",
                                      "cl.exe","clang.exe","clang-cl.exe","lld-link.exe","link.exe","cmake.exe"}:
                count += 1
            ok = kernel.Process32NextW(W.HANDLE(snap), C.byref(entry))
    finally:
        kernel.CloseHandle(snap)
    return count


class Machine:
    def __init__(self):
        self.times = None
        self.samples = deque(maxlen=45)
        self.sample()

    def sample(self):
        ticks = [C.c_ulonglong() for _ in range(3)]
        cpu = None
        if kernel.GetSystemTimes(*(C.byref(t) for t in ticks)):
            values = [t.value for t in ticks]
            if self.times:
                idle, system, work = [a-b for a, b in zip(values, self.times)]
                if system + work:
                    cpu = max(0, min(100, round(100*(1-idle/(system+work)), 1)))
                    self.samples.append(cpu)
            self.times = values
        mem = Memory()
        mem.size = C.sizeof(mem)
        ok = kernel.GlobalMemoryStatusEx(C.byref(mem))
        disk = shutil.disk_usage(ROOT.anchor)
        return dict(cpu=cpu, history=list(self.samples), used=round((mem.total-mem.avail)/2**30,1) if ok else None,
                    ram=round(mem.total/2**30,1) if ok else None, free=round(disk.free/2**30),
                    disk=round(disk.total/2**30), builds=builds())


def owns(hwnd, pid):
    current = W.DWORD()
    user.GetWindowThreadProcessId(hwnd, C.byref(current))
    return current.value == pid and user.IsWindow(hwnd)


def is_display(hwnd, pid, *, starting=False):
    if not owns(hwnd, pid):
        return False
    # Edge can create a transient, untitled widget before the app window.
    name = C.create_unicode_buffer(128)
    user.GetClassNameW(hwnd, name, len(name))
    title = C.create_unicode_buffer(256)
    user.GetWindowTextW(hwnd, title, len(title))
    return name.value == "Chrome_WidgetWin_1" and title.value.startswith(STARTING_TITLE if starting else TITLE)


def app_window():
    """Match this checkout's launch marker even if Chromium handed off to another PID."""
    found = []
    @C.WINFUNCTYPE(W.BOOL, W.HWND, W.LPARAM)
    def visit(hwnd, _):
        if not user.IsWindowVisible(hwnd):
            return True
        owner = W.DWORD()
        user.GetWindowThreadProcessId(hwnd, C.byref(owner))
        if owner.value and is_display(hwnd, owner.value, starting=True):
            found.append((owner.value, hwnd))
            return False
        return True
    user.EnumWindows(visit, 0)
    return found[0] if found else None


def unpainted(hwnd):
    """Test for a uniform dark client area only while our display is in front.
    All samples are discarded on return. No screenshots or colors are logged."""
    if user.GetForegroundWindow() != hwnd or user.IsIconic(hwnd):
        return False
    origin, rect = W.POINT(), W.RECT()
    if not user.GetClientRect(hwnd, C.byref(rect)) or not user.ClientToScreen(hwnd, C.byref(origin)):
        return False
    if rect.right < 360 or rect.bottom < 240:
        return False
    dc = user.GetDC(None)
    if not dc:
        return False
    try:
        first = None
        for x,y in ((3,4),(6,5),(4,7),(7,3),(2,6),(5,5)):
            pixel = gdi.GetPixel(dc, origin.x+rect.right*x//10, origin.y+rect.bottom*y//10)
            if pixel == 0xffffffff or pixel & 0xe0e0e0 or first is not None and pixel != first:
                return False
            first = pixel
        return user.GetForegroundWindow() == hwnd
    finally:
        user.ReleaseDC(None, dc)


def restore_paint(hwnd):
    # An occluded Chromium window can be visible to Win32 before it paints.
    if user.GetForegroundWindow() != hwnd or user.IsIconic(hwnd):
        return
    user.ShowWindowAsync(hwnd, 6)  # SW_MINIMIZE
    time.sleep(.28)
    user.ShowWindowAsync(hwnd, 9)  # SW_RESTORE
    time.sleep(.14)
    user.SetForegroundWindow(hwnd)
    logging.info("Restored an unpainted display")


def running_window():
    try:
        pid, hwnd = json.loads(WINDOW.read_text())
        if is_display(hwnd, pid):
            return pid, hwnd
    except (ValueError, TypeError, OSError):
        pass
    return None


def open_display(windowed, software_rendering=False):
    old = running_window() or app_window()
    if old:
        WINDOW.write_text(json.dumps(old))
        if user.IsIconic(old[1]):
            user.ShowWindowAsync(old[1], 9)
        user.SetForegroundWindow(old[1])
        return old
    roots = [os.environ.get(k) for k in ("ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA")]
    browser = next((Path(p)/b for b in ("Google/Chrome/Application/chrome.exe", "Microsoft/Edge/Application/msedge.exe")
                    for p in roots if p and (Path(p)/b).is_file()), None)
    if not browser:
        raise RuntimeError("Install Microsoft Edge or Google Chrome to open the display.")
    args = [str(browser), "--user-data-dir=" + str(RUNTIME/("display-"+browser.stem)), "--app=" + (ROOT/"index.html").as_uri() + "?host=" + DISPLAY_ID,
            "--no-first-run","--no-default-browser-check","--disable-sync","--disable-extensions",
            "--disable-background-networking","--disable-background-mode","--disable-default-apps",
            "--disable-backgrounding-occluded-windows",
            "--disable-features=CalculateNativeWinOcclusion,Translate,msEdgeSidebarV2,msUndersideButton,msStartupBoost",
            "--noerrdialogs","--window-size=1280,780" if windowed else "--start-fullscreen"]
    if software_rendering:
        args.append("--disable-gpu")
    startup = subprocess.STARTUPINFO()
    startup.dwFlags |= subprocess.STARTF_USESHOWWINDOW
    startup.wShowWindow = 1
    browser_app = subprocess.Popen(args, cwd=ROOT, startupinfo=startup)
    # The launcher can exit well before the window becomes visible after a
    # Chrome update, a profile handoff or a fast close/reopen.
    for _ in range(200):
        window = app_window()
        if window:
            WINDOW.write_text(json.dumps(window))
            logging.info("Display attached (launcher %s, owner %s)", browser_app.pid, window[0])
            return window
        time.sleep(.15)
    raise RuntimeError("No dashboard window appeared. Close any leftover Foundry window and reopen.")


def write_feed(data):
    tmp = FEED.with_suffix(".tmp")
    tmp.write_text("window.foundryReceive(" + json.dumps(data, ensure_ascii=True, allow_nan=False, separators=(",", ":")) + ");", encoding="utf8")
    for i in range(5):
        try:
            os.replace(tmp, FEED)
            return
        except PermissionError:
            if i == 4:
                raise
            time.sleep(.025)


def settings():
    try:
        return json.loads((ROOT / "local.json").read_text(encoding="utf-8-sig"))
    except (ValueError, OSError):
        return {}


def collect(args):
    cfg = settings()
    machine, t3, repos = Machine(), T3(), Repos()
    folders, paths = discover(cfg)
    pool = ThreadPoolExecutor(1)
    pending, next_git, gitdata, gitday = None, 0, ({}, []), ""
    if not args.once:
        pid, hwnd = open_display(args.windowed, cfg.get("software_rendering") is True)
    awake = False
    check_paint = time.monotonic() + 3
    repairs = 0
    last_error, sample = None, None
    try:
        while args.once or is_display(hwnd, pid):
            tick = time.monotonic()
            now = datetime.now()
            ms = int(now.timestamp()*1000)
            day = now.date().isoformat()
            midnight = int(now.replace(hour=0, minute=0, second=0, microsecond=0).timestamp()*1000)
            awake = bool(kernel.SetThreadExecutionState(AWAKE)) if not args.once else False
            if not args.once and tick >= check_paint:
                blank = unpainted(hwnd)
                if blank and repairs < 2 and owns(hwnd, pid):
                    restore_paint(hwnd)
                    repairs += 1
                if not blank:
                    repairs = 0
                check_paint = tick + (4 if blank else 28)
            if gitday != day:
                gitdata = ({}, [])
            if pending and pending.done():
                try:
                    gitdata = pending.result()
                except Exception:
                    logging.exception("Git refresh failed")
                    gitdata = ({}, [])
                pending = None
            if pending is None and (tick >= next_git or gitday != day):
                folders, paths = discover(cfg)
                pending = pool.submit(repos.scan, paths, day)
                next_git, gitday = tick + 90, day
                if args.once:
                    gitdata = pending.result()
            try:
                data = t3.read(folders, ms, midnight)
                error = None
            except (OSError, ValueError, sqlite3.Error, KeyError, TypeError) as exc:
                t3.close()
                data = ({}, [])
                error = type(exc).__name__
                if error != last_error:
                    logging.warning("T3 unavailable (%s). Will retry.", error)
            last_error = error
            sample = build_view(data, gitdata, ms, midnight, machine.sample(),
                                dict(online=not error, awake=awake, git=bool(gitdata[0]), interval=INTERVAL))
            try:
                write_feed(sample)
            except OSError:
                logging.warning("Could not refresh the local feed")
            if args.once:
                print(json.dumps(dict(online=not error, projects=len(sample["projects"]), **sample["totals"])))
                return
            stop = tick + INTERVAL
            while time.monotonic() < stop and is_display(hwnd, pid):
                time.sleep(min(.5, max(0, stop - time.monotonic())))
    finally:
        if not args.once:
            kernel.SetThreadExecutionState(CONTINUOUS)
            logging.info("Wake request released")
            if not is_display(hwnd, pid):
                WINDOW.unlink(missing_ok=True)
                FEED.unlink(missing_ok=True)
        t3.close()
        pool.shutdown(wait=False, cancel_futures=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--once", action="store_true", help="sample once without a window or wake request")
    parser.add_argument("--windowed", action="store_true")
    args = parser.parse_args()
    RUNTIME.mkdir(exist_ok=True)
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s",
                        handlers=[RotatingFileHandler(RUNTIME/"foundry.log", maxBytes=128000, backupCount=1)])
    lock = kernel.CreateMutexW(None, True, "Local\\T3Foundry_" + str(ROOT).replace("\\", "_").lower())
    if not lock:
        raise C.WinError(C.get_last_error())
    if C.get_last_error() == 183:
        old = running_window()
        if old and not args.once:
            if user.IsIconic(old[1]):
                user.ShowWindowAsync(old[1], 9)
            user.SetForegroundWindow(old[1])
        kernel.CloseHandle(lock)
        return
    error = None
    try:
        logging.info("Starting Foundry")
        collect(args)
    except Exception as exc:
        logging.exception("Startup or host failure")
        if args.once:
            raise
        error = str(exc)
    finally:
        kernel.ReleaseMutex(W.HANDLE(lock))
        kernel.CloseHandle(lock)
    # A modal error dialog must never keep subsequent shortcuts locked out.
    if error is not None:
        user.MessageBoxW(0, error + "\nSee .runtime\\foundry.log for details.", "Foundry", 16)


if __name__ == "__main__":
    main()
