#!/usr/bin/env node

import { run } from './cli';

const exitCode = run(process.argv.slice(2), process.stdout, process.stderr);
if (exitCode !== 0) {
  process.exit(exitCode);
}
