# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

"Lịch Nhà Nông" for Windows, macOS and Linux: a Tauri 2 app that mirrors the Android app (repo `lich-nha-nong`, expected at `../untitled`). The Android version is the reference for wording, layout, colours and rules.

## Commands

```bash
npm ci
npm test                                        # node --test, pure logic only
node --test --test-name-pattern "tiết khí"      # one test
cargo test --manifest-path src-tauri/Cargo.toml
npm run dev                                     # run the app
npm run build                                   # installers for the current OS
npm run du-lieu                                 # regenerate src/js/du-lieu.js from the Android sources
```

The UI also runs in a plain browser from any static server rooted at `src/`: `index.html#weather`, `widget.html#bloc`. State then lives in `localStorage` instead of Rust.

## Conventions

- Code comments are Vietnamese without diacritics; user-facing text is Vietnamese with diacritics.
- No bundler and no runtime npm dependencies: `src/` is served as is, and Tauri is reached through `window.__TAURI__`.
- Never edit `src/js/du-lieu.js` by hand.

## Architecture

- **State**: `src/js/kho.js` holds every setting and data key. Saving goes through the Rust command `state_save` (one JSON file per whitelisted key in `src-tauri/src/kho.rs`), which emits `state` to all windows; each window ignores its own echo. A new key must be added to `KEYS` in both files.
- **Only the main window** fetches weather and sends notifications, even while hidden. Rust emits `tick` every 20 seconds because hidden pages have their timers throttled. Widgets only read state.
- **Weather**: the raw Open-Meteo JSON is stored; `parseWeather()` reads it relative to the current time, so an offline app still shows the right hours.
- **Widgets** (`src-tauri/src/widget.rs`): one borderless transparent window per widget, labelled `w-<kind>-<id>`; `src/js/widget.js` draws all six kinds. On Windows the window is owned by Progman so that Win+D keeps it visible. A loop recreates any missing widget window, so removing one must first take it off the list.
- Create windows only from async commands or other threads: doing it on the main thread deadlocks on Windows.
- **Look**: `src/js/hinh-nen.js` decides the wallpaper (`chosen` applies holidays, `effective` also resolves the random picture), then derives text colours and widget backgrounds from it.
- Do not use `image.decode()` without a timeout: it never settles in a covered window.
