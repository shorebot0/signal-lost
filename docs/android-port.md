# SIGNAL//LOST — Native Android Port

## Branch strategy

- `main` remains the browser source of truth.
- `backup/main-before-android-port-2026-12-31` is the untouched pre-port snapshot.
- `feature/android-native-port` contains the native Android implementation.
- `gh-pages` remains the independent static website deployment branch.
- Do not add GitHub Actions workflows; Android builds are local in Android Studio/Gradle.

## Architecture

The Android app is a native Kotlin + Jetpack Compose application, not a WebView wrapper.

Planned components:

- **UI:** Jetpack Compose, with the existing monochrome phosphor terminal visual language.
- **Navigation:** Compose navigation between MAP, SCANNER, RECEIVER, ARCHIVE, and SYSTEM.
- **Radio directory:** repository/client layer for Radio Browser and Online Radios APIs.
- **Playback:** AndroidX Media3 ExoPlayer, MediaSession, and a foreground media playback service for lock-screen, notification, headset, and background controls.
- **Map:** MapLibre Native Android, using the existing station coordinate semantics.
- **Persistence:** Room for saved transmissions, listening history, and preferences.
- **State:** ViewModels and Kotlin coroutines/Flow.

## Migration rules

- Preserve the browser app and GitHub Pages deployment.
- Reuse API contracts and station metadata semantics, not browser-specific JavaScript.
- Do not invent RF frequencies, signal strength, or station coordinates.
- Keep internet stream playback independent of optional audio effects.
- Keep the Receiver free of the decorative visualizer until a real, non-disruptive native audio analysis path is implemented.

## Initial foundation

The first native milestone establishes the Gradle project, Android manifest, Compose terminal shell, and Media3 dependencies. Subsequent work will implement the station model/API client, then persistent playback, and finally map and archive features.

## Build environment

The repository intentionally does not use GitHub Actions. Generate the Gradle wrapper locally from Android Studio/Gradle tooling if it is not already present, and build the APK locally. Do not commit local SDK paths, keystores, signing secrets, or machine-specific configuration.
