import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { execSync } from 'child_process';
import { Writable } from 'stream';
import { run } from './cli';

class MockWritable extends Writable {
  public output = '';

  _write(chunk: any, encoding: string, callback: Function) {
    this.output += chunk.toString();
    callback();
  }
}

function initGitRepo(dir: string, remote: string): void {
  execSync('git init', { cwd: dir, stdio: 'pipe' });
  execSync(`git remote add origin ${remote}`, { cwd: dir, stdio: 'pipe' });
}

describe('cli unit tests', () => {
  test('exits with error when not in git repo', (done) => {
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'test-'));
    const readmePath = path.join(temp, 'README.md');
    fs.writeFileSync(readmePath, '# Demo\n');

    const originalCwd = process.cwd();
    process.chdir(temp);

    const stdout = new MockWritable();
    const stderr = new MockWritable();

    const originalExit = process.exit;
    let exitCode: number | undefined;
    process.exit = ((code?: number) => {
      exitCode = code;
      process.chdir(originalCwd);
      process.exit = originalExit;
      fs.rmSync(temp, { recursive: true, force: true });

      expect(exitCode).toBe(1);
      expect(stderr.output).toContain('not inside a git repository');
      done();
    }) as any;

    run([], stdout as any, stderr as any);
  });

  test('skips when already badged', (done) => {
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'test-'));
    initGitRepo(temp, 'https://github.com/arrno/demo.git');

    const badge = '[![blazingly fast](https://www.blazingly.fast/api/badge.svg?repo=arrno%2Fdemo)](https://www.blazingly.fast)';
    const readmePath = path.join(temp, 'README.md');
    const content = '# Demo\n' + badge + '\n';
    fs.writeFileSync(readmePath, content);

    const originalCwd = process.cwd();
    process.chdir(temp);

    const stdout = new MockWritable();
    const stderr = new MockWritable();

    const originalExit = process.exit;
    process.exit = ((code?: number) => {
      process.chdir(originalCwd);
      process.exit = originalExit;
      fs.rmSync(temp, { recursive: true, force: true });

      expect(code).toBe(0);
      expect(stdout.output).toContain('Already badged');
      done();
    }) as any;

    run([], stdout as any, stderr as any);
  });

  test('dry run with overrides', (done) => {
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'test-'));
    const readmePath = path.join(temp, 'README.md');
    fs.writeFileSync(readmePath, '# Title\n');

    const stdout = new MockWritable();
    const stderr = new MockWritable();

    const originalExit = process.exit;
    process.exit = ((code?: number) => {
      process.exit = originalExit;
      fs.rmSync(temp, { recursive: true, force: true });

      expect(code).toBe(0);
      expect(stdout.output).toContain('Dry run');
      expect(stdout.output).toContain('arrno/bfast');
      done();
    }) as any;

    run(['--repo', 'arrno/bfast', '--readme', readmePath, '--dry-run', '--blurb', 'fast'], stdout as any, stderr as any);
  });
});
