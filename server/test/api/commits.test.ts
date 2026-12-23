import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchCommits } from '../../src/sources/github.js';
import { api, createService, useTestDatabase } from './helpers.js';

useTestDatabase();
afterEach(() => vi.unstubAllGlobals());

const commit = (sha: string, message: string, date = '2026-12-01T10:00:00Z') => ({
  sha,
  html_url: `https://github.com/acme/shop/commit/${sha}`,
  commit: { message, author: { name: 'Priya' }, committer: { date } },
});

/** Stands in for GitHub. Each repository answers with its commits, or with a failure. */
function fakeGitHub(repositories: Record<string, object[] | Response>) {
  const asked: string[] = [];
  vi.stubGlobal('fetch', async (url: string) => {
    const name = /repos\/(.+)\/commits/.exec(url)![1]!;
    asked.push(name);
    const answer = repositories[name] ?? Response.json({}, { status: 404 });
    return answer instanceof Response ? answer : Response.json(answer);
  });
  return asked;
}

const link = async (name: string, repository: string) => {
  const { id } = await createService(name);
  await api.patch(`/api/services/${id}`).send({ repository });
};
const importCommits = (body = {}) => api.post('/api/changes/import').send(body);

describe('POST /api/changes/import', () => {
  it('records each commit as a deploy, with its title, author and link', async () => {
    await link('shop', 'acme/shop');
    fakeGitHub({ 'acme/shop': [commit('a1b2c3d4e5f6', 'Lower the timeout\n\nIt was too high.')] });

    const response = await importCommits();

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ added: 1, problems: [] });
    expect((await api.get('/api/changes')).body).toEqual([
      {
        id: expect.any(String),
        service: { id: expect.any(String), name: 'shop' },
        type: 'deploy',
        summary: 'Lower the timeout',
        author: 'Priya',
        reference: 'a1b2c3d',
        url: 'https://github.com/acme/shop/commit/a1b2c3d4e5f6',
        occurredAt: '2026-12-01T10:00:00.000Z',
      },
    ]);
  });

  it('adds only commits it does not have yet', async () => {
    await link('shop', 'acme/shop');
    fakeGitHub({ 'acme/shop': [commit('aaaaaaa1', 'First')] });
    await importCommits();
    fakeGitHub({ 'acme/shop': [commit('bbbbbbb2', 'Second'), commit('aaaaaaa1', 'First')] });

    expect((await importCommits()).body.added).toBe(1);
    expect((await api.get('/api/changes')).body).toHaveLength(2);
  });

  it('keeps one copy of each commit when imports run at the same moment', async () => {
    await link('shop', 'acme/shop');
    const commits = Array.from({ length: 30 }, (_, i) => commit(`${i}`.padStart(8, 'a'), `#${i}`));
    // GitHub's answers are held back until all have been asked for, so the writes really collide.
    let waiting = 0;
    let release = () => {};
    const everyoneAsked = new Promise<void>((resolve) => (release = resolve));
    vi.stubGlobal('fetch', async () => {
      if (++waiting === 8) release();
      await everyoneAsked;
      return Response.json(commits);
    });

    const responses = await Promise.all(Array.from({ length: 8 }, () => importCommits()));

    expect(responses.map(({ status }) => status)).toEqual(Array(8).fill(200));
    expect((await api.get('/api/changes')).body).toHaveLength(30);
  });

  it('can import for one service only', async () => {
    await link('shop', 'acme/shop');
    await link('blog', 'acme/blog');
    const asked = fakeGitHub({ 'acme/shop': [commit('aaaaaaa1', 'First')], 'acme/blog': [] });

    await importCommits({ service: 'shop' });

    expect(asked).toEqual(['acme/shop']);
  });

  it('explains a repository it cannot see, and still imports the others', async () => {
    await link('blog', 'acme/missing');
    await link('shop', 'acme/shop');
    fakeGitHub({ 'acme/shop': [commit('aaaaaaa1', 'First')] });

    expect((await importCommits()).body).toEqual({
      added: 1,
      problems: ['GitHub has no public repository called acme/missing.'],
    });
  });

  it('stops asking once GitHub says it has had too many requests', async () => {
    await link('blog', 'acme/blog');
    await link('shop', 'acme/shop');
    const refused = () =>
      Response.json({}, { status: 403, headers: { 'x-ratelimit-remaining': '0' } });
    const asked = fakeGitHub({ 'acme/blog': refused(), 'acme/shop': refused() });

    const { body } = await importCommits();

    expect(asked).toHaveLength(1);
    expect(body.problems).toEqual([
      'GitHub is refusing more requests for now. It allows 60 an hour without a token.',
    ]);
  });

  it('reports a problem, not a crash, when GitHub cannot be reached', async () => {
    await link('shop', 'acme/shop');
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('fetch failed');
    });

    expect((await importCommits()).body.problems).toEqual(['GitHub could not be reached.']);
  });
});

describe('fetchCommits', () => {
  it('sends a token only when there is one', async () => {
    const sent: unknown[] = [];
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
      sent.push(new Headers(init.headers).get('authorization'));
      return Response.json([]);
    });

    await fetchCommits('acme/shop', undefined);
    await fetchCommits('acme/shop', 'secret');

    expect(sent).toEqual([null, 'Bearer secret']);
  });
});
