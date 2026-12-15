# Changelog

## Suite preparation

- Collected the five existing/new widget projects into a standalone, documented Git repository.
- Replaced personal endpoint/configuration data with explicit public examples; excluded backups and measured output.

## MACWATCH 0.1.2

- Bounds panel height to the current viewport with a configurable bottom margin.
- Moves up if the preferred top would leave too little visible space.
- Keeps header visible while readings scroll; supports keyboard focus and existing interaction shortcut.
- Retains configurable ten-app list (1–30), grouped processes and passive collection.

## POWER + STORAGE 0.1.0

- Adds power source, battery percentage/state/cycle count and configurable-volume free space.
- Reports unavailable/missing volumes and unsupported fields explicitly.
- Uses filesystem-reported capacity, with amber/red storage warning bars.
- Matches compact styling and supports viewport-limited scrolling.
