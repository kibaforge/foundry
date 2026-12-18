# Bring foundry to your desktop

[Download the project](https://github.com/kibaforge/foundry/archive/refs/heads/main.zip) and extract the folder where you want it to live.

For the live display on Windows, install Python 3.11 or newer and have T3 Code and Chrome or Edge available. Double-click **[start.cmd](../start.cmd)**. The launcher creates the desktop shortcut and opens the port full screen. Normal shutdown releases the temporary display wake request. It leaves the power plan alone.

The wall shows up to two projects at a time. The instrument deck is one keystroke away with **D**. An optional key reference appears only when you ask for it with **?**.

For a look without T3 Code, open **[demo.html](../demo.html)** from the extracted folder. **[replay.html](../replay.html)** plays a short film about the same load taking two different journeys. Both use sample data and run locally in a browser.

## What the display measures

- Working includes running T3 runs and distinct active subagents. Queued work and open input requests are tracked separately. Completions count finished runs since local midnight. Several finishes close together can share one launch.
- The wall rotates through active projects in pairs every 14 seconds. During quiet periods it shows recent work. Each line shows at most four large work drones. The detailed view lists the underlying workers.
- A solid segment is a finished plan step. Stripes indicate work underway. A moving band means the leading worker has no step count to report. A finished run can leave other work outstanding in its project.
- Small courier traffic, energy cells, weather and delays are simulated. They never alter project status or grant approvals.
- Every four seconds the collector makes a short read-only query of T3's local SQLite projections. It retries unavailable sources and flags a stalled feed after 16 seconds.
- Git is optional. Every 90 seconds the app counts distinct first-parent commits from today on the checked-out revisions under `~/Projects`. It never fetches. Build processes are detected by executable name.
- Activity is sampled from up to 240 recent items per run. Details cover up to 40 finished runs today, with five shown per project.

## Local data

The reader uses project metadata, Git history and Windows counters. It never asks for conversation bodies, patches, command output or model completions. Plan steps, project names, thread titles and file basenames may be sensitive. **P** hides them on screen. They remain in the local feed.

The ignored `.runtime` directory holds the browser profile, current feed and diagnostic log. Normal shutdown removes the feed. A display check samples six points when foundry is in front. A uniform near-black frame can trigger a window restore. Samples are discarded immediately.

Optional `local.json` settings `labels` and `groups` map folders to display names. `ignore` lists folders to skip. Scratch threads can be grouped by recent edit paths. T3's internal schema can change across versions.

The display uses the browser's normal graphics acceleration. If a graphics driver has trouble painting the window, set `"software_rendering": true` in `local.json` and relaunch. This affects only the dedicated dashboard browser.

## Development

- `python foundry.py --windowed` opens a smaller display.
- `python foundry.py --once` writes one local sample without a window or wake request.
- `python -B -m unittest discover -s tests` checks the reader.
- `node --test tests/simulation.test.js` checks the simulation with Node 20 or newer.

The display has no package dependencies, hosted service or API key. See [the art notes](../assets/ART.md) for the original backdrops. The machinery, vehicles and effects are drawn locally in Canvas.
