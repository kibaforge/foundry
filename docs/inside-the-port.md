# How a late shipment arrives early

**Build the rules of the world. Leave room for the world to surprise you.**

The little experiment in [replay.html](../replay.html) uses the same port, couriers, cargo and drawing code as the wall display. Two identical sample crews work for three simulated minutes. The second run gets a single gust at 6.5 seconds. It has no other advantage.

![A carrier lowering a cell toward the shared quay](../assets/showcase/freight.webp)

## Start with one thing

A cell has a number, a birthplace and a short history. It can be in a rack, on a cable, in a rail car or in a courier's grip. It can be spent by a machine. Only one of those things can be true at a time.

That small constraint does a lot of work. When a crane picks up a cell, a courier can no longer take it. When the berth is busy, a second carrier has to wait or move on. If the stock on the two sides changes, the same hoist can move the other way.

## Give each actor a limited view

| Actor | What it perceives | What it can do |
| --- | --- | --- |
| Machine | Its reserve, workload, temperature and nearby air | Consume or generate cells, cool, vent, broadcast a need |
| Courier | A ring of neighboring signal values, close bodies and nearby pads | Steer, brake, take one cell or leave one |
| Train | Braking distance, grip, capacity and nearby berth signals | Coast, brake, wait, exchange cargo or continue |
| Hoist | Cable angle, remaining distance, local wind and clearance | Move, slow down, settle or transfer ownership |
| Work drone | Its project, queue, nearby loads and the shared landing pad | Carry a parcel, yield, park or wait for the load to settle |

The work drones and the smaller couriers have different jobs. Large drones represent real project state. The little couriers distribute simulated energy cells and can keep working while a project is idle.

## Let a road appear without drawing one

A machine with a surplus broadcasts a supply signal. A shortage sends another signal. Each cell in the air receives those signals from its neighbors. Distance weakens them.

An empty courier samples twelve nearby directions. A loaded courier follows demand instead. A pad becomes identifiable within 52 world units. A courier leaving a successful visit makes the return path easier for others to sense. That trace fades. Crowding, turbulence and the next pickup keep changing the answer.

This is **stigmergy**, coordination through marks left in a shared environment. A busy route is a pattern you can observe over many trips. There is no table assigning couriers to routes.

![Small service craft circulating between working machines](../assets/showcase/swarm.webp)

## Make the picture evidence

The motion of a load comes from gravity, cable length, acceleration, wind and damping. A hook waits for clearance. An approaching drone yields to a lowered sling. The train carries inertia and produces brake heat. Hot exhaust rises, moves with the local air and can condense. Wet track reduces grip, changing the next braking distance.

The same air moves steam, streamers and birds. The same inventory drives a station's speed and glow. The camera watches for handoffs, waiting crews and launches. All of this remains on the same side-view stage.

## Follow container 13

Open **[replay.html](../replay.html)** after extracting the folder. The film follows the marked blue cell. Both views start in the same state. The gust reaches the right-hand view alone.

| Handoff | Normal wind | One gust | Effect |
| --- | ---: | ---: | ---: |
| West quay | 8.80 s | 11.80 s | 3.00 s later |
| Train | 10.85 s | 13.80 s | 2.95 s later |
| East quay | 55.00 s | 57.75 s | 2.75 s later |
| Courier pickup | 97.05 s | 96.20 s | 0.85 s earlier |
| Workshop | 100.35 s | 99.65 s | **0.70 s earlier** |

The turn happens at the east quay. In the first run, the cell waits 42.05 seconds for courier 3. In the second it waits 38.45 seconds for courier 4. That 3.60-second reduction more than covers the delay. The gust also affects the other traffic. One experiment establishes what happened in this seed. It cannot show that wind usually helps.

During the last pickup, the ring around the courier reveals its sensing distance. The lights show nearby supply and demand signals. A warm locator follows the cell. The film skips quiet stretches of travel. The table uses simulation time.

## How to build more of this

1. **Pick a quantity that cannot appear twice.** Give it a location, capacity and lifetime.
2. **Keep the rule local.** Define how one actor senses one condition and changes one thing. Make the rule work in both directions where appropriate.
3. **Couple two systems through shared state.** Heat changes air. Air changes grip. Grip changes the next arrival.
4. **Leave visible evidence.** Design a silhouette, sound or motion for a real change in state. The observer should be able to predict something from it.
5. **Hold the starting world constant.** Change one boundary condition. Record identities and handoff times. A story worth showing is one you can trace back to the rules.

### What is authored

The landscape, station locations, train track, character art, sensing rules, initial inventory and camera vocabulary are designed. Launches deliberately celebrate a real completion. The courier assignments, handoff times, bottlenecks and observed time reversal come from the simulation. The air field and winches are compact approximations designed for a desktop display.

The yard advances at 60 steps per simulated second. The port advances every third step. The camera samples both. Motion pauses when the view is paused or hidden. A display refresh starts a new port. The live T3 feed is independent of the simulation.

Read [port.js](../port.js) for the shared world, [yard.js](../yard.js) for the work drones, [director.js](../director.js) for the camera and [experiment.js](../experiment.js) for the two measurements. Run `node --test tests/simulation.test.js` to check conservation, clearance, timing and the effect of changing one input.
