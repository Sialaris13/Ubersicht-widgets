# Validation boundaries

Perl syntax and JSON configuration were checked. Module/runner/locking fixture tests, battery/storage fixtures, JSX compilation/server rendering, independent missing-data handling, and viewport-position arithmetic were tested without network traffic. Test counts are printed by the included test commands.

A live passive POWER + STORAGE execution on the build Mac successfully returned battery/source/cycle and APFS free-space readings. Actual readings and identifiers are not included in this repo. MACWATCH's process/nettop/sysctl access was restricted in the build environment, so successful live app-rate collection is not claimed. No real networkQuality test was run.

A headless browser visual test was attempted but blocked by the execution environment. The viewport clamp arithmetic and scrollable markup/CSS are tested, but desktop visual/scroll behavior still needs verification inside Übersicht, including small displays, scaling changes, and interaction-shortcut scrolling.

Earlier SITEWATCH v0.2.0 validation included real HTTP 200 responses for the owner's sites, local HTTPS 200/503/redirect/TLS rejection/timeout fixtures, and concurrent two-second fixtures completing in approximately two seconds. Those historical results are not current uptime claims or tests of the new public example targets.

Before tagging a public release: verify in Übersicht on supported hardware, record macOS/Übersicht versions, and capture a sanitized screenshot if useful. Keep public claims within what was actually tested.

Current run: all five collectors passed syntax checks; 41 monitor assertions, 19 power/storage assertions, and 54 JSX/state/viewport assertions passed (114 total).
