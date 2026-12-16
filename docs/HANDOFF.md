# Flight lab handoff — 2026-12-15
Candidate source on main; see current commit and Actions run for exact deployment state. Expected Pages URL: https://langzonedev.github.io/Jetfighter/.

Scope: free flight and runway start, approximate bank-to-turn physics, pitch, variable thrust, afterburner visuals, stylised coastal terrain, original F-35A-inspired aircraft, pause and restart, optional synthesized engine sound, PWA shell. No weapons or Arcade entry.

Evidence: deterministic tests and syntax checks are required by CI. Runtime/browser/device, actual frame pacing, PWA install/offline and independent review are NOT established by source or CI alone. Do not mark the 80% handoff gate PASS without evidence. Human test sequence: free fly, simultaneously bank and change thrust, release steering, climb/dive, runway takeoff, slow approach and landing, pause/return, offline reopen. Report phone model and any control, camera, terrain or speed-feel issue. Rollback: revert candidate commit, redeploy and update service worker cache version as appropriate.

## Additional evidence
Source 601377a62027482720f5f96954e595debc9f9be3: 13 deterministic assertions passed in V8; 332 simulated animation frames and eight mocked DOM/Canvas checks passed (dual pointer takeoff, release/persistence, pause/resume, focus loss). Mocked drawing is not a browser or frame-rate measurement. Initial Pages workflow run [49535097062](https://github.com/langzonedev/Jetfighter/actions/runs/49535097062) completed successfully. This follow-up adds Chromium browser smoke as a deployment gate; check exact subsequent Actions result before asserting success. Physical-device and independent review remain open.

## v0.1.1 operator refinement
The v0.1.0 expanded browser and Pages workflows passed (49535417498 and 49535416551). Operator requested inverted pitch and a tighter, more immersive camera. v0.1.1 changes both touch and keyboard mapping, uses a relative boom instead of world-space chase lag, widens the rectilinear view, and increments the cache. Regression includes touch takeoff and dive, keyboard climb/dive, camera distance at speed and ground clearance. Verify exact candidate Actions result separately; physical-device feel remains a human gate. No Arcade integration.

## v0.2.0 — wider flight envelope
Operator requested full loops and rolls, tighter turns and meaningful thrust. Partial deflection remains assisted; sustained full single-axis gestures permit continuous rotations, with entry energy/altitude gates. Combined inputs remain coordinated turns. Energy changes with thrust, gravity and manoeuvre load. Camera uses wrapped angle interpolation and a horizon half-plane that stays valid through inverted pitch. Fixed prior browser regression typo (`textContent` is a property); previous candidate workflow failed on that typo, not a demonstrated game fault. New deterministic and browser results must be bound to the latest candidate. Physical-device feel remains open; no arcade promotion.

## v0.3.0 — cinematic arcade handling
Operator explicitly prioritised fun over simulation. Removed airborne speed/altitude/hold-time gates; immediate full-axis roll/loop, diagonals give high-rate coordinated turns. Boost acceleration, camera, audio, wingtip and speed cues amplified; idle heavy but steerable. Ground contact still matters; individual tree collision is not implemented. Deterministic near-ground recovery and camera tests added. v0.2.0 browser and Pages workflows passed (49538993570, 49538992328). v0.3.0 exact CI and subjective device feel remain separate gates. No arcade promotion.

## v0.3.1 — smooth locked camera
Operator reported chaotic snap-back and jerky motion in v0.3.0 (CI 49541476843 passed). Replaced attitude reset with continuous rate response, bounded angular acceleration and neutral attitude hold; continuous roll/loop remains available. Aircraft-relative camera follows full pitch/bank/heading, with terrain clearance only and mild boost movement. Interpolate fixed-step poses for rendering. Checks exercise inverted release, full rotations, camera alignment and wrap interpolation. Subjective physical-device motion remains open. No Arcade promotion.

## v0.3.2 — hands-off flight
Operator liked powered control/roll/loop feel but still observed snap-back at release. Neutral input now brakes all three angular rates monotonically, including previously persistent bank-induced heading changes, with no horizon target. Active deflection/boost/camera tuning preserved. Browser regression v0.3.1 failed on timing-sensitive desktop heading assertion despite branch Pages success; replaced fixed delay with observed heading and added real browser release telemetry, plus deterministic release sweep. Exact v0.3.2 CI and physical-device acceptance still required. No Arcade promotion.

## v0.4.0 staged polish
Operator reported inverted control after manoeuvres and rigid camera. Local body-frame rotations replace world-axis Euler integration. Camera roll/pitch lag and lateral kick remain bounded, no horizon reset. 7,798 deterministic assertions passed in initial source evaluation; staged real Chromium tests for touch signs, inverted pitch, roll visibility, full loop, boost turn, release, takeoff and offline. No independent agents or physical-device access available in this session; no Arcade integration. Promotion requires staged CI result.

Staged cycle 1: commit d0263e24, Actions 49546444452, all nine Chromium scenarios passed, zero uncaught errors; screenshots roll/boost turn/loop downloaded and inspected. Review: visual banking was visible but lateral framing modest. Cycle 2 increases bounded roll lag and gaze lead (no changes to control or throttle), adds complete roll with rendered camera-relative wing tilt, near-terrain boost recovery, frame pacing and exact candidate artifact for local browser review. Promotion remains gated.

## v0.4.1 world and control consistency
Operator reported apparent diagonal roll during inverted pull and screen-aligned clouds. Root causes: pitch-induced camera side/lead based on Euler bank, unfiltered small thumb drift, cloud silhouettes drawn as screen ellipses. Fix: intentional diagonal-rate camera kick, soft axis filtering, and world-space cloud puff vertices projected through terrain camera. Tests compare local wing axis during inverted pull, camera offsets, world geometry and actual Chromium gestures/screenshots. Throttle and deliberate aerobatics unchanged. Stage before main; no Arcade entry.

## v0.4.2 terrain and impact
Operator accepted v0.4.1 movement, reported trees visible through land and immediate crash menu. Opaque world uses shared GPU depth buffer, fixed triangulation and shared ground props; fallback uses depth order and heightfield line of sight. Crash state freezes flight, animates world-space particles for 3.2 seconds then opens menu. Stage browser test exercises true depth (order-independent overlapping surfaces), terrain fallback, intentional ground impact, visible debris and delayed retry. Flight model unchanged. Physical-device performance remains open; no Arcade integration.

## v0.4.3 impact visual refinement
v0.4.2 staging run 49649778614 passed all 13 Chromium scenarios. Screenshot inspection found the impact camera too close to the explosion; widened to an elevated three-quarter shot, strengthened smoke and added browser framing assertion. Retest before final handoff. Flight physics unchanged.

## v0.5.0 landing extension
Existing runway landing retained; extend to suitable grass, rough touchdown, taxi/relaunch and distinct water impact. Authoritative triangulated ground surface shared with renderer. Stage before promotion. Physical device feel remains open; no arcade integration.

Operator directs direct main development for future Jetfighter changes; no staging promotion step. Main CI continues verifying code and browser regressions. Corrected QA approach fixture to use flat grass with shallow flare rather than a steep hillside mislabelled as a smooth touchdown; rough touchdown coverage retained. Main deployment status must be checked separately.

## v0.5.1 landing gear
Replace screen-space strut strokes with aircraft-local tricycle wheel geometry, struts and doors in the jet mesh depth sort. Automatic altitude/approach based extension and retraction with hysteresis, ground wheel contact correction, and unchanged flight and landing logic. Direct main delivery as requested; browser regressions cover ground stance, retraction, extension and both landings. Physical-device visual acceptance remains open.

## v0.5.2
Operator screenshot shows gear obscured by tail on grass in portrait. v0.5.1 browser tests passed but did not measure tire silhouette visibility. Extend and widen main gear, lower gear-down chase camera only, visual stance compensation across gear movement, contact shadow. Add portrait screenshot and actual dark-pixel test below aircraft silhouette. Push direct main. No changes to controls or landing classification.

## v0.5.3 browser update lifecycle
Main publishes tagged assets and release.json. Release stamping fingerprints shipped source and worker, checks version consistency and asset hashes. Worker network-first navigation, exact-version asset cache, full verified install before skipWaiting/claim, retain previous cache, online foreground checks and safe-menu reload; no interruption during active play. Real Chromium upgrade/offline regression. Future releases must run npm run release:stamp before committing; CI checks it. Old cache-first clients may require a one-time reopen to migrate. Main branch only.

## v0.5.4 dynamic aircraft model
Operator likes existing art and flight mechanics; requested responsive control surface animation. Split wing trailing edges and fin trailing sections into hinged geometry, animate stabilators, opposite roll flaperons, linked rudders and gear-dependent flap droop in fixed-step visual state. Preserve flight forces and camera. Unit tests check hinge distances, local signs, inverted pitch and neutral settling; Chromium captures active surface poses. Stamp release and push directly to main.

## v0.5.5 speed perception and audio
Operator reports 800 kt feels slow and Bluetooth audio absent. Preserve physical movement, camera attitude, gear and landing logic. Add coordinate-fixed near-world detail and stable vegetation, bounded gear-aware FOV, distance-driven peripheral airflow, longer afterburner plume, turbine/exhaust/wind layers with limiter. System-default output only; resume on gesture, truthful button state and saved opt-in. Browser verifies audio context/mute and speed response, but physical Bluetooth routing and subjective sound remain unverified. Direct main, stamped release.

## v0.5.6
Operator screenshot: exhaust shock shapes look cartoonish and scattered ground polygons look spotted. Remove individual decals; use continuous low-amplitude world-coordinate shader grain with distance fade, flat Canvas fallback. Render shorter tapered exhaust with soft gradient layers, no discrete diamonds. Retain speed, denser trees, controls and audio. Stamp release and push main. Subjective art and device performance remain operator checks.

## v0.6.0 weapons and tree pass
Operator requests minimal HUD, tap missile/hold cannon, unlimited ammo, quality effects and close trees. Centre 39–61% fire zone and Space; left/right control gestures unchanged outside centre. Single tap/hold state, cancel/pause cleanup, capped arrays, fictional arcade projectile speeds, terrain-only impacts; no enemy AI, mission or realistic targeting. Shared crash/impact particles with independent scale and lifetime; missile smoke, soft motor plume, tracers, shells, sound effects via limiter. Tree LOD uses fixed world positions and depth-tested layered conifers. Offline manifest includes combat.mjs. Direct main and browser tests. Visual/audio device acceptance open.
