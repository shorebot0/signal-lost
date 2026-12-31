# SIGNAL//LOST — Initial Architecture

## Product direction

SIGNAL//LOST is a mobile-first browser application for discovering and listening to real internet radio streams. Its visual language is an industrial communications terminal with monochrome green phosphor styling and a 2D tactical world map.

## Deliberately simple frontend

The initial implementation uses browser-native technologies:

- HTML for document structure
- CSS for responsive layout and CRT styling
- JavaScript modules for application behavior
- Fetch API for station directory requests
- HTMLAudioElement for direct playback
- Web Audio API for optional audio effects
- IndexedDB for local persistence
- Service Worker and Web App Manifest for PWA capabilities

No React, TypeScript, npm, bundler, compilation, or build pipeline is required for the initial release.

## Planned modules

```text
/
├── index.html
├── styles.css
├── app.js
├── manifest.webmanifest
├── service-worker.js
├── assets/
├── docs/
└── gh-pages (deployment branch)
```

The initial prototype may begin with fewer files. Split JavaScript into ES modules when the application grows enough to benefit from it.

## Data boundaries

The initial station directory is Radio Browser. Station metadata must be normalized and validated before use.

- Geographic coordinates must be present and valid before map placement.
- Stations without coordinates remain searchable but are not assigned invented locations.
- Stream URLs and metadata are treated as untrusted external data.
- Directory health checks do not guarantee successful playback.

## Audio constraints

Third-party streams may not permit cross-origin Web Audio processing. The player must support direct playback independently of the effects pipeline. Processed playback is an enhancement, never a requirement for basic listening.

Audio controls must affect actual audio processing. Simulated RF signal strength or FM frequency must not be presented as measured facts.

## Persistence

The first release is local-first: favorites, listening history, collections, and preferences are stored in the browser.

## Native Android application

The native Android port is now under development in the `feature/android-native-port` branch. It uses Kotlin, Jetpack Compose, MapLibre Native, AndroidX Media3, and Room. The browser implementation remains independent and continues to deploy through `gh-pages`.

See [android-port.md](android-port.md) for the branch strategy, migration rules, and planned component boundaries.
