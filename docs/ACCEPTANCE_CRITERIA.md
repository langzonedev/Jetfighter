# Acceptance criteria
- Flight: straight, symmetric turn, bank recovery, pitch climb/dive, throttle response, low-speed sink, runway takeoff, gentle aligned landing, crash on terrain; automated deterministic checks.
- UX: dual touch controls coexist, no joystick/buttons for steering, pause/reset, landscape and portrait viewport, no pinch zoom; runtime gestures and actual phone check required.
- Visual: recognisable jet, horizon, coherent bank/camera, terrain/runway/contact, speed cues; inspect in actual browser and on physical device. Aim for stable 60fps on representative hardware, not yet measured.
- PWA: clean HTTPS launch, offline reopen after initial online load, install availability, cache upgrade; browser evidence required.
- No weapons, no arcade publication. Human acceptance and independent reviewer gate remain open until evidence supports closure.

- v0.1.1: pull back/down climbs, push forward/up dives; throttle unchanged. Camera maintains close relative distance at increasing speed, clears terrain and retains peripheral scenery without strong distortion. Physical device preference/comfort remains open.

- v0.2.0: continuous positive/negative full rolls and loops at suitable altitude/speed; partial input stays assisted; combined bank/pull tightens turn and costs energy; idle decelerates and sinks, afterburner restores energy; camera remains in front of its near plane through full pitch rotations. Physical playtesting remains required.

- v0.3.0 supersedes v0.2.0 entry gates: immediate airborne full-axis roll/loop regardless of speed or altitude; diagonal bank/pull tightens turn; boost saves a recoverable low-altitude dive, idle retains control; no automatic terrain avoidance. Camera and visual/audio cues reinforce speed, no extra controls. Device feel is an explicit human gate.

- v0.3.1: release stops rotation without forcing attitude to centre; no angular discontinuity across full rolls/loops or wrap; chase camera retains jet-relative alignment throughout manoeuvres, with restrained thrust movement and terrain clearance. Device motion comfort remains open.

- v0.3.2: full release at partial/full deflection, diagonal, either sign and idle/boost must not reverse angular rates, recenter, or sustain heading sweep; settle with minimal additional angle and keep the chase frame aligned. Verify actual pointer/keyboard release in browser and on device.

- v0.4.0: body-local pitch directions even inverted, correct visible rolls, full loop, bounded camera kick, smooth release, retained boost. Staged Chromium required before main.

- v0.4.1: pure inverted pitch preserves local wing axis with no side kick or roll, slight thumb drift does not introduce unintended roll, deliberate diagonal turn unchanged; cloud silhouettes invert with the world horizon, never as screen-aligned sprites. Staged Chromium evidence required.

- v0.4.2: foreground terrain occludes distant props regardless of draw order, fixed triangulation, fallback visibility; ground collision plays visible fire/smoke/debris for 3.2 seconds before menu; restart clears effect, normal landing does not explode, prior flight and PWA checks remain green.

- v0.5.1: three visible wheels below fuselage on dry ground; retract smoothly after takeoff; extend on low approach before touchdown; fully hidden at cruise; no change to landing outcomes or active flight controls.

- v0.5.4: visible symmetric tail movement on pull/push, differential wing trailing edges on roll, paired rudders on turning, approach droop, smooth neutral, rigid hinge geometry and no changes to flight/landing behaviour.

- v0.5.5: actual flight path unchanged; more near-world optical flow, bounded FOV and peripheral streaks at speed; gear-down framing preserved; reduced-motion suppresses speed effects; audio responds to speed/power, mute and resume; physical Bluetooth acceptance remains open.

- v0.6.0: tap produces one missile, hold produces only cannon fire, no shot on cancellation or pause; unlimited ammo and capped effect lifetime; visible missile trail, muzzle flash, casings, impact fire/smoke and distinct water splash; existing flight/landing/PWA regressions retained; close trees have trunks and layered foliage.
