# zpr

Create [zellij](https://zellij.dev) sessions for GitHub PRs with git worktrees — one command to get a fresh shell at the right branch, ready to work.

## How it works

For each PR number you pass, `zpr` will:

1. Fetch the branch name and PR title from GitHub
2. Create a git worktree at `<repo-parent>/<repo-name>-worktrees/<branch>`
3. Start a background zellij session named `pr-<number>-<slug>` with your default shell at the worktree path

## Requirements

- [Bun](https://bun.sh)
- [GitHub CLI](https://cli.github.com) (`gh`)
- [zellij](https://zellij.dev)
- [git](https://git-scm.com)

## Install

```sh
git clone https://github.com/n-filatov/zpr ~/Development/zpr
ln -sf ~/Development/zpr/zpr.ts ~/.local/bin/zpr
chmod +x ~/.local/bin/zpr
```

Make sure `~/.local/bin` is in your `PATH`.

## Usage

Run from inside any git repository with a GitHub remote.

### Single PR

```sh
zpr 4382
```

### Multiple PRs

```sh
zpr 4382 4383 4384
```

### From a plan file

One PR number per line. Blank lines and `#` comments are ignored.

```sh
# plan.txt
4382  # auth refactor
4383
4384
```

```sh
zpr --plan plan.txt
```

Session names are prefixed with the filename (up to 8 chars): `plan-4382-...`

### Options

| Flag | Description |
|---|---|
| `--plan <file>` | Read PR numbers from a file |
| `--prefix <name>` | Override the session name prefix (default: `pr`) |
| `--worktree-base <path>` | Override where worktrees are created |

## Session names

Sessions are named `<prefix>-<pr>-<slug>` (max 28 chars) where slug is derived from the PR title with conventional commit prefixes stripped. For example:

- PR `feat(auth): add OAuth support` → `pr-4382-add-oauth-sup`

## Attach to a session

```sh
zellij attach pr-4382-add-oauth-sup
```

Or list all active sessions:

```sh
zellij list-sessions
```

## Worktrees

Worktrees are created at `<repo-parent>/<repo-name>-worktrees/<branch>`. For a repo at `~/Development/frontend`, worktrees land at `~/Development/frontend-worktrees/<branch>`.

If a worktree already exists for the branch, it is reused. Same for sessions.
