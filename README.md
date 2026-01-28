# @blazingly/declare

[![Tests](https://github.com/arrno/declare/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/arrno/declare/actions/workflows/tests.yml)

CLI tool to declare your project blazingly fast and add the official badge to your README.

## Installation

```bash
npm install -g @blazingly/declare
```

## Usage

Run `declare` from your project directory and it will:

1. Find the git root and infer `owner/repo` from your GitHub remotes
2. Detect whether the README already has a badge (noop if true)
3. Register the repo with the API (always including a blurb)
4. Append the badge snippet following the existing badge block or heading

```bash
declare                          # auto-detect repo and README
declare "Fast enough for me"     # custom blurb as positional arg
declare -m "Also fast"           # custom blurb via flag
declare --repo owner/repo        # override repo detection
```

### Options

-   `[blurb]` – positional argument for custom speed claim (trimmed, max 128 chars)
-   `-m, --blurb` – explicit speed claim (alternative to positional)
-   `--hidden` – mark submission as hidden
-   `--repo` – `owner/repo` or GitHub URL override
-   `--readme` – custom README path
-   `--dry-run` – skip API/write and describe actions
-   `--force-badge` – insert badge even if the API fails
-   `--json` – emit machine-readable output

If no blurb is provided, the CLI picks a random default and tells you which one it used.

### Environment

-   `BFAST_API_BASE_URL` (optional) – override the API host, useful when pointing at a local instance.

## Development

```bash
npm install
npm run build
npm test
```

The tool is designed to be idempotent: already-badged READMEs remain untouched and repeated submissions stay boring.
