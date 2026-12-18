<div align="center">

<img src="assets/mark.svg" width="52" alt="">

# foundry

**See your coding agents at work from across the room.**

[Download for Windows](https://github.com/kibaforge/foundry/archive/refs/heads/main.zip) · [Get started](#get-started) · [Controls](#controls)

</div>

![Animated demo of foundry. A cargo airship passes over a working factory and a rocket lifts off when an agent finishes.](assets/harbor-shift.webp)

<div align="center">

**Working agents power the line. A finished run launches a rocket.**<br>
A parked drone under an amber beacon needs your input.

<sub>Recorded in the app with fictional projects. No model calls. No dashboard server.</sub>

</div>

## Get started

On a Windows PC with **T3 Code**, **Python 3.11+** and **Edge or Chrome**, unzip the download and double-click **`start.cmd`**. Keep the folder where you want it. The launcher adds a desktop shortcut and opens the display full screen.

Want a quick look first? Open [`index.html`](index.html) from the extracted folder and add `?demo` to the end of its address. Demo mode uses bundled sample data and leaves Windows power settings alone.

## One key brings you closer

Press **D** for the control room. Pick a project to see the current step, completed steps, recent edits and run times. Press **D** again to step back.

![The control room at night, showing plans, activity and computer health with demo data](assets/control-room.png)

## Controls

| Key | Action |
| --- | --- |
| **D** | Switch between the wall and detailed views |
| **P** | Hide names, plan text and filenames |
| **F** | Watch the scenery without readouts |
| **Space** | Pause or resume motion |
| **A** · **←** **→** | Browse all projects and change pages |
| **H** · **I** | Open activity history or check the data sources |
| **?** · **Esc** | Show controls or dismiss an open panel |
| **F11** · **Alt+F4** | Toggle full screen or close the display |

When the window closes, the temporary Windows wake request ends. No power plan changes. No background service.

<details>
<summary><strong>What the numbers mean</strong></summary>

- **Working** counts running T3 runs and distinct active subagents. Queued runs and open input requests are separate. **Done** counts completed runs since local midnight.
- Each lit segment is a completed plan step. Stripes show the step in progress. A fully striped line means the agent has no step count to report. A check means the run finished.
- The wall cycles through pairs of active projects every 14 seconds. During quiet periods it shows recent work. Select a name to inspect the individual agents.
- The collector opens the local T3 database in read-only mode every four seconds using a short transaction. If the database is missing or incompatible, foundry shows an offline state and retries automatically. The UI marks a stalled feed after 16 seconds.
- Scratch threads can be grouped by the paths of recently edited files. Project names come from T3 and the local Projects folder. Optional `local.json` keys `labels` and `groups` map folder names to display names. `ignore` lists local folders to skip.
- Git is optional. Every 90 seconds foundry checks local repositories under `~/Projects`. The count covers distinct first-parent commits on the checked-out revisions today. It never fetches. Build processes are detected by executable name.
- Activity is a recent sample. Action counts use the latest 240 items per run. Details cover up to 40 recent finished runs today, with five shown per project. A run can finish before its whole project is complete.

</details>

<details>
<summary><strong>Local data and development</strong></summary>

The collector reads T3's SQLite projections, Git history and Windows counters. It never requests conversation bodies, patches, command output or model completions. Project names, thread titles, plan text and file basenames may be sensitive. **P** hides them on screen. It does not remove them from the local feed.

The ignored `.runtime` directory holds the temporary feed, browser profile and rotating diagnostic log. Normal shutdown removes the feed. No model key, package install, cloud service or scheduled job is needed. T3's internal schema may change between versions.

- `python foundry.py --windowed` opens a smaller window.
- `python foundry.py --once` tests the local reader without requesting wakefulness. It leaves the local sample on disk.
- `python -m unittest discover -s tests` runs isolated telemetry tests.
- `assets/ART.md` records how the static landscape was made. The machinery, weather, flight paths and effects run in Canvas.

</details>

<sub>Tip · The orange shift supervisor on the center platform likes attention.</sub>
