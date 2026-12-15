# Jetfighter — Lang Systems

**Flight lab v0.1.0 • pre-acceptance candidate.** [GitHub Pages candidate](https://langzonedev.github.io/Jetfighter/) (deployment status must be verified in Actions). Not yet part of the Lang Systems Arcade.

A bright coastal free-flight sandbox with an original stylised F-35A-inspired mesh. Fly from the runway or start airborne; learn the handling before combat is considered. Arcade flight approximation, not a simulator or flight training aid.

| Action | Touch / mouse | Keyboard |
|---|---|---|
| Bank / coordinated turn | Drag left half horizontally | A/D or arrows |
| Pitch | Drag left half up to climb, down to descend | W/S or arrows |
| Throttle | Slide right half up/down; setting persists | Shift/Ctrl |
| Level | Release left gesture | Release steering |
| Pause | Pause control | Esc / P |
| Restart | Menu | R |

Runway start: increase thrust and hold climb once speed builds. For landing, line up with the runway, reduce thrust, descend gently, level the wings. Landing envelope is intentionally arcade-forgiving. Low speed reduces control and produces sink. Audio is optional and off by default. Landscape recommended.

## Run / verify

`python3 -m http.server 8080` then open http://localhost:8080. `npm run check && npm test` (Node 22; no package installation). Service worker requires HTTP localhost or HTTPS. No accounts, analytics, external runtime dependencies, or assets.

## Deployment

Workflow validates then uploads static files to Pages. If automatic enablement is denied, select Settings → Pages → GitHub Actions and rerun. Pages is a human-test candidate, not production promotion. See [handoff](docs/HANDOFF.md), [acceptance](docs/ACCEPTANCE_CRITERIA.md) and [team](docs/AGENT_TEAM.md).
