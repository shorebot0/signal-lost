# SIGNAL//LOST — Initial Architecture

## Product direction

SIGNAL//LOST is a mobile-first browser application for discovering and listening to real internet radio streams. The visual language is an industrial communications terminal with monochrome green phosphor styling and a 2D tactical world map.

## Runtime architecture

```text
React application
  ├── MAP / SCANNER / RECEIVER / ARCHIVE / SYSTEM
  ├── StationRepository
  │     ├── Radio Browser API client
  │     └── IndexedDB persistence
  └── AudioEngine
        ├── Direct HTMLAudioElement playback
        └── Optional Web Audio / AudioWorklet processing

Cloudflare Pages
  └── Static application hosting

Cloudflare Worker (planned)
  └── Radio Browser API discovery, request identification,
      caching, retry handling, and response normalization
```

## Frontend boundaries

- Feature modules own screen-specific UI and interactions.
- Shared components provide terminal panels, typography, knobs, faders, switches, and status displays.
- Services own external API communication.
- Repositories own station persistence and retrieval.
- Audio code is isolated from screen components.
- UI components must not fabricate station metadata or playback telemetry.

## Core station contract

The initial station model should accommodate:

- Stable station UUID
- Station name
- Country and country code
- Language and tags
- Stream URL
- Codec and bitrate when supplied
- Geographic coordinates when supplied

Coordinates must be validated before map placement. Stations without valid coordinates remain discoverable through search but are not assigned invented map locations.

## Audio constraints

Third-party streams may not permit cross-origin Web Audio processing. The player must support direct playback independently of the effects pipeline. Processed playback is an enhancement, never a requirement for basic listening.

Audio controls must affect actual audio processing. Simulated RF signal strength or FM frequency must not be presented as measured facts.

## Persistence

The first release is local-first:

- Favorites
- Listening history
- User collections
- Application preferences

No account system or cloud synchronization is required for the initial release.

## Android migration

Keep API contracts, station data semantics, audio-effect parameter definitions, and persistence formats documented independently of React. Android can later implement these contracts with Kotlin, Jetpack Compose, MapLibre Native, Media3, and Room.
