# Bingo Card Creator

Simple website to generate bingo cards to print from a list of statements. Useful for playing "human bingo" with friends and at events.

## Development

This project uses [pnpm](https://pnpm.io) (version pinned via `packageManager`)
and the Node.js version pinned via `volta` in `package.json`.

```sh
pnpm install     # install dependencies and the pre-commit hook
pnpm start       # start the Vite dev server
pnpm test        # run tests with Vitest
pnpm run lint    # type-check and check formatting
pnpm run build   # build for production into dist/
```

Working on the code or entries? See [AGENTS.md](AGENTS.md) for project notes
and [docs/writing-entries.md](docs/writing-entries.md) for entry length limits.

## Pre-commit formatting

`pnpm install` installs a pre-commit hook that runs [nano-staged](https://github.com/usmanyunusov/nano-staged)
with Prettier. Nano-staged preserves unstaged edits in partially staged files and
stages the formatted content automatically. Run `pnpm exec nano-staged` to run it
manually, or `pnpm run prepare` to reinstall the hook.

The installer resolves the hook directory through Git, so it supports linked
worktrees and respects `core.hooksPath`. Generated hooks have an ownership marker,
and the installer refuses to overwrite custom hooks or symlinks.

### Migrating from husky

This project previously used husky, which set `core.hooksPath` to `.husky/_`.
If `pnpm install` refuses to overwrite an unmanaged hook in `.husky/_`, reset
the hooks path and reinstall:

```sh
git config --unset core.hooksPath
rm -rf .husky
pnpm run prepare
```
