import * as fs from 'fs';
import * as path from 'path';
import { hasBadge, insertBadge, buildBadgeMarkdown } from './readme';

describe('readme', () => {
  describe('hasBadge', () => {
    test('detects badge by image URL', () => {
      const content = '[![blazingly fast](https://www.blazingly.fast/api/badge.svg?repo=x%2Fy)](https://www.blazingly.fast)';
      expect(hasBadge(content)).toBe(true);
    });

    test('detects badge by alt text', () => {
      const content = '[![Certified blazingly fast](https://example.com)](https://blazingly.fast)';
      expect(hasBadge(content)).toBe(true);
    });

    test('returns false when absent', () => {
      const content = '# Title\nSome text';
      expect(hasBadge(content)).toBe(false);
    });
  });

  describe('insertBadge', () => {
    test('preserves Windows newlines', () => {
      const content = '# Project\r\n\r\nSome text';
      const badge = '[![blazingly fast](https://blazingly.fast/api/badge.svg?repo=proj)](https://blazingly.fast)';

      const updated = insertBadge(content, badge);

      const want = '# Project\r\n' + badge + '\r\n\r\nSome text\r\n';
      expect(updated).toBe(want);

      // After removing CRLF, there should be no bare LF characters
      const withoutCRLF = updated.replace(/\r\n/g, '');
      expect(withoutCRLF.includes('\n')).toBe(false);
    });

    test('inserts after heading', () => {
      const content = '# Project\n\nSome text';
      const badge = '[![blazingly fast](https://blazingly.fast/api/badge.svg?repo=proj)](https://blazingly.fast)';

      const updated = insertBadge(content, badge);

      expect(updated).toBe('# Project\n' + badge + '\n\nSome text\n');
    });

    test('appends to inline badge on heading', () => {
      const content = '# Project [![ci](ci)](ci)\n\nSome text';
      const badge = '[![blazingly fast](https://blazingly.fast/api/badge.svg?repo=proj)](https://blazingly.fast)';

      const updated = insertBadge(content, badge);

      expect(updated).toBe('# Project [![ci](ci)](ci) ' + badge + '\n\nSome text\n');
    });

    test('appends to single line badge block', () => {
      const content = '# Project\n\n[![ci](ci)](ci)\n\nSome text';
      const badge = '[![blazingly fast](https://blazingly.fast/api/badge.svg?repo=proj)](https://blazingly.fast)';

      const updated = insertBadge(content, badge);

      expect(updated).toBe('# Project\n\n[![ci](ci)](ci) ' + badge + '\n\nSome text\n');
    });

    test('inserts after multi-line badge block', () => {
      const content = '# Project\n\n[![ci](ci)](ci)\n[![cov](cov)](cov)\n\nSome text';
      const badge = '[![blazingly fast](https://blazingly.fast/api/badge.svg?repo=proj)](https://blazingly.fast)';

      const updated = insertBadge(content, badge);

      expect(updated).toBe('# Project\n\n[![ci](ci)](ci)\n[![cov](cov)](cov)\n' + badge + '\n\nSome text\n');
    });

    test('throws on empty badge', () => {
      expect(() => insertBadge('# Title', '')).toThrow('badge content may not be empty');
    });
  });

  describe('insertBadge with testdata', () => {
    const badge = '[![blazingly fast](https://blazingly.fast/api/badge.svg?repo=proj)](https://blazingly.fast)';
    const cases = loadInsertBadgeCases();

    cases.forEach(tc => {
      test(tc.name, () => {
        const updated = insertBadge(tc.before, badge);
        expect(updated).toBe(tc.after);
      });
    });
  });

  describe('buildBadgeMarkdown', () => {
    test('constructs badge markdown', () => {
      const badge = buildBadgeMarkdown('arrno%2Fbfast');
      expect(badge).toBe('[![blazingly fast](https://www.blazingly.fast/api/badge.svg?repo=arrno%2Fbfast)](https://www.blazingly.fast)');
    });
  });
});

interface InsertBadgeCase {
  name: string;
  before: string;
  after: string;
}

function loadInsertBadgeCases(): InsertBadgeCase[] {
  const testdataPath = path.join(__dirname, '__testdata__', 'insert_badge_cases.txt');
  const content = fs.readFileSync(testdataPath, 'utf-8');
  const lines = content.split('\n');

  const cases: InsertBadgeCase[] = [];
  let current: Partial<InsertBadgeCase> | null = null;
  let mode: 'before' | 'after' | '' = '';
  let buf: string[] = [];

  const save = () => {
    if (!current || !mode) return;
    const text = buf.join('\n');
    if (mode === 'before') {
      current.before = text;
    } else if (mode === 'after') {
      current.after = text;
    }
    buf = [];
    mode = '';
  };

  for (const line of lines) {
    if (line.startsWith('=== case:')) {
      if (current) {
        throw new Error(`Started new case before closing ${current.name}`);
      }
      const name = line.replace('=== case:', '').replace('===', '').trim();
      current = { name };
    } else if (line === '--- before ---') {
      if (!current) {
        throw new Error('Encountered before block without active case');
      }
      save();
      mode = 'before';
    } else if (line === '--- after ---') {
      save();
      mode = 'after';
    } else if (line === '=== end ===') {
      save();
      if (!current || !current.before || !current.after) {
        throw new Error('Encountered malformed case ending');
      }
      cases.push(current as InsertBadgeCase);
      current = null;
    } else if (mode) {
      buf.push(line);
    }
  }

  if (current) {
    throw new Error(`Unterminated case ${current.name}`);
  }

  if (cases.length === 0) {
    throw new Error('No insert badge cases loaded');
  }

  return cases;
}
