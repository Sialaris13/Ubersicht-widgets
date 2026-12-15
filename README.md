# Stonewall Widgets

Compact macOS desktop monitoring for [Übersicht](https://tracesof.net/uebersicht/): dark translucent panels, monospaced text, explicit unavailable states, and no analytics service.

![Illustrative widget layout, no live measurements](docs/preview.svg)

| Widget | Version | Purpose |
| --- | --- | --- |
| NETMON | 0.1.0 | Default-route interface, IP/gateway/DNS, byte-rate deltas, optional ICMP/DNS probes |
| SITEWATCH | 0.2.0 | Concurrent HTTPS checks, independent 30-check histories, aggregate status |
| SPEEDCHECK | 0.1.0 | Click-to-run Apple networkQuality capacity and responsiveness test |
| MACWATCH | 0.1.2 | CPU, RAM/pressure/swap, ten busiest network app/service groups, viewport-limited scrolling |
| POWER + STORAGE | 0.1.0 | Battery/source/cycles and configured-volume free space |

## Quick start

1. Install and launch Übersicht.
2. Open its Widgets Folder from the menu bar.
3. Copy the desired `.widget` folders from `widgets/` into that folder. Copy each whole folder with its original name; do not copy the repo root.
4. Adjust each `config.json` for your display and desired polling/targets. Refresh the affected widget if needed.
5. In each widget's Übersicht submenu, choose a specific monitor or Show on main display rather than all screens.

No root privileges, daemon, Python installation, npm install, or downloaded runtime dependency is required. Widgets use Übersicht's JSX runtime, system Perl with core modules, and macOS command-line utilities. `networkQuality` requires a supporting macOS release. Missing commands or restricted data are unavailable, not substituted with fake readings. Testing has been performed on macOS 26; broader OS/hardware compatibility is not claimed.

The included configs are intentionally public examples, not the author's actual network/site settings. NETMON's active probes default off. SITEWATCH makes real requests to example.com and example.org until you change/disable it. Copy only the widgets you want running.

## Controls and layout

To click SPEEDCHECK or scroll MACWATCH, configure/hold Übersicht's interaction shortcut; Übersicht may request Accessibility access. See its [interaction documentation](https://github.com/felixhageloh/uebersicht#running-shell-commands).

Position is controlled by `left`, `top`, `width`. MACWATCH and POWER + STORAGE cap their height to the current viewport minus `bottomMargin` (12 px by default); tall content scrolls beneath the header. If their configured top would be off-screen, they move up. This prevents bottom overflow, not overlaps with other widgets on small displays. Other panels use fixed offsets: adapt their positions to your screen and detected content. Default two-column positions are starting points, not a universal desktop layout.

MACWATCH supports `maxApps` from 1–30, default ten, and `labels` for user-defined human-readable service names. Only app groups with observed traffic appear; the list is not padded with artificial activity.

POWER + STORAGE supports `volumes`, one to four `{ "label": "Game Drive", "path": "/Volumes/Game Drive" }` entries. Spaces are supported; paths must be absolute. Unmounted drives show unavailable. The default checks `/System/Volumes/Data`. Storage bars use the filesystem-reported capacity percentage, not a sum of APFS shared volumes. Amber begins at 85% used, red at 95%. Battery cycle count is not a battery-health estimate.

See [Measurement and privacy](docs/MEASUREMENTS.md), [Validation](docs/VALIDATION.md), and [Changelog](CHANGELOG.md) for precise behavior and limitations.

## Development checks

```sh
find widgets -name '*.pl' -exec perl -c {} \;
perl tests/monitor.t
perl tests/power.t
node tests/widgets.cjs
```

Node is required only for JSX development tests, which use the Babel/React already bundled with Übersicht at `/Applications/Übersicht.app/Contents/Resources/node_modules`. Set `UEBERSICHT_MODULES` if it is installed elsewhere. No test runs a real speed test or contacts public endpoints. Numeric test fixtures and the SVG layout illustration are not live telemetry.

## Updating and rollback

Back up your installed widget folders outside Übersicht's Widgets directory before replacing them. Save personal config edits separately and merge the documented fields after updates; no config.local.json loader exists. To roll back, restore the corresponding folder and refresh. To uninstall, remove only the installed widget folders. There are no launch agents or persistent measurement logs to clean up. In-memory histories/last results may reset on refresh or app restart.

## Publishing with VS Code

This directory is a local Git repo on branch `main`, with no remote and no commit identity chosen for you. Open this folder in VS Code, review Source Control, make the initial commit, then use **Publish to GitHub** and choose **Public**. Suggested repository name: `stonewall-widgets`. The source ZIP omits Git metadata; if using that ZIP, choose Initialize Repository first. Review the included MIT license before publishing; it permits reuse and modification with the required notice. The repo intentionally excludes personal configs, backups, raw readings, credentials, screenshots, and other projects. Add your own sanitized desktop screenshots later if desired.

## License

MIT — see [LICENSE](LICENSE). This covers this project's source; Übersicht and macOS utilities are separate software with their own licenses.
