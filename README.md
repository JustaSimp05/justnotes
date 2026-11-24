# JustNotes

An offline-first notes app for mobile and desktop, with account sync and math support. JustNotes is the working name.

> **Status: pre-release.** The project is under active development. Versions are always `0.x.y` until the owner decides the app is ready for `1.0.0`.

## Planned features

- Notes and folders that work fully offline.
- Account sync between phone and PC, almost instant while online.
- Conflict handling: if a note is edited on two devices while offline, both versions are kept and the note is marked in yellow until you resolve it.
- Math formulas rendered clearly inside notes.
- Images inside notes.
- The same look and feel on every platform.

## Tech stack

| Area     | Tools                                                               |
| -------- | ------------------------------------------------------------------- |
| App      | React, TypeScript, Vite, Tailwind CSS                               |
| Tests    | Vitest, Testing Library                                             |
| Quality  | ESLint, Prettier, EditorConfig, Husky, commitlint                   |
| CI       | GitHub Actions                                                      |
| Monorepo | pnpm workspaces                                                     |
| Planned  | TipTap, KaTeX, Dexie, Supabase, Tauri (desktop), Capacitor (mobile) |

## Getting started

Requirements:

- Node.js 22 or newer (the LTS version is recommended)
- pnpm 12.23.0 (the version is pinned in `package.json`)

```bash
git clone https://github.com/JustaSimp05/justnotes.git
cd justnotes
pnpm install
pnpm -C apps/app dev
```

Then open http://localhost:5173/ in your browser.

## Scripts

Run these from the repository root:

| Command                  | What it does                            |
| ------------------------ | --------------------------------------- |
| `pnpm -C apps/app dev`   | Start the development server            |
| `pnpm -C apps/app test`  | Run the tests once                      |
| `pnpm -C apps/app lint`  | Run ESLint                              |
| `pnpm -C apps/app build` | Type check and build for production     |
| `pnpm format`            | Format all files with Prettier          |
| `pnpm format:check`      | Check formatting without changing files |

## Project structure

```
justnotes/
├── apps/
│   └── app/            React app (Vite, TypeScript, Tailwind CSS)
├── .github/workflows/  Continuous integration
├── .cursor/rules/      Rules for Cursor AI
├── .husky/             Git hooks
├── CHANGELOG.md
└── CONTRIBUTING.md
```

## Roadmap

| Version | Goal                             |
| ------- | -------------------------------- |
| 0.1     | App base and local notes         |
| 0.2     | Desktop and mobile shells        |
| 0.3     | Folders                          |
| 0.4     | Rich text editor and math        |
| 0.5     | Images                           |
| 0.6     | Account and sync                 |
| 0.7     | Search, tags, offline polish     |
| 0.8+    | Beta polish, export, performance |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for branches, commit messages and the release process.

## License

No license has been chosen yet. All rights reserved for now.
