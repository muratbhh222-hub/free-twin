#!/usr/bin/env node
import { defaultCatalogDir, loadCatalog } from './catalog/load.ts';
import { runCli } from './cli-main.ts';

const code = await runCli(
  process.argv.slice(2),
  { stdout: (t) => process.stdout.write(t), stderr: (t) => process.stderr.write(t) },
  { fetchImpl: fetch, loadCatalog: (dir) => loadCatalog(dir ?? defaultCatalogDir()) },
);
process.exitCode = code;
