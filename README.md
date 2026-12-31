# SIGNAL//LOST

**Global Radio Interception System**

A mobile-first browser application for discovering and listening to internet radio broadcasts around the world, presented as a monochrome green phosphor communications terminal.

## Development

The browser release remains plain HTML, CSS, and JavaScript. It is deployed independently from the `gh-pages` branch and does not require GitHub Actions.

A native Android application is now being developed in parallel under `app/` using Kotlin and Jetpack Compose. See [the Android port plan](docs/android-port.md). The Android build is performed locally; no GitHub Actions workflow is used.

For the browser release, open `index.html` directly or serve the repository locally with any simple static web server.

## Application areas

- **MAP** — geographic station discovery
- **SCANNER** — search, filters, and random interception
- **RECEIVER** — playback and audio controls
- **ARCHIVE** — favorites, history, and collections
- **SYSTEM** — display and application settings

## Planned capabilities

- Interactive 2D global map
- Radio Browser station directory
- Direct internet radio playback
- Optional Web Audio processing where browser CORS permissions allow it
- Local favorites and listening history
- Installable PWA

## Data source

The MAP and RECEIVER modules use [Radio Browser](https://www.radio-browser.info/). SCANNER can also query [Online Radios](https://www.onlineradios.app/radio-api), a separate HTTPS-only internet-radio directory API. Online Radios attribution is displayed in the SCANNER module. The Icecast Yellow Pages is not currently integrated because its documented interface is a server-side listing mechanism, not a ready-to-use public JSON search API.

## Deployment

GitHub Pages will serve the static files directly from the `gh-pages` branch. See [manual deployment instructions](docs/deployment.md).

## Product truth

This application plays internet streams. It does not receive actual FM/RF broadcasts, and it must not invent RF frequencies, signal strength, or station coordinates.
