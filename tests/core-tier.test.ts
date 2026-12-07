/**
 * Core tier — the Glama-facing default tool surface.
 * Glama runs the server in a sandbox and scores `tools/list`, so the DEFAULT
 * surface must be exactly the Core tools (12 was gemini's proven count; 5.12.0
 * adds faf_bench → 13; faf_enhance later removed — silent AI rewrite of .faf → 12).
 * Extended is opt-in via FAF_TOOLS=all. This test guards the one non-negotiable:
 * Extended defaults OFF. See PLANET-FAF/strategy/claude-faf-mcp-core-tier-glama-a-2026-06-17.md.
 */
import { describe, test, expect, beforeEach } from 'bun:test';
import { FafToolHandler } from '../src/handlers/tools.js';

// 6.0.0 (Q3): faf_setup and faf_tri_sync join the Core → 14, so every tool the
// faf prompt, the README onboarding and the .mcpb manifest name is listed.
const CORE = [
  'faf_init', 'faf_auto', 'faf_go', 'faf_bench', 'faf_score', 'faf_doctor',
  'faf_sync', 'faf_context', 'faf_trust', 'faf_about', 'faf_etch', 'faf_recall',
  'faf_setup', 'faf_tri_sync',
  'faf_git', // the front door joins the Core (owner decision 2026-12-01)
];

// listTools() never touches the engine adapter — a stub is enough.
const handler = () => new FafToolHandler({} as any);

describe('Core tier — Glama-facing default surface', () => {
  beforeEach(() => {
    delete process.env.FAF_TOOLS;
    delete process.env.FAF_EXTENDED;
  });

  test('default tools/list advertises EXACTLY the Core tools', async () => {
    const { tools } = await handler().listTools();
    expect(tools.map((t: any) => t.name).sort()).toEqual([...CORE].sort());
  });

  test('the marketing `faf` tool is NOT on the default surface (the 1.5/5 that capped Glama)', async () => {
    const { tools } = await handler().listTools();
    expect(tools.map((t: any) => t.name)).not.toContain('faf');
  });

  test('every Core tool has a substantive description (≥40 chars, no marketing "!")', async () => {
    const { tools } = await handler().listTools();
    for (const t of tools as any[]) {
      expect((t.description ?? '').length).toBeGreaterThanOrEqual(40);
      expect((t.description ?? '').trim().endsWith('!')).toBe(false);
    }
  });

  test('FAF_TOOLS=all exposes the full set (more than Core, Core ⊂ all)', async () => {
    process.env.FAF_TOOLS = 'all';
    const { tools } = await handler().listTools();
    expect(tools.length).toBeGreaterThan(CORE.length);
    const names = tools.map((t: any) => t.name);
    for (const c of CORE) expect(names).toContain(c);
  });
});
