# Agent guide

Notes for AI agents (and humans) working on this repo. Read this before making
changes. For writing or editing bingo entries, also read
[docs/writing-entries.md](docs/writing-entries.md).

## What this is

A Preact + TypeScript app that generates printable "human bingo" cards. It's
deployed to GitHub Pages at `/bingo-card-creator/` and currently set up for
the SeattleJS Holiday Party 2026.

## Commands

```sh
pnpm install --frozen-lockfile   # also installs the pre-commit hook
pnpm run lint                    # tsc -b + prettier --check
pnpm test                        # Vitest (watch mode); add --run for one pass
pnpm run build                   # production build into dist/
pnpm run serve                   # preview the production build
```

CI runs `pnpm audit --audit-level high`, lint, build and tests with coverage.
Run lint, tests and the build before pushing.

- Toolchain: Node is pinned by `volta` in `package.json`, and pnpm by
  `packageManager` (use `corepack pnpm` if pnpm isn't installed).
  `pnpm-workspace.yaml` blocks package versions newer than 5 days
  (`minimumReleaseAge`), so a just-released fix may not install yet.
- The pre-commit hook formats staged files with Prettier. You don't need to
  format before committing, but `pnpm run lint` fails on unformatted files.

## Code map

- `src/model.ts`: settings (a `deepSignal`), defaults, validation and board
  generation.
- `src/storage.ts`: saving settings to `localStorage`.
- `src/types.ts`: `Settings`, `EntryGroup`, `Board`.
- `src/constants.ts`: `MAX_BOARD_COUNT`.
- `src/assets/entry-groups.json`: default entries, grouped. Sponsor groups have
  `minPerBoard` and `maxPerBoard` of 2 (exactly 2 squares per board) and a badge.
- `public/sponsors/`: sponsor logos, served at stable (unhashed) paths.
- `src/components/`: `App` (toolbar, settings panel, preview, all boards,
  reset dialog), `Settings` (form fields and entry group cards),
  `PreviewBoards` (one scaled landscape sheet), `Boards`, `Board`.
- `src/styles/`: `index.css` styles the boards (screen and print),
  `app.css` styles everything around them (screen only), and `print.css`
  hides the app for print.
- `src/utils/useResizeText.ts`: shrinks cell text to fit.

## Things to keep in mind

### Board generation (`generateBoard`)

- Each group's minimum is picked first, then the rest is filled at random from
  groups under their maximum, then the cells are shuffled.
- `picked` and `pickedGroups` are parallel arrays and must stay paired:
  shuffle them together with `shuffleTogether`, and read both at the same
  index before advancing it. `Board.groupIndexes` drives sponsor badges, so a
  mismatch puts a logo on the wrong square.
- The board hash puts a `"\0"` separator between entries. Keep it.
- The generator avoids per-pick allocations (swap-remove, parallel arrays).
  It's about 1 ms for 200 boards; rendering is what's slow.
- Validation lives in `validateAndNormalize`. Add new checks there and test
  them in `test/model.test.ts`.

### Saved settings (`src/storage.ts`)

- Only settings that differ from the defaults are saved, so unchanged settings
  pick up new defaults after a deploy.
- Each save merges only the keys that edit changed into the latest stored data,
  so edits in other tabs aren't overwritten.
- `parseStoredSettings` and `parseEntryGroup` check each field's type when
  loading. **A new `Settings` or `EntryGroup` field must be added there**, or it
  won't survive a reload. Bump `STORAGE_VERSION` only for changes old data
  can't be read as.
- Anything a user can save must have a stable URL. Vite-imported assets get a
  content hash that changes each deploy, so put images that end up in saved
  settings (like sponsor logos) in `public/` and reference them with a
  relative path (`sponsors/x.svg`).

### Rendering performance

- Profile the production build (`pnpm run build && pnpm run serve`). The dev
  server is about 5x slower because of Preact's debug tooling.
- Generated boards use `content-visibility: auto`. Reading layout or computed style for
  a cell (`getComputedStyle`, `getBoundingClientRect`) forces Chromium to
  compute that board's styles, so keep those reads off the cache-hit path in
  `useResizeText`.
- `useResizeText` caches font sizes per text and shrinks text that's too tall
  (3 lines) or too wide (a long word), down to 10px. The first board to show
  a text sets its size for every board, including printed ones. So:
  - Scale boards with `transform`, never `zoom`. It measures with
    `offsetHeight`, which ignores transforms but not `zoom`.
  - Don't hide boards with `display: none` while they mount. Hidden cells
    are skipped, and print doesn't re-measure them.
  - Keep board typography (font, `line-height`) in `.boards`, not inherited
    from the app's `body`.
- Only the generated boards (`.all-boards .board`) use
  `content-visibility: auto`, paired with `contain-intrinsic-block-size`.
  The preview boards are on screen at load, so they don't.

### Tests

- Tests run in happy-dom. There's no `localStorage` (Node 26's built-in one
  hides happy-dom's), so stub one with `vi.stubGlobal`, as
  `test/storage.test.ts` does.
- `console.log` output from tests isn't shown in the summary. For ad-hoc
  benchmarks, write to `process.stderr` instead.
- Use `createSplitMix32` from `src/utils/rng.ts` for deterministic boards.
- `test/index.test.ts` renders the whole app with the default settings, so
  changing the defaults (title, counts, groups) may need updates there.

## Checking UI changes

Unit tests don't cover layout, font sizes or print. For UI changes, also check
the production build in a real browser (for example Playwright with
Chromium):

- Screenshot a board (`.boards .board`) and the settings form.
- Check print with `page.emulateMedia({ media: "print" })` or a landscape
  11x8.5in `page.pdf()`. Print hides the settings, and each page holds two
  boards.
- To try specific settings, seed `localStorage` key
  `bingo-card-creator:settings` with `{ "version": 1, "settings": { ... } }`
  and reload.
- Check for clipped text: no `.cell-text` should have
  `scrollWidth > clientWidth`.

## Git and pull requests

- PRs are squash-merged. Start each independent branch from the latest `main` and keep
  one change per PR.
- **Stack dependent PRs with [`gh stack`](https://docs.github.com/en/pull-requests/reference/stacked-prs-cli-commands)**
  (`gh extension install github/gh-stack`) instead of hand-managing base
  branches. It sets each PR's base, keeps the stack linked on GitHub, and
  rebases the remaining branches after a lower PR is squash-merged:
  - `gh stack init <branch>` starts a stack on `main`. `gh stack add <branch>`
    adds a layer on top. Commit normally in between.
  - `gh stack submit` pushes every branch and creates or updates the PRs, with
    each PR based on the one below it.
  - After a PR in the stack merges, run `gh stack sync`. It rebases the rest
    of the stack onto the new base, drops the merged commits, and pushes with
    `--force-with-lease`. Force-pushing stack branches this way is expected.
  - Navigate with `gh stack up`, `down`, `top`, `bottom` and `view`.
- Without `gh stack`, two things go wrong. When a base PR merges and its
  branch is deleted, GitHub closes the PR stacked on it and won't reopen or
  retarget it. And merging `main` into the upper branch after a squash merge
  causes add/add conflicts, because git can't tell the work already landed.
  If `gh stack` isn't available, retarget the upper PR to `main` before the
  base PR merges. Then cherry-pick only the upper branch's own commits onto
  `main`, and use that result to resolve the merge.
- PR descriptions use **Changes** and **Testing** sections. Include measured
  numbers for performance work, and say what was checked in a browser.
- **Screenshots in PRs:** the GitHub API can't upload images. Commit the image
  (for example under `.github/pr-screenshots/`), link it in the description
  with a `raw.githubusercontent.com` URL that uses that commit's SHA, then
  remove the image in the next commit. The squash-merged diff won't include
  it, and the PR's ref keeps the commit, so the link keeps working.

## Content conventions

- Spell names as **SeattleJS** (capital S), **CascadiaJS**, **Fingerprint** /
  **FingerprintJS**, and **INTDEV** (all caps, as on internet.dev).
- Default entries: 40 characters max, words 13 characters max (enforced by
  `test/entries.test.ts`). See
  [docs/writing-entries.md](docs/writing-entries.md).
- The entries' shared Google Sheet is edited by collaborators. Check it before
  overwriting entries in either place, and ask before changing rows someone
  else edited.
