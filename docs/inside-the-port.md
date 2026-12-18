# Where the traffic comes from

**Build the rules of the world. Leave room for the world to surprise you.**

The [short film](../replay.html) uses the port's own machines and couriers. Follow a blue cell through a shift. Its journey depends on what everyone else is doing.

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

## The handoff nobody assigned

A blue cell comes down from the ship. A gust keeps it swinging, and the hoist holds it until the cable steadies. While the train waits, other work continues across the harbor. The supply signals at the far quay change. A different courier reaches the load. The late shipment can arrive first.

Both crews follow the same rules. Neither knows which container the camera is watching. The animation makes the outcome visible. The [reproducible experiment](../experiment.js) and [test suite](../tests/simulation.test.js) keep the underlying journey inspectable.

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
