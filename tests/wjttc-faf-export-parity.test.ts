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
 *   - a project.faf one folder up is named `../project.faf`, and the files land in
 *     the folder asked for, as `faf export` / `faf sync` run there put them
 *   - a fresh repo (no AGENTS.md yet): AGENTS.md is written before CLAUDE.md
 */
import { describe, test, expect, beforeAll, afterAll } from 'bun:test';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { execFileSync } from 'child_process';
import { ClaudeFafMcpServer } from '../src/server.js';
import { sessionRefresh } from '../src/faf-core/commands/session-refresh.js';
import { agentsExportCommand } from '../src/faf-core/commands/agents.js';
import { conductorExportCommand } from '../src/faf-core/commands/conductor.js';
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

/** A repo whose facts file is `name`; `pkg` is a folder below it. With
 *  `agents`, an AGENTS.md of the team's own is already there. */
function repo(name: 'project.faf' | '.faf', agents = true): { dir: string; pkg: string } {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'cfm-parity-')));
  roots.push(root);
  const dir = path.join(root, 'app');
  const pkg = path.join(dir, 'pkg');
  fs.mkdirSync(pkg, { recursive: true });
  fs.writeFileSync(path.join(dir, name), FAF);
  fs.writeFileSync(path.join(dir, 'package.json'), PKG);
  if (agents) {
    fs.writeFileSync(path.join(dir, 'AGENTS.md'), '# Team notes\n');
    fs.writeFileSync(path.join(pkg, 'AGENTS.md'), '# Package notes\n');
  }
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

describe('claude-faf-mcp writes what faf export / faf sync write (faf-cli 8.15.0)', () => {
  const cases = [
    ['project.faf', 'dir', true], ['.faf', 'dir', true], ['project.faf', 'pkg', true],
    ['project.faf', 'dir', false], ['.faf', 'dir', false], ['project.faf', 'pkg', false],
  ] as const;
  for (const [name, at, agents] of cases) {
    test(`${name}, path = ${at === 'dir' ? 'the project' : 'a folder below it'}, ${agents ? 'AGENTS.md there' : 'fresh repo'}: faf_sync { all } = faf export + faf sync`, async () => {
      const mine = repo(name, agents);
      const theirs = repo(name, agents);
      const r = (await client.callTool({ name: 'faf_sync', arguments: { path: mine[at], all: true } })) as R;
      expect(r.isError).toBeFalsy();
      execFileSync(process.execPath, [CLI, 'export', '--agents', '--gemini', '--cursor', '--copilot'], { cwd: theirs[at], stdio: 'ignore' });
      execFileSync(process.execPath, [CLI, 'sync'], { cwd: theirs[at], stdio: 'ignore' });
      for (const f of FILES) {
        expect(read(path.join(mine[at], f))).toBe(read(path.join(theirs[at], f)));
      }
      const claude = read(path.join(mine[at], 'CLAUDE.md'));
      expect(stripTs(claude)).toBe(stripTs(read(path.join(theirs[at], 'CLAUDE.md'))));
      expect(claude).toContain('@AGENTS.md');
      const ref = at === 'pkg' ? '../project.faf' : name;
      for (const f of [...FILES, 'CLAUDE.md']) {
        expect(read(path.join(mine[at], f))).toContain(`claim=${ref}`);
      }
      expect(read(path.join(mine[at], 'GEMINI.md'))).toContain('2026.10');
    });
  }

  test('faf_sync with no format flag = faf sync (CLAUDE.md only)', async () => {
    const mine = repo('project.faf');
    const theirs = repo('project.faf');
    const r = (await client.callTool({ name: 'faf_sync', arguments: { path: mine.dir } })) as R;
    expect(r.isError).toBeFalsy();
    execFileSync(process.execPath, [CLI, 'sync'], { cwd: theirs.dir, stdio: 'ignore' });
    expect(stripTs(read(path.join(mine.dir, 'CLAUDE.md')))).toBe(stripTs(read(path.join(theirs.dir, 'CLAUDE.md'))));
    expect(fs.existsSync(path.join(mine.dir, 'GEMINI.md'))).toBe(false);
  });

  test('CLAUDE.md linked to AGENTS.md: faf_sync { agents } leaves what faf export --agents then faf sync leave', async () => {
    const mine = repo('project.faf', false);
    const theirs = repo('project.faf', false);
    for (const r of [mine, theirs]) {
      fs.writeFileSync(path.join(r.dir, 'AGENTS.md'), '# Shared notes\n');
      fs.symlinkSync('AGENTS.md', path.join(r.dir, 'CLAUDE.md'));
    }
    const r = (await client.callTool({ name: 'faf_sync', arguments: { path: mine.dir, agents: true } })) as R;
    expect(r.isError).toBeFalsy();
    execFileSync(process.execPath, [CLI, 'export', '--agents'], { cwd: theirs.dir, stdio: 'ignore' });
    execFileSync(process.execPath, [CLI, 'sync'], { cwd: theirs.dir, stdio: 'ignore' });
    expect(stripTs(read(path.join(mine.dir, 'AGENTS.md')))).toBe(stripTs(read(path.join(theirs.dir, 'AGENTS.md'))));
  });

  test('the AGENTS.md export says when CLAUDE.md does not import it yet, as faf export --agents does', async () => {
    const mine = repo('project.faf', false);
    const first = (await client.callTool({ name: 'faf_sync', arguments: { path: mine.dir } })) as R;
    expect(first.isError).toBeFalsy();
    const r = await agentsExportCommand(mine.dir, { force: true });
    expect(r.success).toBe(true);
    expect(r.message).toContain('Run faf_sync so CLAUDE.md imports AGENTS.md.');
  });

  test('session refresh: a CLAUDE.md that does not import the AGENTS.md beside it is refreshed, not "fresh"', async () => {
    const mine = repo('project.faf', false);
    const first = await sessionRefresh(mine.dir);
    expect(first.action).toBe('created');
    expect(read(path.join(mine.dir, 'CLAUDE.md'))).not.toContain('@AGENTS.md');
    fs.writeFileSync(path.join(mine.dir, 'AGENTS.md'), '# Team notes\n');
    const second = await sessionRefresh(mine.dir);
    expect(second.action).toBe('refreshed');
    expect(read(path.join(mine.dir, 'CLAUDE.md'))).toContain('@AGENTS.md');
    expect((await sessionRefresh(mine.dir)).action).toBe('fresh');
  });

  test('a linked facts file (project.faf → conf/base.faf) is named project.faf, as faf export / faf sync name it', async () => {
    const mine = repo('project.faf');
    const theirs = repo('project.faf');
    for (const r of [mine, theirs]) {
      fs.mkdirSync(path.join(r.dir, 'conf'));
      fs.renameSync(path.join(r.dir, 'project.faf'), path.join(r.dir, 'conf', 'base.faf'));
      fs.symlinkSync(path.join('conf', 'base.faf'), path.join(r.dir, 'project.faf'));
    }
    const r = (await client.callTool({ name: 'faf_sync', arguments: { path: mine.dir, all: true } })) as R;
    expect(r.isError).toBeFalsy();
    execFileSync(process.execPath, [CLI, 'export', '--agents', '--gemini', '--cursor', '--copilot'], { cwd: theirs.dir, stdio: 'ignore' });
    execFileSync(process.execPath, [CLI, 'sync'], { cwd: theirs.dir, stdio: 'ignore' });
    for (const f of FILES) {expect(read(path.join(mine.dir, f))).toBe(read(path.join(theirs.dir, f)));}
    expect(stripTs(read(path.join(mine.dir, 'CLAUDE.md')))).toBe(stripTs(read(path.join(theirs.dir, 'CLAUDE.md'))));
    for (const f of [...FILES, 'CLAUDE.md']) {expect(read(path.join(mine.dir, f))).not.toContain('base.faf');}
  });

  test('a refused CLAUDE.md is reported with the files written before it', async () => {
    const mine = repo('project.faf', false);
    const outside = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'cfm-out-')));
    roots.push(outside);
    fs.writeFileSync(path.join(outside, 'CLAUDE.md'), '# elsewhere\n');
    fs.symlinkSync(path.join(outside, 'CLAUDE.md'), path.join(mine.dir, 'CLAUDE.md'));
    const r = (await client.callTool({ name: 'faf_sync', arguments: { path: mine.dir, all: true } })) as R;
    expect(r.isError).toBe(true);
    const t = r.content.map((c) => c.text ?? '').join('\n');
    expect(t).toContain('Written before it: AGENTS.md, .cursorrules, GEMINI.md, .github/copilot-instructions.md');
    expect(read(path.join(outside, 'CLAUDE.md'))).toBe('# elsewhere\n');
  });

  test('faf_conductor from a folder below writes conductor/ beside the .faf (no faf command writes it)', async () => {
    const mine = repo('project.faf', false);
    const r = await conductorExportCommand(mine.pkg);
    expect(r.success).toBe(true);
    expect(fs.existsSync(path.join(mine.dir, 'conductor'))).toBe(true);
    expect(fs.existsSync(path.join(mine.pkg, 'conductor'))).toBe(false);
  });

  test('session refresh drops the @AGENTS.md import once AGENTS.md is gone, as faf sync would (it reads ./project.faf only, by design)', async () => {
    const mine = repo('project.faf');
    expect((await sessionRefresh(mine.dir)).action).toBe('created');
    expect(read(path.join(mine.dir, 'CLAUDE.md'))).toContain('@AGENTS.md');
    fs.rmSync(path.join(mine.dir, 'AGENTS.md'));
    expect((await sessionRefresh(mine.dir)).action).toBe('refreshed');
    expect(read(path.join(mine.dir, 'CLAUDE.md'))).not.toContain('@AGENTS.md');
    expect((await sessionRefresh(mine.dir)).action).toBe('fresh');
  });
});
