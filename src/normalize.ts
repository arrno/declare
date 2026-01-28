export class Slug {
  constructor(public readonly owner: string, public readonly repo: string) {}

  toString(): string {
    return `${this.owner}/${this.repo}`;
  }

  repoURL(): string {
    return `https://github.com/${this.owner}/${this.repo}`;
  }

  encoded(): string {
    return encodeURIComponent(this.toString());
  }
}

export class InvalidRepoError extends Error {
  constructor() {
    super('invalid GitHub repository reference');
    this.name = 'InvalidRepoError';
  }
}

const slugPattern = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const partPattern = /^[A-Za-z0-9_.-]+$/;

export function parse(input: string): Slug {
  const trimmed = input.trim();
  if (trimmed === '') {
    throw new InvalidRepoError();
  }

  const normalized = trimmed.replace(/\/$/, '');

  if (slugPattern.test(normalized)) {
    const parts = normalized.split('/', 2);
    return newSlug(parts[0], parts[1]);
  }

  const urlSlug = fromURL(normalized);
  if (urlSlug) {
    return urlSlug;
  }

  const scpSlug = fromSCP(normalized);
  if (scpSlug) {
    return scpSlug;
  }

  throw new InvalidRepoError();
}

function newSlug(owner: string, repo: string): Slug {
  const trimmedOwner = owner.trim();
  let trimmedRepo = repo.trim();
  trimmedRepo = trimmedRepo.replace(/\.git$/, '');

  if (trimmedOwner === '' || trimmedRepo === '') {
    throw new InvalidRepoError();
  }

  if (!partPattern.test(trimmedOwner) || !partPattern.test(trimmedRepo)) {
    throw new InvalidRepoError();
  }

  return new Slug(trimmedOwner, trimmedRepo);
}

function fromURL(raw: string): Slug | null {
  try {
    const parsed = new URL(raw);

    if (!parsed.host) {
      return null;
    }

    const host = parsed.host.toLowerCase();
    if (host !== 'github.com') {
      return null;
    }

    const path = parsed.pathname.replace(/^\/+|\/+$/g, '');
    if (path === '') {
      return null;
    }

    const segments = path.split('/');
    if (segments.length < 2) {
      return null;
    }

    try {
      return newSlug(segments[0], segments[1]);
    } catch {
      return null;
    }
  } catch {
    return null;
  }
}

function fromSCP(raw: string): Slug | null {
  if (!raw.includes(':')) {
    return null;
  }

  const parts = raw.split(':', 2);
  const host = parts[0];
  let path = parts[1];

  if (!host.includes('github.com')) {
    return null;
  }

  path = path.replace(/^\/+|\/+$/g, '');
  if (path === '') {
    return null;
  }

  const segments = path.split('/');
  if (segments.length < 2) {
    return null;
  }

  try {
    return newSlug(segments[0], segments[1]);
  } catch {
    return null;
  }
}
