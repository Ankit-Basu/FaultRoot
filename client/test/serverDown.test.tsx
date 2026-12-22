import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { fakeApi } from './fakeApi';
import { openApp } from './openApp';

it('says the server is down, and loads the page when it is back', async () => {
  let isUp = false;
  fakeApi({
    'GET /changes': () => (isUp ? { body: [] } : { status: 502, body: 'Bad gateway' }),
    'GET /services': () => ({ body: [] }),
    'GET /incidents': () => ({ body: [] }),
  });
  await openApp('/changes');

  expect(await screen.findByRole('alert', {}, { timeout: 10_000 })).toHaveTextContent(
    'The server could not be reached.',
  );

  isUp = true;
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText(/No changes/)).toBeInTheDocument();
}, 20_000);
