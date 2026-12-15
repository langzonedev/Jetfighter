# Flight lab handoff — 2026-12-15
Candidate source on main; see current commit and Actions run for exact deployment state. Expected Pages URL: https://langzonedev.github.io/Jetfighter/.

Scope: free flight and runway start, approximate bank-to-turn physics, pitch, variable thrust, afterburner visuals, stylised coastal terrain, original F-35A-inspired aircraft, pause and restart, optional synthesized engine sound, PWA shell. No weapons or Arcade entry.

Evidence: deterministic tests and syntax checks are required by CI. Runtime/browser/device, actual frame pacing, PWA install/offline and independent review are NOT established by source or CI alone. Do not mark the 80% handoff gate PASS without evidence. Human test sequence: free fly, simultaneously bank and change thrust, release steering, climb/dive, runway takeoff, slow approach and landing, pause/return, offline reopen. Report phone model and any control, camera, terrain or speed-feel issue. Rollback: revert candidate commit, redeploy and update service worker cache version as appropriate.
