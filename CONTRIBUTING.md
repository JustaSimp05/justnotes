# Contributing to JustNotes

## Setup

1. Install Node.js (LTS) and pnpm 12.23.0.
2. Clone the repository outside of OneDrive or any synced folder, for example `C:\dev`.
3. Run `pnpm install`. This also enables the Git hooks.

## Branches

- `main`: stable code. Releases are tagged from here.
- `develop`: integration branch.
- Working branches: one at a time, created from `develop`, named `feat/<name>`, `fix/<name>`, `chore/<name>` or `docs/<name>`. Delete each one after it is merged.

## Commit messages

Commits follow [Conventional Commits](https://www.conventionalcommits.org/): `type(scope): description`.

- Write in English, lowercase, imperative, with no final period.
- Allowed types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.
- One purpose per commit. Push after each commit.
- commitlint checks the message and rejects it if the format is wrong.

Examples:

```
feat(folders): add folder creation
fix(editor): keep cursor position after paste
chore(app): add tailwind css
```

## Before every commit

Run from the repository root:

```bash
pnpm format:check
pnpm -C apps/app lint
pnpm -C apps/app test
pnpm -C apps/app build
```

Use `pnpm format` to fix formatting problems. GitHub Actions runs the same checks on every push.

## Pull requests

1. Open a pull request from your working branch into `develop`.
2. Use a title that follows the commit format.
3. Wait for the CI checks to pass, then use **Squash and merge**.

## Releases

The project is pre-release: versions are always `0.x.y`. Never create `1.0.0` until the owner decides.

1. When a milestone is complete, open a pull request from `develop` into `main` and merge it with a merge commit.
2. Update `CHANGELOG.md` with the new version.
3. Tag `main` with the version, for example `v0.1.0-alpha.1` while the milestone is in progress and `v0.1.0` when it is complete.
4. Create a GitHub release from the tag and check **Set as a pre-release**.

## Working from two computers

- When you start: `git pull`. If `package.json` or `pnpm-lock.yaml` changed, run `pnpm install`.
- When you finish: commit and `git push`, even if the task is not done.
