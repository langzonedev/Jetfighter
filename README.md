# Jetfighter — Lang Systems

**[Play Jetfighter](https://langzonedev.github.io/Jetfighter/)** · [Lang Systems Arcade](https://arcade.langsystems.com.au/#games)

A bright coastal free-flight sandbox with an original stylised F-35A-inspired mesh. Take off from the runway or start airborne, explore the coast, and practise aerobatics and landings. Arcade flight approximation, not a simulator or flight training aid.

| Action | Touch / mouse | Keyboard |
|---|---|---|
| Bank / coordinated turn | Drag the left side horizontally | A/D or arrows for roll, Z/C for gentler turns |
| Pitch | Pull down on the left side to climb, push up to descend | S / down arrow climbs; W / up arrow dives |
| Throttle | Slide the right side up/down; setting persists | E / Shift to add thrust, Q / Ctrl to reduce it |
| Hold attitude | Release left gesture; counter-steer to level | Release steering; counter-steer to level |
| Fire | Tap the centre for a missile or hold for the cannon | Tap / hold Space |
| Pause | Pause control | Esc / P |
| Restart | Menu, or Retry Coastal Run | R |

Runway start: increase thrust and pull back on the left touch zone once speed builds. For landing, line up with the runway, reduce thrust, descend gently, level the wings. Landing envelope is intentionally arcade-forgiving. Low speed reduces control and produces sink. Audio is optional and off by default. Landscape recommended.

**Coastal Run** starts in the air, lined up with the first of six gates. Fly through each gate in order, follow the edge chevron when a gate slips out of view, and beat your best time on this device. The small green flight-path marker shows where the jet is travelling. Make gentle corrections with partial stick input or Z/C on a keyboard, and use the vertical-speed and gear readouts on low approaches.

## Run / verify

`python3 -m http.server 8080` then open http://localhost:8080. `npm run check && npm test` (Node 22; no package installation). Service worker requires HTTP localhost or HTTPS. No accounts, analytics, external runtime dependencies, or assets.

## Deployment

Workflow validates then uploads static files to Pages. If automatic enablement is denied, select Settings → Pages → GitHub Actions and rerun. GitHub Pages serves the build linked by the Arcade. See [handoff](docs/HANDOFF.md), [acceptance](docs/ACCEPTANCE_CRITERIA.md) and [team](docs/AGENT_TEAM.md).

### v0.1.1 — flight feel
Inverted pitch follows aircraft-stick convention on touch and keyboard. A closer, aircraft-relative chase boom removes extra distance caused by world-position damping, while a wider, speed-responsive rectilinear lens preserves scenery without strong fisheye distortion. Close all game tabs or the installed app and reopen after deployment to activate the new offline cache.

### v0.2.0 — aerobatic flight envelope
Small stick deflections bank and pitch normally. Hold full sideways input with pitch neutral for a continuous axial roll; hold full pull or push with bank neutral for a continuous loop when speed and altitude allow. Combine bank and pull to tighten a coordinated turn without triggering an axial roll. Release to recover toward level. Zero thrust now decays toward zero airspeed, with sink and reduced authority; full thrust/afterburner rebuild energy. Climb and manoeuvre loads cost speed; gravity helps acceleration in a dive. These are intentionally arcade approximations. Start high and fast to explore aerobatics. Keyboard full deflection also triggers sustained manoeuvres. No additional HUD controls.

### v0.3.0 — cinematic arcade flight
Supersedes v0.2.0 manoeuvre entry restrictions: full single-axis deflection immediately starts a continuous roll or loop in the air, at any speed or altitude. Diagonal bank + pull gives a sharp turn. Partial input remains intuitive; release levels the aircraft. Full throttle gives immediate acceleration, punchier engine and exhaust, a wider chase lens and stronger motion cues; idle is noticeably slower/heavier without taking steering away. Terrain contact remains consequential. The model is intentionally cinematic, not a flight simulator. Actual trees are scenery, not individual colliders in this slice.

### v0.3.1 — locked chase camera and smooth attitude control
Supersedes automatic self-levelling. Releasing the stick smoothly stops rotation and holds the resulting attitude; counter-steer to level out. Small deflections are finely graduated and full deflections permit continuous rolls/loops. Diagonal bank/pull blends into a coordinated turn. The camera rides the jet's actual local rear frame, including roll, with a restrained boost boom/FOV change and terrain clearance. Interpolated rendering shares one aircraft pose with the camera.

### v0.3.2 — hands-off flight
Releasing the flight stick smoothly brakes pitch, roll and coordinated yaw within a short interval. It holds the resulting heading and attitude rather than continuing to bank-turn or seeking a level view. Powered flight and the aircraft-relative camera remain unchanged. Counter-steer to adjust attitude. Check the footer version after reopening; installed PWAs may still show the previous offline cache until all instances close.

### v0.4.0 — local flight controls and cinematic camera
Pull back/down pitches toward the canopy even when inverted; push forward/up pitches away. Right/left roll in the corresponding direction. Neutral holds attitude. Camera follows the jet with bounded damped roll/pitch lag and lateral kick. Thrust unchanged.

### v0.4.1 — isolated pitch and world-fixed clouds
Pure pitch never drives lateral camera kick; deliberate diagonal controls and rolls still do. Touch input filters small accidental cross-axis thumb drift while preserving intentional diagonal gestures. Cloud silhouettes are fixed world-space geometry projected like terrain, not screen-aligned ellipses. A banked aircraft naturally pitches in its own plane, not necessarily the world's vertical plane.

### v0.4.2 — solid terrain and cinematic impact
Opaque land, trees, runways and buildings share a depth-tested WebGL layer, with a heightfield-aware Canvas fallback. Fixed terrain tessellation preserves the shape across quality changes. Ground impact triggers a 3.2-second cinematic with fireball, debris, sparks and smoke, a gentle impact camera, optional crash audio, then the normal restart menu. Flight control and throttle tuning unchanged.

### v0.4.3 — impact framing
Elevated three-quarter impact camera, wider view and denser smoke make the crash readable instead of engulfing the chase camera. No change to flight or world depth rendering.

### v0.5.0 — dry-land touchdown and water impacts
Preserves runway landing and adds survivable grass landings, rough touchdown deceleration, taxi off runway and re-launch. Land on suitable dry ground with a reasonable descent and attitude. Water contact always crashes with spray, brief flames and skipping debris. Individual scenery remains non-collidable.

### v0.5.1 — animated tricycle undercarriage
Three modeled wheels, struts and opening bay doors extend below the fuselage. Automatic retraction after gaining clearance on takeoff and extension on low approaches, with hysteresis to prevent flicker. Grounded visual pose compensates for wheel clearance. Flight forces and landing tolerances are unchanged.

### v0.5.2 — visible gear-down stance
Wider, rearward main wheels and longer oleo struts create clear separation below the fuselage. A lower gear-down chase position and ground contact shadow reveal the wheels in portrait and landscape, while cruise camera and flight physics remain unchanged. Browser pixel regression verifies both visible tire silhouettes beneath the jet.

### v0.5.3 — automatic browser updates
Online launches bypass cached HTML; offline launches use the last verified complete release. Assets are fingerprinted by release, and the service worker verifies every file before activation. Updates install automatically and only reload a safe menu, never an active flight. After changing shipped files, run `npm run release:stamp` and commit the generated tags and release.json; main CI rejects mismatched fingerprints and tests a real upgrade from a cached earlier release. Legacy cache-first browsers may need one final reopen during migration. GitHub Pages publication and CDN propagation are separate from a commit.

### v0.5.4 — articulated flight controls
Aircraft-local hinged wing flaperons, horizontal tail stabilators and twin vertical-tail rudders move with pitch, bank and steering. Surfaces settle smoothly to neutral; wing flaperons droop with gear deployment for approach/takeoff. Existing low-poly silhouette retained and flight physics unchanged. Release fingerprint regenerated for automatic updates.

### v0.5.5 — speed and sound
Denser coordinate-fixed terrain detail and vegetation, speed-dependent field of view, distance-driven peripheral airflow streaks, afterburner plume and wingtip vapour increase optical flow without modifying flight forces, speed or controls. Layered Web Audio turbine, exhaust and wind with compression, system-default media route, explicit gesture activation and remembered sound preference. Physical Bluetooth output and perceived speed require device acceptance.

### v0.5.6 — visual refinement
Replaces conspicuous ground decals with low-contrast, continuous world-space terrain grain and water ripples, attenuated with distance. Keeps vegetation, speed-driven airflow, FOV and layered audio. Replaces hard-edged exhaust arrows with a shorter, smoothly tapered layered translucent plume. No flight or landing changes.

### v0.6.0 — arcade weapons and scenery
Tap the centre of the screen (or Space) for a missile; hold for the cannon. Unlimited ammunition, short arcade cadence, world-space missiles, soft exhaust/smoke, tracer bursts, muzzle flashes and ejected casings. Missiles and tracers interact with terrain, sharing the aircraft crash particle system with smaller impact variants. No targeting/mission/enemy system yet. Close trees gain faceted trunks and layered foliage while distant trees use cheaper geometry. Existing controls, landing and update lifecycle retained.


### v0.7.0 — Coastal Run and flight feel
Six timed flight gates with a local best, a wider airborne chase view, a flight-path marker, vertical-speed and gear readouts, directional aircraft shading, and smoother coastal haze. Steady turns and climbing cost more speed, and diving trades altitude for speed. Partial deflection supports a steady bank while full deflection still rolls or loops. Runway starts, free flight and offline play remain available.
