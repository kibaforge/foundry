"""Small synthetic fixtures. Tests do not access the user's T3 installation."""
import json
from pathlib import Path
import sqlite3
import tempfile
import unittest

from telemetry import T3, PREFIX, build_view, label, path_key, stamp


class TelemetryTest(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        db = Path(self.folder.name) / "state.sqlite"
        self.writer = sqlite3.connect(db)
        self.writer.executescript("""
            CREATE TABLE projection_projects(project_id,title,workspace_root,deleted_at,archived_at);
            CREATE TABLE @threads(thread_id,project_id,title,payload_json,deleted_at,archived_at);
            CREATE TABLE @runs(run_id,thread_id,provider,status,requested_at,completed_at,payload_json);
            CREATE TABLE @turn_items(run_id,type,status,ordinal,updated_at,payload_json);
            CREATE TABLE @plans(run_id,payload_json);
            CREATE TABLE @runtime_requests(thread_id,status,resolved_at,kind);
            CREATE TABLE @subagents(child_thread_id,thread_id,run_id,status,provider,subagent_id,started_at,updated_at,completed_at);
            INSERT INTO projection_projects VALUES (1,'No project','scratch',null,null);
            INSERT INTO @threads VALUES (1,1,'New Conversation','{}',null,null);
            INSERT INTO @runs VALUES (1,1,'codex','running','2026-03-03T10:01:00Z',null,'{}');
            INSERT INTO @plans VALUES (1,'{"steps":[{"status":"completed","text":"Prepare"},{"status":"in_progress","text":"Build"}]}');
            INSERT INTO @turn_items VALUES (1,'file_change','completed',1,'2026-03-03T10:04:10Z',
                '{"changes":[{"path":"C:/projects/test/game.cpp"}],"diffStr":"PRIVATE_DIFF"}');
            INSERT INTO @turn_items VALUES (1,'command_execution','completed',2,'2026-03-03T10:04:11Z','{"input":"PRIVATE_COMMAND"}');
            INSERT INTO @turn_items VALUES (1,'user_message','completed',3,'2026-03-03T10:04:12Z','{"text":"PRIVATE_PROMPT"}');
        """.replace("@", PREFIX))
        self.t3 = T3(db)

    def tearDown(self):
        self.t3.close()
        self.writer.close()
        self.folder.cleanup()

    def change(self, query):
        self.writer.execute(query.replace("@", PREFIX))
        self.writer.commit()

    def sample(self):
        now, midnight = stamp("2026-03-03T10:05:00Z"), stamp("2026-03-03T00:00:00Z")
        value = self.t3.read({path_key("c:/projects/test"): "Test"}, now, midnight)
        return build_view(value, ({}, []), now, midnight, {}, {})

    def test_scratch_path_plan_and_privacy(self):
        data = self.sample()
        p = data["projects"][0]
        self.assertEqual(p["name"], "Test")
        self.assertEqual(p["workers"][0]["current"], "Build")
        self.assertEqual(p["workers"][0]["changes"], ["game.cpp"])
        self.assertNotIn("PRIVATE", json.dumps(data))
        self.assertNotIn("projects/test", json.dumps(data))
        self.assertFalse(self.t3.conn.in_transaction)
        with self.assertRaises(sqlite3.OperationalError):
            self.t3.conn.execute("DELETE FROM projection_projects")

    def test_approval_and_completion(self):
        self.change("INSERT INTO @runtime_requests VALUES(1,'pending',null,'approval')")
        first = self.sample()
        self.assertEqual((first["totals"]["waiting"], first["totals"]["running"]), (1, 0))
        self.change("UPDATE @runtime_requests SET status='resolved'")
        self.assertEqual(self.sample()["totals"]["running"], 1)
        self.change("UPDATE @runs SET status='completed',completed_at='2026-03-03T10:04:30Z'")
        final = self.sample()
        self.assertEqual((final["totals"]["done"], final["totals"]["running"]), (1, 0))
        self.assertEqual(final["events"][0]["kind"], "done")

    def test_subagent_only_once(self):
        self.change("INSERT INTO @subagents VALUES(2,1,1,'running','codex','child',null,null,null)")
        self.assertEqual(self.sample()["totals"]["running"], 2)
        self.change("INSERT INTO @threads VALUES(2,1,'Test child','{}',null,null)")
        self.change("INSERT INTO @runs VALUES(2,2,'codex','running','2026-03-03T10:04:00Z',null,'{}')")
        self.assertEqual(self.sample()["totals"]["running"], 2)

    def test_archived_hidden(self):
        self.change("UPDATE @threads SET archived_at='2026-03-03T10:04:00Z'")
        self.assertEqual(self.sample()["projects"], [])

    def test_no_plan_and_missing_database(self):
        self.change("DELETE FROM @plans")
        self.assertEqual(self.sample()["projects"][0]["workers"][0]["steps"], [])
        missing = Path(self.folder.name) / "missing.sqlite"
        with self.assertRaises(OSError):
            T3(missing).connect()
        self.assertFalse(missing.exists())
        self.assertNotIn("secret", label("Test https://example.invalid/secret"))
