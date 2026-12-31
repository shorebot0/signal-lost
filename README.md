# SIGNAL//LOST

**Global Radio Interception System**

A mobile-first, browser-based global internet radio discovery and listening experience, presented as a monochrome green phosphor communications terminal.

## Project status

Early development. The initial release is planned as an installable Progressive Web App (PWA), with a native Android implementation considered after the browser product is established.

## Product principles

- Discover real internet radio broadcasts by geographic location.
- Use station-provided stream URLs; this is not live FM/RF reception.
- Never fabricate station coordinates, frequencies, signal strength, or stream metadata.
- Keep direct playback available when browser security restrictions prevent audio processing.
- Treat the CRT interface as a functional product design system, not just decoration.
- Design mobile-first while supporting larger screens.

## Planned stack

- React + TypeScript + Vite
- MapLibre GL JS
- Radio Browser API
- HTML Audio + Web Audio API / AudioWorklet
- IndexedDB
- PWA support

## Planned application areas

- **MAP** — geographic station discovery
- **SCANNER** — search, filters, and random interception
- **RECEIVER** — playback and audio controls
- **ARCHIVE** — favorites, history, and collections
- **SYSTEM** — display and application settings

## Development

The implementation plan and architecture will be documented as the project takes shape. See `docs/architecture.md` for the initial technical direction.

## Data source

The initial station directory is planned to use [Radio Browser](https://www.radio-browser.info/). Review its API guidance and usage requirements before production integration.

## License

License to be determined before public distribution.
