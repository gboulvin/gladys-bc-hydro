# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-26

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

### Fixed

- Memory growth: date formatters are now built once and reused instead of at every call.

## [1.1.0] - 2026-12-02

### Added

- First version of the BC Hydro integration, created from the Gladys JavaScript template: a BC Hydro account device (latest daily consumption and cost, billing period consumption, current rate, tier), the two-step (Step 1 / Step 2) rate and the optional Time-of-Use rate, with configurable prices.
- Scene triggers `tier_changed` and `tou_period_changed`, scene action `refresh_usage`, manifest action `test_connection` and the `bc_hydro_status` dashboard widget.
- Manifest texts and documentation in English, French, German and Spanish; cover image; cloud transport and `CA` country.

### Changed

- The SDK `@gladysassistant/integration-sdk` is at its latest version (0.16.1).

### Removed

- The template demo devices, `src/weather.js` and their manifest entries, tests and documentation.

[Unreleased]: https://github.com/gboulvin/gladys-bc-hydro/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-bc-hydro/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-bc-hydro/releases/tag/v1.1.0
