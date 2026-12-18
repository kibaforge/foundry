"""Project only T3's local status metadata. No messages, command bodies or model API."""
import collections
import datetime as dt
import hashlib
import json
import ntpath
import os
from pathlib import Path
import re
import sqlite3
import subprocess

HOME = Path.home()
DB = HOME / ".t3/userdata/statev2.sqlite"
PREFIX = "orchestration_v2_projection_"
FINISHED = {"completed", "cancelled", "canceled", "interrupted", "failed", "aborted", "stopped", "succeeded", "closed"}
KINDS = {
    "command_execution": "Command", "file_change": "Edit", "dynamic_tool": "Tool",
    "mcp_tool_call": "Tool", "web_search": "Search", "todo_list": "Plan",
    "checkpoint": "Checkpoint", "subagent": "Delegate", "collab_tool_call": "Delegate",
}
# Never show command strings, paths, diff content, prompts or tool responses.
def label(text, n=110):
    value = " ".join(str(text or "").split())
    value = re.sub(r'(?i)(?:https?://|[a-z]:[\\/]|\\\\|/home/|/Users/)\S+', '…', value)
    value = re.sub(r'(?i)\b(?:sk-|gh[pousr]_|github_pat_|AKIA)\S+|[A-Za-z0-9_+/=-]{36,}', '•••', value)
    return value[:n].rstrip() + ("…" if len(value) > n else "")


def stamp(t):
    if not t:
        return 0
    try:
        return int(dt.datetime.fromisoformat(t.replace("Z", "+00:00")).timestamp() * 1000)
    except (ValueError, AttributeError, OverflowError, OSError):
        return 0


def uid(s):
    return hashlib.blake2s(str(s).encode(), digest_size=7).hexdigest()


def new_project(name):
    return dict(name=name, key=uid(name), threads=0, done=0, failed=0, commits=0,
                last=0, recent=[], workers=[], repos=0, gitAt=0, branch="")


def event(at, project, kind, text):
    return dict(at=at, project=project, kind=kind, text=text)


def path_key(path):
    return ntpath.normcase(ntpath.normpath(str(path or "")))


def classify(path, roots):
    p = path_key(path)
    for base, name in roots:
        if p == base or p.startswith(base + "\\"):
            return name
    return None


def discover(config, parent=HOME / "Projects"):
    """Look no deeper than direct children of each project. Never walk a worktree."""
    names = {k.casefold(): v for k, v in {**config.get("labels", {}), **config.get("groups", {})}.items()}
    ignore = set(config.get("ignore", []))
    folders, repos = {}, {}
    if parent.is_dir():
        for folder in sorted(parent.iterdir()):
            if folder.name in ignore or folder.name.startswith(".") or not folder.is_dir():
                continue
            name = names.get(folder.name.casefold()) or " ".join(
                w[:1].upper() + w[1:] for w in re.split("[-_ ]+", folder.name))
            folders[path_key(folder)] = name
            try:
                targets = [folder] if (folder / ".git").exists() else [
                    x for x in folder.iterdir() if x.is_dir() and (x / ".git").exists()]
                for repo in targets:
                    repos[repo] = name
                    folders[path_key(HOME / ".t3/worktrees" / repo.name)] = name
            except OSError:
                continue
    return folders, repos


def git(repo, *args):
    try:
        r = subprocess.run(["git", "--no-optional-locks", "--no-pager", "-C", str(repo), *args],
                           stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                           timeout=3, encoding="utf-8", errors="replace", creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
                           env={**os.environ, "GIT_TERMINAL_PROMPT": "0", "GIT_NO_LAZY_FETCH": "1"})
        return r.stdout.strip() if r.returncode == 0 else None
    except (OSError, subprocess.TimeoutExpired):
        return None


class Repos:
    """One lightweight HEAD check per unique repo. Git logs only when HEAD or the date changes."""
    def __init__(self):
        self.cache = {}

    def scan(self, repos, day):
        seen, data, events, hashes = set(), {}, [], set()
        for repo, name in repos.items():
            meta = repo / ".git"
            try:
                if meta.is_file():
                    base = repo / meta.read_text(encoding="utf8").strip().removeprefix("gitdir: ")
                    meta = (base / (base / "commondir").read_text().strip()).resolve() if (base / "commondir").is_file() else base
            except OSError:
                continue
            identity = (name, path_key(meta))
            if identity in seen:
                continue
            seen.add(identity)
            head = git(repo, "log", "-1", "--format=%H %ct", "HEAD")
            if not head or len(head.split()) != 2:
                continue
            sha, ts = head.split()
            if not ts.isdigit():
                continue
            if self.cache.get(repo, ())[:2] != (sha, day):
                raw = git(repo, "log", "--first-parent", "--since=" + day + "T00:00:00", "--format=%H %ct", sha)
                if raw is None:
                    continue
                branch = git(repo, "branch", "--show-current")
                self.cache[repo] = (sha, day, raw.splitlines(), label(branch, 38))
            _, _, rows, branch = self.cache[repo]
            p = data.setdefault(name, new_project(name))
            p["repos"] += 1
            if int(ts) * 1000 > p["gitAt"]:
                p.update(gitAt=int(ts) * 1000, last=int(ts) * 1000, branch=branch)
            for row in rows:
                sha1, t = row.split()
                if sha1 in hashes:
                    continue
                hashes.add(sha1)
                p["commits"] += 1
                if len(events) < 100 or p["commits"] < 5:
                    events.append(event(int(t) * 1000, name, "commit", "Committed " + sha1[:7]))
        return data, events


def read_plan(raw):
    try:
        steps = json.loads(raw or "[]")
        return [dict(text=label(step.get("text") or step.get("step"), 180),
                     state=step.get("status", "pending")) for step in steps if isinstance(step, dict)]
    except (ValueError, TypeError):
        return []


class T3:
    def __init__(self, db=DB):
        self.db = db
        self.conn = None
        self.signature = None
        self.cached = {}
        self.day = ""
        self.checked = 0
        self.history = []
        self.active = set()
        self.names = {}

    def query(self, sql, *params):
        return self.conn.execute(sql.replace("@", PREFIX), params)

    def connect(self):
        identity = self.db.stat().st_ino
        if self.conn and self.signature == identity:
            return
        self.close()
        self.conn = sqlite3.connect(self.db.resolve().as_uri() + "?mode=ro", uri=True, timeout=.15)
        self.conn.row_factory = sqlite3.Row
        self.conn.execute("PRAGMA query_only=ON")
        self.conn.execute("PRAGMA cache_size=-4096")
        self.conn.execute("PRAGMA temp_store=MEMORY")
        self.signature = identity
        self.checked = 0
        self.cached.clear()

    def close(self):
        if self.conn:
            self.conn.close()
            self.conn = None

    def detail(self, row, roots, now):
        rid = row["run_id"]
        live = row["status"] not in FINISHED
        if not live and rid in self.cached:
            return self.cached[rid]
        # Read the indexed run tail. Never select a raw tool payload or message.
        items = self.query("""SELECT type, status, updated_at,
            CASE WHEN type='file_change' AND status='completed' THEN
                coalesce(json_extract(payload_json,'$.changes[0].path'), json_extract(payload_json,'$.fileName')) END AS path
            FROM @turn_items WHERE run_id=? ORDER BY ordinal DESC LIMIT 240""", rid).fetchall()
        paths = [i["path"] for i in items if i["path"]]
        mapped = collections.Counter(v for v in (classify(path, roots) for path in paths) if v)
        guessed = mapped.most_common(1)[0][0] if mapped else self.names.get(rid)
        if guessed and live:
            self.names[rid] = guessed
        elif not live:
            self.names.pop(rid, None)
        plan = self.query("""SELECT json_extract(payload_json,'$.steps') FROM @plans
            WHERE run_id=? ORDER BY rowid DESC LIMIT 1""", rid).fetchone()
        steps = read_plan(plan[0]) if plan else []
        pending = None
        if live:
            pending = self.query("""SELECT kind FROM @runtime_requests WHERE thread_id=?
                AND resolved_at IS NULL AND status NOT IN ('resolved','cancelled','failed','rejected','completed','expired')
                ORDER BY rowid DESC LIMIT 1""", row["thread_id"]).fetchone()
        blocked = bool(pending) or row["status"] in ("waiting_for_input", "awaiting_approval", "waiting_for_approval", "waiting_for_user")
        state = ("waiting" if blocked else "queued" if row["status"] in ("queued", "pending", "scheduled") else
                 "running" if live else row["status"])
        title = label(row["title"], 105)
        if title.lower() in ("new conversation", "new thread", "untitled", ""):
            title = ""
        current = next((s["text"] for s in steps if s["state"] in ("in_progress", "running", "active")), "")
        changes = list(dict.fromkeys(label(ntpath.basename(f), 65) for f in paths))
        count = collections.Counter(i["type"] for i in items if i["type"] in KINDS and i["status"] == "completed")
        newest = max((stamp(i["updated_at"]) for i in items), default=0)
        started = stamp(row["start"]) or stamp(row["requested_at"])
        ended = stamp(row["completed_at"])
        action = next((i for i in items if i["type"] in KINDS and i["status"] == "running"), None)
        phase = {"file_change":"Editing", "command_execution":"Running a command", "web_search":"Searching",
                 "dynamic_tool":"Using a tool", "todo_list":"Updating plan"}.get(action["type"] if action else "", "Working")
        if blocked:
            phase = "Approval needed" if pending and "approv" in pending[0].lower() else "Input needed"
        elif state == "queued":
            phase = "Queued"
        elif not live:
            phase = state.capitalize()
        provider = {"claudeAgent":"Claude", "codex":"Codex", "claude":"Claude"}.get(row["provider"], label(row["provider"], 20))
        info = dict(id=uid(rid), title=title, provider=provider, model=label(row["model"], 36),
                    start=started, last=max(newest, ended, started), end=ended, state=state, phase=phase, steps=steps,
                    current=current, actions=sum(count.values()), capped=len(items) >= 240, changes=changes[:8],
                    edits=count["file_change"], commands=count["command_execution"], child=False)
        log = []
        for i in items:
            if i["status"] != "completed" or i["type"] not in KINDS:
                continue
            if i["type"] == "file_change" and i["path"]:
                log.append((stamp(i["updated_at"]), "edit", "Edited " + label(ntpath.basename(i["path"]), 65)))
            elif i["type"] == "todo_list":
                log.append((stamp(i["updated_at"]), "plan", "Updated the work plan"))
            elif i["type"] == "checkpoint":
                log.append((stamp(i["updated_at"]), "save", "Checkpoint saved"))
            elif i["type"] == "command_execution" and not any(x[1] == "command" for x in log):
                log.append((stamp(i["updated_at"]), "command", "Command completed"))
            if len(log) >= 10:
                break
        log.append((started, "start", provider + " started a run"))
        if ended:
            log.append((ended, "done" if state == "completed" else "stop", provider + " run " + state))
        info_log = (info, guessed, log)
        if not live:
            if len(self.cached) >= 150:
                self.cached.pop(next(iter(self.cached)))
            self.cached[rid] = info_log
        return info_log


    def read(self, folders, now, midnight):
        # One short-lived, consistent WAL read. No lingering cursor pins T3's writer.
        self.connect()
        self.conn.execute("BEGIN")
        try:
            return self._sample(folders, now, midnight)
        finally:
            self.conn.rollback()

    def _sample(self, folders, now, midnight):
        entries = self.query("""SELECT t.thread_id, t.title, p.title AS project, p.workspace_root,
            json_extract(t.payload_json,'$.worktreePath') AS path
            FROM @threads t JOIN projection_projects p USING(project_id)
            WHERE t.deleted_at IS NULL AND t.archived_at IS NULL
            AND p.deleted_at IS NULL AND p.archived_at IS NULL""").fetchall()
        projects = {}
        roots = dict(folders)
        threads = {}
        unassigned = set()
        for t in entries:
            path = path_key(t["workspace_root"])
            scratch = path in (path_key(HOME / ".t3/scratch"), path_key(HOME)) or t["project"] == "No project"
            name = "Scratch" if t["project"] == "No project" else label(t["project"], 55)
            if scratch:
                unassigned.add(t["thread_id"])
            elif path not in (".", "\\"):
                roots[path] = name
            threads[t["thread_id"]] = [name, t["title"], t["path"]]
        roots = sorted(roots.items(), key=lambda pair: -len(pair[0]))
        sql = """SELECT r.run_id, r.thread_id, r.provider, r.status, r.requested_at, r.completed_at,
            json_extract(r.payload_json,'$.startedAt') AS start, json_extract(r.payload_json,'$.modelSelection.model') AS model,
            t.title FROM @runs r JOIN @threads t USING(thread_id) WHERE """
        statuses = [s[0] for s in self.query("SELECT DISTINCT status FROM @runs") if s[0] not in FINISHED]
        live = self.query(sql + "r.status IN (" + ",".join("?" * len(statuses)) + ")", *statuses).fetchall() if statuses else []
        keys = {r["run_id"] for r in live}
        if self.day != midnight or self.active != keys or now - self.checked >= 30000:
            day = dt.datetime.fromtimestamp(midnight/1000, dt.timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")
            self.history = self.query(sql + """r.completed_at >= ?
                ORDER BY r.completed_at DESC""", day).fetchall()
            # Historical context without fetching old messages or resurrecting old failures.
            self.latest = self.query("""SELECT thread_id, max(coalesce(completed_at,requested_at)) t
                FROM @runs GROUP BY thread_id""").fetchall()
            self.day, self.active, self.checked = midnight, keys, now
        latest = {r["thread_id"]: stamp(r["t"]) for r in self.latest}
        children = self.query("""SELECT child_thread_id,thread_id,run_id,status,provider,subagent_id,started_at,updated_at
            FROM @subagents WHERE completed_at IS NULL""").fetchall()
        child_threads = {c["child_thread_id"] for c in children}
        active_threads = {r["thread_id"] for r in live}
        assignment, run_names, events = {}, {}, []
        for index, r in enumerate([*live, *self.history]):
            tid = r["thread_id"]
            if tid not in threads:
                continue
            name, _, worktree = threads[tid]
            active = r["run_id"] in keys
            info = None
            if active or index < len(live) + 40:
                info, guess, log = self.detail(r, roots, now)
                if tid in unassigned:
                    name = guess or classify(worktree, roots) or assignment.get(tid, name)
                assignment.setdefault(tid, name)
                events += [event(at, name, kind, text) for at, kind, text in log if at >= midnight]
            else:
                name = assignment.get(tid, name)
            run_names[r["run_id"]] = name
            p = projects.setdefault(name, new_project(name))
            if info:
                p["last"] = max(p["last"], info["last"])
                if active:
                    p["workers"].append({**info, "child": tid in child_threads})
                elif len(p["recent"]) < 5:
                    p["recent"].append(info)
            if not active:
                p["done"] += int(r["status"] in ("completed", "succeeded"))
                p["failed"] += int(r["status"] == "failed")
        for c in children:
            if c["status"] in FINISHED or c["child_thread_id"] in active_threads or c["run_id"] not in keys:
                continue
            name = run_names.get(c["run_id"])
            if name in projects:
                projects[name]["workers"].append(dict(id=uid(c["subagent_id"]), title="Subagent",
                    provider=label(c["provider"]), model="", start=stamp(c["started_at"]), last=stamp(c["updated_at"]),
                    end=0, state="running", phase="Working", child=True, steps=[], current="", actions=0, capped=False,
                    changes=[], edits=0, commands=0))
        for tid, (name, _, _) in threads.items():
            if tid not in latest and tid not in active_threads:
                continue
            name = assignment.get(tid, name)
            p = projects.setdefault(name, new_project(name))
            p["threads"] += 1
            p["last"] = max(p["last"], latest.get(tid, 0))
        return projects, events


def build_view(t3, gitdata, now, midnight, machine, source):
    projects, events = t3
    for name, g in gitdata[0].items():
        p = projects.setdefault(name, new_project(name))
        p.update({k:g[k] for k in ("commits", "gitAt", "repos", "branch")})
        p["last"] = max(g["gitAt"], p["last"])
    events.extend(e for e in gitdata[1] if midnight <= e["at"] <= now+1000)
    for p in projects.values():
        p["workers"].sort(key=lambda w: (w["state"] != "waiting", w["start"], w["id"]))
        p["waiting"] = sum(w["state"] == "waiting" for w in p["workers"])
        p["running"] = sum(w["state"] == "running" for w in p["workers"])
        p["queued"] = sum(w["state"] == "queued" for w in p["workers"])
    rows = sorted(projects.values(), key=lambda p: (-p["waiting"], -p["running"], -p["queued"], -p["last"], p["name"]))
    # Keep rapid edits legible. The expanded log still contains distinct events.
    events.sort(key=lambda e:e["at"], reverse=True)
    sums = {k:sum(p[k] for p in rows) for k in ("running", "waiting", "queued", "done", "failed", "commits")}
    return dict(generated=now, midnight=midnight, source=source, projects=rows, events=events[:65],
                machine=machine, totals=sums)
