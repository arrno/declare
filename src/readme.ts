import * as fs from 'fs';
import * as path from 'path';

export const BADGE_IMAGE_URL = 'https://www.blazingly.fast/api/badge.svg';
export const BADGE_LINK_URL = 'https://www.blazingly.fast';

export class ReadmeNotFoundError extends Error {
  constructor() {
    super('readme not found');
    this.name = 'ReadmeNotFoundError';
  }
}

const defaultCandidates = [
  'README.md',
  'Readme.md',
  'README.MD',
  'README.markdown',
  'README.Markdown',
  'README',
  'readme.md',
  'readme',
];

export function findDefault(root: string): string {
  for (const name of defaultCandidates) {
    const filePath = path.join(root, name);
    try {
      const stats = fs.statSync(filePath);
      if (!stats.isDirectory()) {
        return filePath;
      }
    } catch {
      continue;
    }
  }

  throw new ReadmeNotFoundError();
}

export function hasBadge(content: string): boolean {
  const lower = content.toLowerCase();
  if (lower.includes(BADGE_IMAGE_URL.toLowerCase())) {
    return true;
  }

  for (const line of lower.split('\n')) {
    if (line.includes('![') && line.includes('blazingly fast') && line.includes('blazingly.fast')) {
      return true;
    }
  }

  return false;
}

export function insertBadge(content: string, badge: string): string {
  if (badge.trim() === '') {
    throw new Error('badge content may not be empty');
  }

  const newline = detectNewline(content);
  const normalized = content.replace(/\r\n/g, '\n');
  let lines = normalized.split('\n');

  if (lines.length === 0) {
    lines = [''];
  }

  const titleIdx = findTitle(lines);
  if (titleIdx >= 0 && lineContainsBadge(lines[titleIdx])) {
    lines[titleIdx] = appendInlineBadge(lines[titleIdx], badge);
    return formatOutput(lines, newline);
  }

  let insertIdx = -1;
  let blockResult = findBadgeBlock(lines);
  if (!blockResult.ok && titleIdx >= 0 && titleIdx + 1 < lines.length) {
    const postResult = findBadgeBlock(lines.slice(titleIdx + 1));
    if (postResult.ok) {
      blockResult = {
        start: postResult.start + titleIdx + 1,
        end: postResult.end + titleIdx + 1,
        ok: true
      };
    }
  }

  if (blockResult.ok) {
    if (blockResult.start === blockResult.end) {
      lines[blockResult.end] = appendInlineBadge(lines[blockResult.end], badge);
      return formatOutput(lines, newline);
    }
    insertIdx = blockResult.end + 1;
  } else if (titleIdx >= 0) {
    insertIdx = titleIdx + 1;
    if (insertIdx < lines.length && lines[insertIdx].trim() !== '') {
      lines = insertLine(lines, insertIdx, '');
      insertIdx++;
    }
  }

  if (insertIdx === -1) {
    lines = [badge, '', ...lines];
  } else {
    lines = insertLine(lines, insertIdx, badge);
  }

  return formatOutput(lines, newline);
}

function detectNewline(content: string): string {
  if (content.includes('\r\n')) {
    return '\r\n';
  }
  return '\n';
}

function findBadgeBlock(lines: string[]): { start: number; end: number; ok: boolean } {
  const limit = Math.min(lines.length, 20);
  let inBlock = false;
  let start = -1;
  let end = -1;

  for (let i = 0; i < limit; i++) {
    const trimmed = lines[i].trim();
    if (trimmed === '') {
      if (inBlock) {
        break;
      }
      continue;
    }

    if (looksLikeBadge(trimmed)) {
      if (!inBlock) {
        inBlock = true;
        start = i;
      }
      end = i;
      continue;
    }

    if (inBlock) {
      break;
    }

    if (trimmed.startsWith('# ')) {
      break;
    }
  }

  if (inBlock && start >= 0 && end >= start) {
    return { start, end, ok: true };
  }

  return { start: -1, end: -1, ok: false };
}

function findTitle(lines: string[]): number {
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (trimmed.startsWith('# ')) {
      return i;
    }
  }
  return -1;
}

function looksLikeBadge(line: string): boolean {
  return line.startsWith('![') || line.startsWith('[![');
}

function lineContainsBadge(line: string): boolean {
  return line.includes('[![');
}

function appendInlineBadge(line: string, badge: string): string {
  const trimmed = line.replace(/[ \t]+$/, '');
  const space = trimmed !== '' ? ' ' : '';
  return trimmed + space + badge;
}

function insertLine(lines: string[], idx: number, value: string): string[] {
  if (idx < 0) {
    idx = 0;
  }

  if (idx >= lines.length) {
    return [...lines, value];
  }

  const out = [...lines.slice(0, idx), value, ...lines.slice(idx)];
  return out;
}

export function buildBadgeMarkdown(encodedSlug: string): string {
  return `[![blazingly fast](${BADGE_IMAGE_URL}?repo=${encodedSlug})](${BADGE_LINK_URL})`;
}

function formatOutput(lines: string[], newline: string): string {
  let output = lines.join('\n');
  if (!output.endsWith('\n')) {
    output += '\n';
  }

  if (newline === '\r\n') {
    output = output.replace(/\n/g, '\r\n');
  }

  return output;
}
