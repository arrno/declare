import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { findRepoRoot, parseRemotes, NotRepositoryError, NoGithubRemoteError, AmbiguousRepoError } from './git';
import { Slug } from './normalize';

describe('git', () => {
  describe('findRepoRoot', () => {
    test('finds repo root', () => {
      const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'test-'));
      const gitDir = path.join(temp, '.git');
      fs.mkdirSync(gitDir);

      const nested = path.join(temp, 'a', 'b');
      fs.mkdirSync(nested, { recursive: true });

      const root = findRepoRoot(nested);
      expect(root).toBe(temp);

      fs.rmSync(temp, { recursive: true, force: true });
    });

    test('throws when not in repo', () => {
      const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'test-'));
      expect(() => findRepoRoot(temp)).toThrow(NotRepositoryError);
      fs.rmSync(temp, { recursive: true, force: true });
    });
  });

  describe('parseRemotes', () => {
    test('prefers origin', () => {
      const output = `upstream\thttps://github.com/other/repo.git (fetch)
origin\tgit@github.com:arrno/bfast.git (push)`;

      const slug = parseRemotes(output);
      expect(slug.owner).toBe('arrno');
      expect(slug.repo).toBe('bfast');
    });

    test('throws on ambiguous remotes', () => {
      const output = `upstream\thttps://github.com/foo/bar.git (fetch)
another\tgit@github.com:baz/qux.git (fetch)`;

      expect(() => parseRemotes(output)).toThrow(AmbiguousRepoError);
    });

    test('throws when no GitHub remote', () => {
      const output = 'origin\thttps://gitlab.com/foo/bar.git (fetch)';
      expect(() => parseRemotes(output)).toThrow(NoGithubRemoteError);
    });
  });
});
