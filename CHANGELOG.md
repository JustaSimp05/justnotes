# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project follows [Semantic Versioning](https://semver.org/). While the major version is 0, the project is pre-release and anything may change.

## [Unreleased]

## [0.2.0-alpha.1] - 2026-11-29

### Added

- Windows desktop app shell built with Tauri 2.
- GitHub Actions workflow that builds the Windows installer.
- Android app shell built with Capacitor 8.

### Changed

- Desktop build workflow runs only when the desktop shell changes.
- The desktop app version is read from the app package.json.

### Fixed

- Layout respects the status bar, navigation bar and notch on phones.

## [0.1.0-alpha.1] - 2026-11-25

### Added

- pnpm workspace monorepo with the app in `apps/app` (Vite, React, TypeScript).
- Tailwind CSS.
- Prettier, EditorConfig and Git attributes for consistent formatting.
- Husky and commitlint to enforce Conventional Commits.
- Vitest and Testing Library test setup.
- GitHub Actions workflow for format check, lint, tests and build.
- Cursor project rules.
- README, contributing guide and changelog.
- Design tokens with light and dark themes (red accent, yellow reserved for sync conflicts).
- Inter font bundled with the app so it works offline.
- Button, text field and modal components.
- Responsive app layout: fixed sidebar on desktop, slide-over menu on mobile.
- Note data model with soft delete.
- Local note storage with Dexie (IndexedDB), working without internet.
- Create, edit and delete notes.
- Live note list, note editor and main screen connected to the notes.
