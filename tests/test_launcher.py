"""Windows host tests. No real browser, T3 database or display changes."""
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import Mock, patch

if sys.platform == "win32":
    import foundry


@unittest.skipUnless(sys.platform == "win32", "Windows desktop host")
class LauncherTests(unittest.TestCase):
    def test_profile_handoff_after_launcher_exits(self):
        # A stale window record, a launcher which has already exited, then
        # two polls before Chrome's real app window becomes visible.
        with tempfile.TemporaryDirectory() as td:
            folder = Path(td)
            chrome = folder / "Google/Chrome/Application/chrome.exe"
            chrome.parent.mkdir(parents=True)
            chrome.touch()
            record = folder / "window.json"
            record.write_text("[100, 201]")
            launcher = Mock(pid=300)
            launcher.poll.return_value = 0
            with patch.dict(foundry.os.environ, {"ProgramFiles(x86)": td}), \
                 patch.object(foundry, "WINDOW", record), \
                 patch.object(foundry, "is_display", return_value=False), \
                 patch.object(foundry, "app_window", side_effect=[None, None, None, (400, 501)]), \
                 patch.object(foundry.subprocess, "Popen", return_value=launcher) as spawn, \
                 patch.object(foundry.time, "sleep"):
                self.assertEqual(foundry.open_display(False), (400, 501))
            self.assertEqual(json.loads(record.read_text()), [400, 501])
            command = spawn.call_args.args[0]
            self.assertIn("--start-fullscreen", command)
            self.assertIn("--app=" + (foundry.ROOT / "index.html").as_uri() + "?host=" + foundry.DISPLAY_ID, command)

    def test_recover_waiting_window_without_opening_a_second_one(self):
        with tempfile.TemporaryDirectory() as td, \
             patch.object(foundry, "WINDOW", Path(td) / "window.json"), \
             patch.object(foundry, "app_window", return_value=(400, 501)), \
             patch.object(foundry, "user") as user, \
             patch.object(foundry.subprocess, "Popen") as spawn:
            self.assertEqual(foundry.open_display(False), (400, 501))
            spawn.assert_not_called()
            user.SetForegroundWindow.assert_called_once_with(501)

    def test_ignore_unrelated_dashboard_tabs(self):
        def matches(title):
            with patch.object(foundry, "user") as user, patch.object(foundry, "owns", return_value=True):
                user.GetClassNameW.side_effect = lambda h, b, n: setattr(b, "value", "Chrome_WidgetWin_1")
                user.GetWindowTextW.side_effect = lambda h, b, n: setattr(b, "value", title)
                return foundry.is_display(2, 1, starting=True)
        self.assertFalse(matches(foundry.TITLE))
        self.assertFalse(matches(foundry.TITLE + " · live"))
        self.assertTrue(matches(foundry.STARTING_TITLE + " - Chromium"))
