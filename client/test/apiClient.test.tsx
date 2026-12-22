import { describe, expect, it, vi } from 'vitest';
import { ApiError, getJson } from '@/api/client';

const answer = (status: number, body: string) =>
  vi.stubGlobal('fetch', async () => new Response(body, { status }));
const failure = () => getJson('/anything').catch((error: unknown) => error as ApiError);

describe('API client', () => {
  it('keeps the first problem of a field, because that is the one to fix first', async () => {
    const details = [
      { field: 'service', message: 'This field is required.' },
      { field: 'service', message: 'Use lowercase letters.' },
    ];
    answer(400, JSON.stringify({ error: { message: 'Check the form.', details } }));

    expect(await failure()).toMatchObject({
      message: 'Check the form.',
      fields: { service: 'This field is required.' },
    });
  });

  it('stays readable when something other than the API answers', async () => {
    answer(502, '<html>Bad gateway</html>');

    expect(await failure()).toMatchObject({
      status: 502,
      message: 'The server could not be reached. Check that it is running.',
    });
  });
});
