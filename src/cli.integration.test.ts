import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import * as http from 'http';
import { execSync } from 'child_process';
import { Writable } from 'stream';
import { run } from './cli';
import { hasBadge, buildBadgeMarkdown } from './readme';

class MockWritable extends Writable {
  public output = '';

  _write(chunk: any, encoding: string, callback: Function) {
    this.output += chunk.toString();
    callback();
  }
}

interface Submission {
  repoUrl: string;
  isBlazinglyFast: boolean;
  blurb: string;
  hidden: boolean;
}

function initGitRepo(dir: string, remote: string): void {
  execSync('git init', { cwd: dir, stdio: 'pipe' });
  execSync(`git remote add origin ${remote}`, { cwd: dir, stdio: 'pipe' });
}

function createMockServer(handler: (req: http.IncomingMessage, res: http.ServerResponse) => void): Promise<{ url: string; close: () => void }> {
  return new Promise((resolve) => {
    const server = http.createServer(handler);
    server.listen(0, () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      resolve({
        url: `http://localhost:${port}`,
        close: () => server.close()
      });
    });
  });
}

describe('cli integration', () => {
  test('registers and badges end-to-end', async () => {
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'test-'));
    initGitRepo(temp, 'https://github.com/arrno/demo.git');

    const readmePath = path.join(temp, 'README.md');
    fs.writeFileSync(readmePath, '# Demo\n\nHi');

    let receivedPayload: Submission | undefined;
    const server = await createMockServer((req, res) => {
      if (req.url !== '/api/project') {
        res.writeHead(404);
        res.end();
        return;
      }

      let body = '';
      req.on('data', chunk => body += chunk.toString());
      req.on('end', () => {
        receivedPayload = JSON.parse(body);
        res.writeHead(201, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ id: '1' }));
      });
    });

    const originalCwd = process.cwd();
    const originalEnv = process.env.BFAST_API_BASE_URL;
    process.chdir(temp);
    process.env.BFAST_API_BASE_URL = server.url;

    const stdout = new MockWritable();
    const stderr = new MockWritable();

    const originalExit = process.exit;
    let exitCode: number | undefined;

    const exitPromise = new Promise<void>((resolve) => {
      process.exit = ((code?: number) => {
        exitCode = code;
        resolve();
      }) as any;
    });

    run(['--blurb', 'Verified'], stdout as any, stderr as any);

    await exitPromise;

    process.exit = originalExit;
    process.chdir(originalCwd);
    if (originalEnv) {
      process.env.BFAST_API_BASE_URL = originalEnv;
    } else {
      delete process.env.BFAST_API_BASE_URL;
    }
    server.close();

    expect(exitCode).toBe(0);
    expect(receivedPayload).toBeDefined();
    expect(receivedPayload!.repoUrl).toBe('https://github.com/arrno/demo');
    expect(receivedPayload!.blurb).toBe('Verified');

    const updated = fs.readFileSync(readmePath, 'utf-8');
    expect(hasBadge(updated)).toBe(true);

    fs.rmSync(temp, { recursive: true, force: true });
  });

  test('skips when already badged', async () => {
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'test-'));
    initGitRepo(temp, 'https://github.com/arrno/demo.git');

    const badge = buildBadgeMarkdown('arrno%2Fdemo');
    const readmePath = path.join(temp, 'README.md');
    const content = '# Demo\n' + badge + '\n';
    fs.writeFileSync(readmePath, content);

    const server = await createMockServer((req, res) => {
      // Should not be called
      res.writeHead(500);
      res.end('API should not be called');
      throw new Error('API should not be called when badge exists');
    });

    const originalCwd = process.cwd();
    const originalEnv = process.env.BFAST_API_BASE_URL;
    process.chdir(temp);
    process.env.BFAST_API_BASE_URL = server.url;

    const stdout = new MockWritable();
    const stderr = new MockWritable();

    const originalExit = process.exit;
    let exitCode: number | undefined;

    const exitPromise = new Promise<void>((resolve) => {
      process.exit = ((code?: number) => {
        exitCode = code;
        resolve();
      }) as any;
    });

    run([], stdout as any, stderr as any);

    await exitPromise;

    process.exit = originalExit;
    process.chdir(originalCwd);
    if (originalEnv) {
      process.env.BFAST_API_BASE_URL = originalEnv;
    } else {
      delete process.env.BFAST_API_BASE_URL;
    }
    server.close();

    expect(exitCode).toBe(0);
    expect(stdout.output).toContain('Already badged');

    fs.rmSync(temp, { recursive: true, force: true });
  });

  test('manual repo override', async () => {
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'test-'));
    const readmePath = path.join(temp, 'README.md');
    fs.writeFileSync(readmePath, '# Demo\n');

    let receivedPayload: Submission | undefined;
    const server = await createMockServer((req, res) => {
      let body = '';
      req.on('data', chunk => body += chunk.toString());
      req.on('end', () => {
        receivedPayload = JSON.parse(body);
        res.writeHead(201);
        res.end();
      });
    });

    const originalEnv = process.env.BFAST_API_BASE_URL;
    process.env.BFAST_API_BASE_URL = server.url;

    const stdout = new MockWritable();
    const stderr = new MockWritable();

    const originalExit = process.exit;
    let exitCode: number | undefined;

    const exitPromise = new Promise<void>((resolve) => {
      process.exit = ((code?: number) => {
        exitCode = code;
        resolve();
      }) as any;
    });

    run(['--repo', 'arrno/demo', '--readme', readmePath, '--blurb', 'Override'], stdout as any, stderr as any);

    await exitPromise;

    process.exit = originalExit;
    if (originalEnv) {
      process.env.BFAST_API_BASE_URL = originalEnv;
    } else {
      delete process.env.BFAST_API_BASE_URL;
    }
    server.close();

    expect(exitCode).toBe(0);
    expect(receivedPayload).toBeDefined();
    expect(receivedPayload!.repoUrl).toBe('https://github.com/arrno/demo');
    expect(receivedPayload!.blurb).toBe('Override');

    fs.rmSync(temp, { recursive: true, force: true });
  });

  test('fails on API errors', async () => {
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'test-'));
    initGitRepo(temp, 'https://github.com/arrno/demo.git');
    const readmePath = path.join(temp, 'README.md');
    fs.writeFileSync(readmePath, '# Demo\n');

    const server = await createMockServer((req, res) => {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'upstream unavailable' }));
    });

    const originalCwd = process.cwd();
    const originalEnv = process.env.BFAST_API_BASE_URL;
    process.chdir(temp);
    process.env.BFAST_API_BASE_URL = server.url;

    const stdout = new MockWritable();
    const stderr = new MockWritable();

    const originalExit = process.exit;
    let exitCode: number | undefined;

    const exitPromise = new Promise<void>((resolve) => {
      process.exit = ((code?: number) => {
        exitCode = code;
        resolve();
      }) as any;
    });

    run(['-m', 'claims'], stdout as any, stderr as any);

    await exitPromise;

    process.exit = originalExit;
    process.chdir(originalCwd);
    if (originalEnv) {
      process.env.BFAST_API_BASE_URL = originalEnv;
    } else {
      delete process.env.BFAST_API_BASE_URL;
    }
    server.close();

    expect(exitCode).not.toBe(0);
    expect(stderr.output).toContain('upstream unavailable');

    const content = fs.readFileSync(readmePath, 'utf-8');
    expect(hasBadge(content)).toBe(false);

    fs.rmSync(temp, { recursive: true, force: true });
  });

  test('fails when not in git repo', (done) => {
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'test-'));
    fs.writeFileSync(path.join(temp, 'README.md'), '# Demo\n');

    const originalCwd = process.cwd();
    process.chdir(temp);

    const stdout = new MockWritable();
    const stderr = new MockWritable();

    const originalExit = process.exit;
    process.exit = ((code?: number) => {
      process.chdir(originalCwd);
      process.exit = originalExit;
      fs.rmSync(temp, { recursive: true, force: true });

      expect(code).not.toBe(0);
      expect(stderr.output).toContain('not inside a git repository');
      done();
    }) as any;

    run([], stdout as any, stderr as any);
  });

  test('fails when README missing', (done) => {
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'test-'));
    initGitRepo(temp, 'https://github.com/arrno/demo.git');

    const originalCwd = process.cwd();
    process.chdir(temp);

    const stdout = new MockWritable();
    const stderr = new MockWritable();

    const originalExit = process.exit;
    process.exit = ((code?: number) => {
      process.chdir(originalCwd);
      process.exit = originalExit;
      fs.rmSync(temp, { recursive: true, force: true });

      expect(code).not.toBe(0);
      expect(stderr.output).toContain('readme not found');
      done();
    }) as any;

    run([], stdout as any, stderr as any);
  });
});
