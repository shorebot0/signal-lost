# SIGNAL//LOST — Implementation Roadmap

## M0 — Repository and foundation
- [x] Create repository
- [x] Establish initial documentation
- [ ] Add React + TypeScript + Vite scaffold
- [ ] Add formatting, linting, and test tooling
- [ ] Add CI build verification

## M1 — CRT design system
- [ ] Define phosphor palette, typography, spacing, borders, and effects
- [ ] Build terminal shell and responsive navigation
- [ ] Build reusable panel, button, status, rotary knob, fader, and switch components
- [ ] Validate on narrow mobile viewports

## M2 — Tactical map
- [ ] Integrate MapLibre GL JS
- [ ] Establish monochrome map style
- [ ] Add marker and cluster rendering
- [ ] Add map pan, zoom, and station selection
- [ ] Use fixture data only until directory integration is ready

## M3 — Radio directory
- [ ] Implement Radio Browser API client
- [ ] Implement API server discovery and retry strategy
- [ ] Add station normalization and validation
- [ ] Measure geographic coverage and metadata quality
- [ ] Add search, filters, and pagination
- [ ] Add a small API proxy only where needed

## M4 — Receiver and playback
- [ ] Implement direct stream playback
- [ ] Model loading, playing, paused, buffering, and error states
- [ ] Add persistent mini-player
- [ ] Add stream failure handling and station switching
- [ ] Test representative streams on mobile browsers

## M5 — Audio deck
- [ ] Build Web Audio processing pipeline
- [ ] Add CORS capability detection and clean bypass
- [ ] Implement gain, filtering, distortion, noise, and modulation
- [ ] Add functional physical-style controls and presets
- [ ] Test latency, battery impact, and audio stability

## M6 — Archive and PWA
- [ ] Add favorites and history
- [ ] Add collections
- [ ] Add IndexedDB persistence
- [ ] Add manifest and service worker
- [ ] Cache application shell, not live streams
- [ ] Add install experience and offline fallback

## M7 — Public beta
- [ ] Cross-browser and responsive testing
- [ ] Accessibility and performance review
- [ ] Stream reliability review
- [ ] Production hosting and monitoring
- [ ] Public beta feedback loop

## Release boundary

The first public release focuses on discovery, reliable playback, favorites/history, and a distinctive CRT interface. Accounts, social features, cloud sync, payments, and native Android are deferred.
