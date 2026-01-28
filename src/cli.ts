import * as fs from 'fs';
import * as path from 'path';
import { Client, AlreadyRegisteredError, Submission } from './api';
import * as blurb from './blurb';
import * as git from './git';
import * as normalize from './normalize';
import * as readme from './readme';

const API_BASE_ENV = 'BFAST_API_BASE_URL';

export interface Options {
  blurb: string;
  blurbProvided: boolean;
  repoInput: string;
  readmeInput: string;
  hidden: boolean;
  dryRun: boolean;
  forceBadge: boolean;
  json: boolean;
}

export interface Result {
  repo: string;
  repoUrl: string;
  readme: string;
  blurb: string;
  hidden: boolean;
  registered: boolean;
  alreadyRegistered: boolean;
  badgeInserted: boolean;
  alreadyBadged: boolean;
  dryRun: boolean;
  badge: string;
  badgeImage: string;
  badgeLink: string;
  registrationError?: string;
}

export function run(args: string[], stdout: NodeJS.WriteStream, stderr: NodeJS.WriteStream): number {
  let opts: Options;
  try {
    opts = parseArgs(args);
  } catch (err) {
    if (err instanceof HelpRequestedError) {
      return 0;
    }
    emitError(err, false, stdout, stderr);
    return 2;
  }

  execute(opts, stderr)
    .then(res => {
      emitResult(res, opts.json, stdout);
      process.exit(0);
    })
    .catch(err => {
      emitError(err, opts.json, stdout, stderr);
      process.exit(1);
    });

  return 0;
}

class HelpRequestedError extends Error {}

function parseArgs(args: string[]): Options {
  const opts: Options = {
    blurb: '',
    blurbProvided: false,
    repoInput: '',
    readmeInput: '',
    hidden: false,
    dryRun: false,
    forceBadge: false,
    json: false,
  };

  const positional: string[] = [];

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    if (arg === '-h' || arg === '--help') {
      printHelp();
      throw new HelpRequestedError();
    }

    if (arg === '--blurb' || arg === '-m') {
      if (i + 1 >= args.length) {
        throw new Error(`${arg} requires a value`);
      }
      opts.blurb = args[++i];
      opts.blurbProvided = true;
    } else if (arg === '--repo') {
      if (i + 1 >= args.length) {
        throw new Error('--repo requires a value');
      }
      opts.repoInput = args[++i];
    } else if (arg === '--readme') {
      if (i + 1 >= args.length) {
        throw new Error('--readme requires a value');
      }
      opts.readmeInput = args[++i];
    } else if (arg === '--hidden') {
      opts.hidden = true;
    } else if (arg === '--dry-run') {
      opts.dryRun = true;
    } else if (arg === '--force-badge') {
      opts.forceBadge = true;
    } else if (arg === '--json') {
      opts.json = true;
    } else if (arg.startsWith('-')) {
      throw new Error(`unknown flag: ${arg}`);
    } else {
      positional.push(arg);
    }
  }

  if (positional.length > 1) {
    throw new Error('too many positional arguments');
  }

  // Positional argument is treated as the blurb
  if (positional.length === 1) {
    if (opts.blurbProvided) {
      throw new Error('blurb provided via flag and positional argument');
    }
    opts.blurb = positional[0];
    opts.blurbProvided = true;
  }

  opts.blurb = opts.blurb.trim();
  opts.repoInput = opts.repoInput.trim();
  opts.readmeInput = opts.readmeInput.trim();

  return opts;
}

function printHelp(): void {
  const help = `
declare - Register your project as blazingly fast

Usage:
  declare [blurb]
  declare [options]

Arguments:
  [blurb]               Custom speed claim (max 128 chars)

Options:
  -m, --blurb <text>    Custom blurb text (alternative to positional)
  --repo <owner/repo>   Target repository (owner/repo or GitHub URL)
  --readme <path>       Path to README (defaults to repo README)
  --hidden              Submit as hidden
  --dry-run             Show actions without making changes
  --force-badge         Insert badge even if API call fails
  --json                Emit machine-readable JSON output
  -h, --help            Show this help message

Examples:
  declare                          # auto-detect repo and README
  declare "Fast enough for me"     # custom blurb as positional arg
  declare -m "Also fast"           # custom blurb via flag
  declare --repo owner/repo        # override repo detection

Environment:
  BFAST_API_BASE_URL    Override API host (optional)
`;
  console.log(help);
}

async function execute(opts: Options, stderr: NodeJS.WriteStream): Promise<Result> {
  const cwd = process.cwd();

  let root = '';
  try {
    root = git.findRepoRoot(cwd);
  } catch (err) {
    if (!(err instanceof git.NotRepositoryError)) {
      throw err;
    }
    root = '';
  }

  let slug: normalize.Slug;
  if (opts.repoInput !== '') {
    slug = normalize.parse(opts.repoInput);
  } else {
    if (root === '') {
      throw new git.NotRepositoryError();
    }
    slug = git.detectGithubSlug(root);
  }

  const readmePath = resolveReadmePath(root, cwd, opts.readmeInput);

  let stats: fs.Stats;
  try {
    stats = fs.statSync(readmePath);
  } catch (err) {
    throw new Error(`unable to access README: ${err}`);
  }

  if (stats.isDirectory()) {
    throw new Error(`${readmePath} is a directory`);
  }

  const content = fs.readFileSync(readmePath, 'utf-8');

  const res: Result = {
    repo: slug.toString(),
    repoUrl: slug.repoURL(),
    readme: readmePath,
    blurb: '',
    hidden: opts.hidden,
    registered: false,
    alreadyRegistered: false,
    badgeInserted: false,
    alreadyBadged: false,
    dryRun: opts.dryRun,
    badge: '',
    badgeImage: readme.BADGE_IMAGE_URL,
    badgeLink: readme.BADGE_LINK_URL,
  };

  if (readme.hasBadge(content)) {
    res.alreadyBadged = true;
    return res;
  }

  let blurbText: string;
  if (opts.blurbProvided) {
    blurbText = blurb.normalize(opts.blurb);
  } else {
    blurbText = blurb.random();
    stderr.write(`No blurb provided.\nUsing default speed claim: "${blurbText}".\n`);
  }
  res.blurb = blurbText;

  const badge = readme.buildBadgeMarkdown(slug.encoded());
  res.badge = badge;

  if (opts.dryRun) {
    return res;
  }

  const apiBase = process.env[API_BASE_ENV]?.trim() || '';
  const client = new Client(apiBase);

  try {
    await registerRepo(client, slug, opts, res);
  } catch (err) {
    if (!opts.forceBadge) {
      throw err;
    }
    res.registrationError = String(err);
    stderr.write(`Warning: registration failed (${err}). Continuing due to --force-badge.\n`);
  }

  const updated = readme.insertBadge(content, badge);

  fs.writeFileSync(readmePath, updated, { mode: stats.mode });

  res.badgeInserted = true;

  return res;
}

async function registerRepo(
  client: Client,
  slug: normalize.Slug,
  opts: Options,
  res: Result
): Promise<void> {
  const submission: Submission = {
    repoUrl: slug.repoURL(),
    isBlazinglyFast: true,
    blurb: res.blurb,
    hidden: opts.hidden,
  };

  try {
    await client.submit(submission);
    res.registered = true;
  } catch (err) {
    if (err instanceof AlreadyRegisteredError) {
      res.alreadyRegistered = true;
      return;
    }
    throw err;
  }
}

function resolveReadmePath(root: string, cwd: string, override: string): string {
  if (override !== '') {
    if (path.isAbsolute(override)) {
      return override;
    }
    const base = root !== '' ? root : cwd;
    return path.join(base, override);
  }

  if (root === '') {
    throw new Error('cannot locate README outside a git repo; pass --readme');
  }

  return readme.findDefault(root);
}

function printSummary(stdout: NodeJS.WriteStream, res: Result): void {
  if (res.alreadyRegistered && !res.registered) {
    stdout.write(`Repo ${res.repo} already registered. Badge inserted.\n`);
  } else if (res.registrationError) {
    stdout.write(`Registration failed (${res.registrationError}). Badge inserted.\n`);
  } else {
    stdout.write(`Registered ${res.repo} with blurb: "${res.blurb}"\n`);
  }
  stdout.write(`Badge added to ${res.readme}\n`);
}

function emitResult(res: Result, jsonOut: boolean, stdout: NodeJS.WriteStream): void {
  if (jsonOut) {
    stdout.write(JSON.stringify(res) + '\n');
    return;
  }

  if (res.alreadyBadged) {
    stdout.write('Already badged. No changes.\n');
  } else if (res.dryRun) {
    stdout.write(`Dry run: would register ${res.repo} and update ${res.readme}\n`);
  } else {
    printSummary(stdout, res);
  }
}

function emitError(err: any, jsonOut: boolean, stdout: NodeJS.WriteStream, stderr: NodeJS.WriteStream): void {
  if (jsonOut) {
    stdout.write(JSON.stringify({ error: String(err) }) + '\n');
    return;
  }

  stderr.write(`Error: ${err}\n`);
}
