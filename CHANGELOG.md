# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project follows [Semantic Versioning](https://semver.org/). While the major version is 0, the project is pre-release and anything may change.

## [Unreleased]

## [0.4.0-alpha.1] - 2026-12-15

### Added

- Rich text editor for notes: headings, bold, italic, underline, strikethrough, code, bulleted, numbered and task lists, indent and outdent, quotes, code blocks and separator lines. Every action has a button with its shortcut in the tooltip.
- Math formulas, drawn with KaTeX and working offline: inline formulas (`$x^2$`) and block formulas (`$$x^2$$`, `\[ x^2 \]`). Click a formula to edit or delete it.
- One math button in the toolbar with a menu: inline formula, block formula, templates (fraction, square root, power, subscript, sum, integral, limit), Greek letters and operators.
- Live preview while writing a formula, with a message when it is empty or not valid yet.
- Pasting formulas: text copied from AI chats, web pages and documents becomes real formulas, whether they are written as `\[ ... \]`, `$$ ... $$`, `\( ... \)`, `$ ... $`, or drawn with KaTeX or MathML. Text without formulas is pasted as before.

### Changed

- Notes are now stored as rich text. Notes written before this version are kept and shown as plain paragraphs; they are converted only when edited.

## [0.3.0-alpha.1] - 2026-12-14

### Added

- Folders for notes, each with its own color, stored on the device. Existing notes are kept.
- Folder column in the sidebar: one tile per folder with its letter and color, a home button for all notes and a button to create folders.
- Right-click menus for folders (rename, change color, delete) and for notes (move to folder, delete). Each note also has a button with three dots for the same menu.
- Drag a note onto a folder to move it, onto the home button to take it out of its folder, or onto another note to group both in a new folder.
- Deleting a folder keeps its notes and subfolders: they move up one level.
- Drag and drop also works inside the desktop window.
- Context menu component with submenus and full keyboard support.
- Nested folders are supported by the data model; the screen shows only top-level folders for now.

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
