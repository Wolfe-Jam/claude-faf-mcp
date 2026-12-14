/**
 * faf_init follows faf-cli's `faf init` folder rules (#199): a new project.faf
 * goes only in a project's root folder (faf-cli projectRootProblem, 8.16),
 * checked before any folder is created. A new folder outside a git repo is a
 * root (the Desktop new-project flow); a subfolder of a repo without its own
 * manifest is not; home and / never are.
 *
 * HOME is the hermetic temp home the test runner sets (scripts/hermetic-test.mjs),
 * so nothing here touches the real home folder.
 */
import { describe, test, expect, beforeAll, afterAll } from 'bun:test';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { execFileSync } from 'child_process';
import { FafToolHandler } from '../src/handlers/tools';
import { FafEngineAdapter } from '../src/handlers/engine-adapter';

const home = fs.realpathSync(os.homedir());
const textOf = (r: any): string => (r?.content ?? []).map((c: any) => c.text ?? '').join('\n');

describe('#199 — faf_init: project.faf only in a project root, as faf init', () => {
  let handler: FafToolHandler;
  let work: string;

  beforeAll(() => {
    // tests/setup/hermetic.ts has already refused to run without a temp HOME.
    work = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'faf-init-root-')));
    const adapter = new FafEngineAdapter();
    adapter.setWorkingDirectory(work);
    handler = new FafToolHandler(adapter);
  });

  afterAll(() => {
    fs.rmSync(work, { recursive: true, force: true });
    fs.rmSync(path.join(home, 'Projects'), { recursive: true, force: true });
  });

  test('the home folder is refused and nothing is written', async () => {
    const r: any = await handler.callTool('faf_init', { path: home });
    expect(r.isError).toBe(true);
    expect(fs.existsSync(path.join(home, 'project.faf'))).toBe(false);
  });

  test('/ is refused', async () => {
    const r: any = await handler.callTool('faf_init', { path: '/' });
    expect(r.isError).toBe(true);
  });

  test('a new, empty ~/Projects/new-app is created (the Desktop new-project flow)', async () => {
    const target = path.join(home, 'Projects', 'new-app');
    const r: any = await handler.callTool('faf_init', { path: target });
    expect(r.isError).toBeFalsy();
    expect(fs.existsSync(path.join(target, 'project.faf'))).toBe(true);
  });

  for (const [lang, file, body] of [
    ['Python', 'pyproject.toml', '[project]\nname = "acme-py"\nversion = "0.1.0"\n'],
    ['Rust', 'Cargo.toml', '[package]\nname = "acme-rs"\nversion = "0.1.0"\nedition = "2021"\n'],
    ['Go', 'go.mod', 'module example.com/acme\n\ngo 1.22\n'],
  ] as const) {
    test(`a ${lang} project root (${file}) in a git repo is allowed`, async () => {
      const repo = path.join(work, `repo-${lang.toLowerCase()}`);
      fs.mkdirSync(repo, { recursive: true });
      execFileSync('git', ['init', '-q', repo]);
      fs.writeFileSync(path.join(repo, file), body);
      const r: any = await handler.callTool('faf_init', { path: repo });
      expect(r.isError).toBeFalsy();
      expect(fs.existsSync(path.join(repo, 'project.faf'))).toBe(true);
    });
  }

  test('a subfolder of a git repo without its own manifest is refused; nothing is created', async () => {
    const repo = path.join(work, 'repo-sub');
    fs.mkdirSync(repo, { recursive: true });
    execFileSync('git', ['init', '-q', repo]);
    fs.writeFileSync(path.join(repo, 'package.json'), '{"name":"acme-web","version":"1.0.0"}');
    const sub = path.join(repo, 'src', 'components');
    const r: any = await handler.callTool('faf_init', { path: sub });
    expect(r.isError).toBe(true);
    expect(textOf(r)).toContain('Nothing was changed');
    expect(fs.existsSync(path.join(repo, 'src'))).toBe(false);
  });

  test('a refused faf_init leaves the session project where it was', async () => {
    const adapter = new FafEngineAdapter();
    adapter.setWorkingDirectory(work);
    const h = new FafToolHandler(adapter);
    const repo = path.join(work, 'repo-session');
    fs.mkdirSync(path.join(repo, 'src', 'lib'), { recursive: true });
    execFileSync('git', ['init', '-q', repo]);
    fs.writeFileSync(path.join(repo, 'package.json'), '{"name":"acme-session","version":"1.0.0"}');
    const r: any = await h.callTool('faf_init', { path: path.join(repo, 'src', 'lib') });
    expect(r.isError).toBe(true);
    expect(fs.realpathSync(adapter.getWorkingDirectory())).toBe(work);
  });

  test('a package inside a git repo with its own manifest is allowed', async () => {
    const repo = path.join(work, 'repo-mono');
    fs.mkdirSync(path.join(repo, 'packages', 'api'), { recursive: true });
    execFileSync('git', ['init', '-q', repo]);
    fs.writeFileSync(path.join(repo, 'packages', 'api', 'package.json'), '{"name":"acme-api","version":"1.0.0"}');
    const r: any = await handler.callTool('faf_init', { path: path.join(repo, 'packages', 'api') });
    expect(r.isError).toBeFalsy();
  });
});
