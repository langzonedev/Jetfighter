# Lang Systems Core Baseline
Adopted 2026-12-15; core revision 25197b6aa1f845855723672b57d067952577b4bf; owner Operator / Lang Systems; review at human flight acceptance or architecture change.

Architecture: static client-only PWA, public source, no secrets, no paid services. Core product graph and role contracts applied. Pages is a candidate test environment. Independent review is open because the current execution combines roles. Device acceptance and arcade promotion remain gated.

Lessons from [Jetship](https://github.com/langzonedev/Jetship), [Tavi](https://github.com/langzonedev/Platfomer), [Redline Oval](https://github.com/langzonedev/Nascar): preserve invisible gesture zones, separate simultaneous pointers, cancel input on interruption, use bounded time steps and avoid forced steering correction. Verify on a physical mobile device before claiming smoothness. No obstacles, boosts as pickups, progression or racing opponents transferred.
