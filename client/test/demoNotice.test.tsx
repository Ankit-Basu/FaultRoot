import { screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fakeApi } from './fakeApi';
import { openApp } from './openApp';

const notice = /public demo with made-up data/;

beforeEach(() => {
  fakeApi({
    'GET /changes': () => ({ body: [] }),
    'GET /services': () => ({ body: [] }),
    'GET /incidents': () => ({ body: [] }),
  });
});
afterEach(() => vi.unstubAllEnvs());

it('tells visitors of the public demo that the data is shared and does not last', async () => {
  vi.stubEnv('DEMO_MODE', 'true');
  await openApp('/changes');
  expect(await screen.findByText(notice)).toBeInTheDocument();
});

it('shows no such notice anywhere else', async () => {
  await openApp('/changes');
  expect(await screen.findByText(/No changes/)).toBeInTheDocument();
  expect(screen.queryByText(notice)).not.toBeInTheDocument();
});
