import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { parse, Slug } from './normalize';

export class NotRepositoryError extends Error {
  constructor() {
    super('not inside a git repository');
    this.name = 'NotRepositoryError';
  }
}

export class NoGithubRemoteError extends Error {
  constructor() {
    super('could not infer GitHub repo. Use: declare --repo owner/repo');
    this.name = 'NoGithubRemoteError';
  }
}

export class AmbiguousRepoError extends Error {
  constructor() {
    super('multiple GitHub remotes detected. Use: declare --repo owner/repo');
    this.name = 'AmbiguousRepoError';
  }
}

export function findRepoRoot(start: string): string {
  let dir = path.resolve(start);

  while (true) {
    if (hasGitDir(dir)) {
      return dir;
    }

    const parent = path.dirname(dir);
    if (parent === dir) {
      throw new NotRepositoryError();
    }
    dir = parent;
  }
}

function hasGitDir(dir: string): boolean {
  try {
    const gitPath = path.join(dir, '.git');
    const stats = fs.statSync(gitPath);
    return true;
  } catch {
    return false;
  }
}

export function detectGithubSlug(root: string): Slug {
  try {
    const output = execSync('git remote -v', {
      cwd: root,
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe']
    });
    return parseRemotes(output);
  } catch (err) {
    throw new Error(`failed to read git remotes: ${err}`);
  }
}

export function parseRemotes(output: string): Slug {
  const lines = output.trim().split('\n');
  const candidates: Map<string, Slug> = new Map();
  let originSlug: Slug | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed === '') {
      continue;
    }

    const fields = trimmed.split(/\s+/);
    if (fields.length < 2) {
      continue;
    }

    const name = fields[0];
    const remoteURL = fields[1];

    let slug: Slug;
    try {
      slug = parse(remoteURL);
    } catch {
      continue;
    }

    const key = slug.toString();
    if (!candidates.has(key)) {
      candidates.set(key, slug);
    }

    if (name === 'origin') {
      if (originSlug === null) {
        originSlug = slug;
      }
    }
  }

  if (originSlug !== null) {
    return originSlug;
  }

  if (candidates.size === 0) {
    throw new NoGithubRemoteError();
  }

  if (candidates.size > 1) {
    throw new AmbiguousRepoError();
  }

  const firstSlug = candidates.values().next().value;
  if (firstSlug) {
    return firstSlug;
  }

  throw new NoGithubRemoteError();
}
