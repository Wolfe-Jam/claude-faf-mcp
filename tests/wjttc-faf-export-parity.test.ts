/**
 * WJTTC — claude-faf-mcp writes what `faf export` and `faf sync` write (BRAKE)
 *
 * The reference is the bundled faf-cli's own command (node_modules/faf-cli,
 * never a `faf` on PATH), run in a twin of the repo, not a copy of
 * claude-faf-mcp's calls into faf-cli's writers: a copy drifts with the code it
 * copies (the Fable review of #190). Cases:
 *   - a number in project.faf renders as written (`2026.10`, not `2026.1`)
 *   - a legacy `.faf` is named `.faf` in every file (claim=, the pointer)
 *   - CLAUDE.md carries `faf sync`'s @AGENTS.md import when AGENTS.md is beside it
 * claude-faf-mcp writes beside the facts file (a project.faf one folder up
 * included), so the reference runs in that folder too.
 */
import { describe, test, expect, beforeAll, afterAll } from 'bun:test';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { execFileSync } from 'child_process';
import { ClaudeFafMcpServer } from '../src/server.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';

type R = { isError?: boolean; content: Array<{ type: string; text?: string }> };
const CLI = path.join(import.meta.dir, '..', 'node_modules', 'faf-cli', 'dist', 'cli.js');
const FAF = [
  'faf_version: "3.0"',
  'project:',
  '  name: parity-demo',
  '  goal: Prove the doors write the engine bytes',
  '  main_language: TypeScript',
  'human_context:',
  '  who: developers',
  '  when: 2026.10',
  '',
].join('\n');
const PKG = JSON.stringify({ name: 'parity-demo', scripts: { test: 'bun test', build: 'tsc' } });
const FILES = ['AGENTS.md', 'GEMINI.md', '.cursorrules', '.github/copilot-instructions.md'];
const stripTs = (s: string): string => s.replace(/\d{4}-\d{2}-\d{2}T[\d:.]+Z?/g, '<TS>');
const read = (p: string): string => fs.readFileSync(p, 'utf-8');

const roots: string[] = [];
let client: Client;
let server: ClaudeFafMcpServer;

/** A repo whose facts file is `name`; `pkg` is a folder below it. */
function repo(name: 'project.faf' | '.faf'): { dir: string; pkg: string } {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'cfm-parity-')));
  roots.push(root);
  const dir = path.join(root, 'app');
  const pkg = path.join(dir, 'pkg');
  fs.mkdirSync(pkg, { recursive: true });
  fs.writeFileSync(path.join(dir, name), FAF);
  fs.writeFileSync(path.join(dir, 'package.json'), PKG);
  fs.writeFileSync(path.join(dir, 'AGENTS.md'), '# Team notes\n');
  return { dir, pkg };
}

beforeAll(async () => {
  delete process.env.FAF_TOOLS;
  server = new ClaudeFafMcpServer({ transport: 'stdio' } as any);
  const [c, s] = InMemoryTransport.createLinkedPair();
  await server.getServer().connect(s);
  client = new Client({ name: 'wjttc-parity', version: '1.0.0' }, { capabilities: {} });
  await client.connect(c);
});

afterAll(async () => {
  await client.close();
  await server.getServer().close();
  for (const r of roots) {fs.rmSync(r, { recursive: true, force: true });}
});

describe('claude-faf-mcp writes what faf export / faf sync write (faf-cli 8.13.2)', () => {
  for (const [name, from] of [['project.faf', 'dir'], ['.faf', 'dir'], ['project.faf', 'pkg']] as const) {
    test(`${name}, path = ${from === 'dir' ? 'the project' : 'a folder below it'}: faf_sync { all } = faf export + faf sync`, async () => {
      const mine = repo(name);
      const theirs = repo(name);
      const r = (await client.callTool({ name: 'faf_sync', arguments: { path: mine[from], all: true } })) as R;
      expect(r.isError).toBeFalsy();
      execFileSync(process.execPath, [CLI, 'export', '--agents', '--gemini', '--cursor', '--copilot'], { cwd: theirs.dir, stdio: 'ignore' });
      execFileSync(process.execPath, [CLI, 'sync'], { cwd: theirs.dir, stdio: 'ignore' });
      for (const f of FILES) {
        expect(read(path.join(mine.dir, f))).toBe(read(path.join(theirs.dir, f)));
      }
      const claude = read(path.join(mine.dir, 'CLAUDE.md'));
      expect(stripTs(claude)).toBe(stripTs(read(path.join(theirs.dir, 'CLAUDE.md'))));
      expect(claude).toContain('@AGENTS.md');
      for (const f of [...FILES, 'CLAUDE.md']) {
        expect(read(path.join(mine.dir, f))).toContain(`claim=${name}`);
      }
      expect(read(path.join(mine.dir, 'GEMINI.md'))).toContain('2026.10');
    });
  }
});
