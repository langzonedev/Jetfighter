# Architecture
Static dependency-free PWA on GitHub Pages. Canvas 2D projects a 3D mesh and terrain through a chase camera; no WebGL requirement. Procedural terrain and original geometry; approximate painter ordering. 120 Hz fixed-step simulation, bounded dt, damped controls/camera, frame-based rendering and adaptive tile density, capped device pixel ratio. Coordinated yaw from bank, speed/drag, stall sink and landing envelope; not certified or exact aerodynamics. Inputs are independent pointer IDs and keyboard, cancel on focus loss. Service worker precaches same-scope shell with versioned cache; updates wait for previous tabs to close. No network data or user identity. Future graphics engine swap possible if physical-device profiling indicates limits.

Camera v0.1.1: smooth heading, pitch, roll and boom relative to the current aircraft position, not delayed world coordinates. Wider rectilinear projection and mild speed-linked FOV change preserve peripheral scenery; ground clearance is enforced. Touch/keyboard use aircraft-stick pitch convention (pull back/down = climb).

Flight v0.2.0: continuous wrapped pitch/bank, assisted partial-stick targets, sustained full-axis aerobatic rates, altitude/speed entry checks, drag and gravity-based arcade energy model, coordinated turns with pitch coupling. Camera follows wrapped pitch continuously and stabilises axial roll; horizon uses camera-ray half-plane clipping, avoiding tan(pitch) singularities at vertical. No real-aircraft performance claims.

Flight v0.3.0 supersedes entry restrictions: no airborne speed/altitude/time gates, hysteresis only for gesture jitter, fast arcade angular response and diagonal bank/pull coupling. Idle/boost differ strongly in acceleration and feedback; authority is deliberately retained at low airspeed. Camera ground-clearance retargeting avoids near-plane disappearance during low pull-ups.

Flight v0.3.1 supersedes automatic levelling: one bounded angular-rate controller, continuous input blending, neutral damps rates without resetting attitude. Camera basis derived directly from aircraft orientation using local rear mount and local up; terrain clearance retargets within the same basis. Render interpolation shares pose between aircraft and camera. Mild boost boom and FOV only; no mode transition.

Flight v0.3.2 neutral brake: each neutral pitch/roll axis has monotonic exponential rate decay; coordinated yaw is driven by active stick magnitude and similarly brakes on full release. No airborne attitude target at neutral. Camera remains aircraft-relative. Opt-in `?qa=1` exposes read-only rendered pose on canvas dataset for browser regression, no HUD changes.

v0.4.0: authoritative body basis, derived Euler readouts, orthonormal interpolation. Camera adds bounded rate-driven roll/pitch lag and side offset, no horizon switching.

v0.4.1: camera lateral kick is driven by actual roll/yaw and intentional diagonal input, not Euler bank times pitch. Touch axis suppression filters minor cross-axis drift. Cloud puffs are fixed world-space tangent/vertical polygons, projected with terrain camera and drawn before terrain.

v0.4.2: world.mjs renders opaque terrain and props with depth testing in a transparent WebGL layer composited into Canvas 2D. Fixed triangular heightfield, fallback depth order and line-of-sight subdivision. crash.mjs owns bounded particle simulation; impact state isolates inputs, retains camera and renders effect before delayed menu. Offline shell includes both modules.

v0.5.1: gear state is independent of flight forces and collision classification. Fixed-step continuous gear travel, altitude hysteresis, gearGeometry local mesh integrated with jet face ordering, visual-only ground wheel clearance offset.

v0.5.4: six independent aircraft-local surface actuator values integrated with fixed timestep and render interpolation; controlGeometry uses exact fixed hinge endpoints and Rodrigues rotation. Visual-only, no aerodynamic feedback. Gear-linked approach droop, neutral damping, and linked twin rudders.

v0.5.5: speedPresentation/engineMix/speedDetail are visual/audio-only functions. World detail shares terrain depth, airflow is distance-driven, FOV is gear-aware. Web Audio uses layered filtered noise plus tone through master compressor, OS default media route and explicit gesture resume.

v0.5.6: opaque terrain vertices carry world-coordinate material data for continuous depth-faded shader grain. Props and runway use untextured material. Exhaust profile is a tapered aircraft-local envelope projected to a continuous gradient silhouette; purely visual.

v0.6.0: combat.mjs contains bounded arcade effects and projectile lifecycle, independent of flight dynamics. Fixed-step gesture classification, shared crash particle generation, terrain impacts. Game renders world-space effect layers and synthesizes brief audio via existing limiter. World treeGeometry provides deterministic LOD meshes.
