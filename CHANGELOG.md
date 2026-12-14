# Changelog

This project follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [semantic versioning](https://semver.org/).

## [0.1.0] — 2026-12-14

First release. Verified on the DSH desktop app (profile `desktop`).

### Added

- **Sidebar row**: `DeepSeek` in the left panel list (`sidebar.panellist`, order 40) with an inline svg mark.
- **Panel**: registers into the `main` slot under the key `deepseek-web`; renders the title, a line of copy, and an unavailable state with a retry button.
- **Open flow**: returns the main column to the conversation (`layout.selectPanel(null)`), then opens `chat.deepseek.com` in the sidebar's `browser` tab, retrying the navigation up to 24 × 60 ms because a freshly mounted sidebar has not adopted its store yet.
- **Web note**: on the web build, explains the frame/CSP limitation and offers opening the page in a real browser tab.
- **Locale**: `zh` / `en` dictionaries registered through `ctx.locale`.
- **Tests**: `test/smoke.mjs` — offline smoke test over both the happy path and the no-session failure path.
