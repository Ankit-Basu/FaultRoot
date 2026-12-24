import { screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { fakeApi } from './fakeApi';
import { openApp } from './openApp';

it('names the author on the page', async () => {
  fakeApi({ 'GET /services': () => ({ body: [] }) });
  await openApp('/services');

  const footer = within(await screen.findByRole('contentinfo'));
  expect(footer.getByRole('link', { name: 'Ankit Basu' })).toHaveAttribute(
    'href',
    'https://github.com/Ankit-Basu',
  );
});
