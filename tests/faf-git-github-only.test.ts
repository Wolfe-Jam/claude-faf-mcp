/**
 * faf_git reads github.com only. faf-cli's normalizeGitUrl passes any http(s)
 * host; faf_git refuses everything but https://github.com/<owner>/<repo>
 * before git runs, so a URL planted in a README can't point it at this
 * machine, the local network or a cloud metadata address.
 */
import { describe, test, expect } from 'bun:test';
import { gitContextCommand, isGitHubRepoUrl } from '../src/faf-core/commands/git-context';

describe('faf_git — github.com only', () => {
  test('accepts github.com repositories', () => {
    expect(isGitHubRepoUrl('https://github.com/acme/demo.git')).toBe(true);
    expect(isGitHubRepoUrl('https://github.com/acme/demo')).toBe(true);
  });

  test.each([
    'http://127.0.0.1:9/a/b',
    'http://169.254.169.254/latest/meta',
    'https://evil.example/x/y',
    'https://user:pw@github.com/x/y',
    'https://github.com:8443/a/b',
    'http://github.com/a/b',
    'https://github.com/',
  ])('refuses %s before anything is fetched', async (url) => {
    const r = await gitContextCommand(url);
    expect(r.success).toBe(false);
    expect(r.message).toMatch(/github\.com only|Expected owner\/repo/);
    expect(r.message).not.toMatch(/Could not clone/);
  });
});
