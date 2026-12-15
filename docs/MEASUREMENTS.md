# Measurements and privacy

## NETMON

Re-detects the IPv4 default route, hardware/link status, address, gateway and configured resolver list. It does not claim IPv6-only connectivity is offline. Interface byte-counter deltas give interval-average KiB/s or MiB/s, not capacity. Resets, route changes, missing counters and long sleep gaps require a new sample pair. Its effective polling minimum is 15 seconds. With active probes enabled, each refresh sends up to two pings each to the gateway and configured internet target and resolves a configured hostname. ICMP loss is only the most recent two-packet batch. DNS checks use system resolution, potentially cache; they are not wire latency or proof of every resolver's health. Public probe defaults are disabled. No public-IP lookup or analytics.

## SITEWATCH

Starts independent curl HTTPS GETs concurrently, with TLS verification enabled, HTTPS-only redirects, five redirects maximum, five-second connection and 15-second request timeout, plus watchdog. Each site has independent 30-check in-memory history/last success. HTTP 2xx with completed request is operational; a successful slow response (default 1500 ms threshold) is amber, failure is red, unavailable/pending gray. Time includes full request/download/redirects, not browser rendering. A partial HTTP 200 followed by timeout fails. Slow batch members delay display of the complete batch. DNS/connection failures can originate locally; no global outage is inferred. History migration from the old single-site state is possible on compatible hot reload, not guaranteed across a restart.

Every configured site, redirect host, and DNS resolver can observe normal request metadata. User agent identifies SITEWATCH. There is no separate telemetry service. Public sample endpoints are example.com/example.org; change or disable before running if unwanted.

## SPEEDCHECK

Only explicit clicks run Apple networkQuality, which deliberately transfers substantial data to Apple's configured infrastructure and may saturate the connection. Results are decimal Mbps, reported responsiveness RPM and idle RTT when exposed. It is not Ookla and may differ because of methods, endpoints, and load. Last good result remains labeled on failures. A lock prevents concurrent tests against the same installed source file. No timer, background daemon, persistent log, or automatic test is installed.

## MACWATCH

Five-second minimum refresh with approximately one-second nettop delta sample; gaps can miss bursts. External-interface TCP/UDP process accounting can include LAN traffic, but excludes loopback. It need not reconcile with raw interface counters or VPN traffic. Helpers group by identifiable outer app bundle/parent, otherwise keep the reported service name. Shared transfer daemons are not assigned to a guessed browser. Friendly labels only change display text, not inferred ownership. Top processes are ranked by combined rx+tx. CPU busy uses the second top sample, while the CPU process leader's ps percentage is a process average and can exceed 100% across cores. RAM used and actual system pressure are distinct readings; unsupported pressure is unavailable rather than inferred from free RAM. Data remains local; no packet capture, DNS lookups, payload inspection, firewall changes, or active probes.

## POWER + STORAGE

Uses pmset to read power source and internal battery charge/state; cycle count is whitelisted from ioreg. Raw device identifiers and hardware dictionaries are not emitted or stored. No remaining-time, temperature, battery health, or wattage is inferred. Desktop Macs can report no internal battery. Volumes use df capacity/free bytes; disconnected configured paths are unavailable. APFS storage is shared, so volume capacity numbers must not be summed. It reads local metadata only and sends no network requests. Individual fields can be unavailable under local restrictions.
