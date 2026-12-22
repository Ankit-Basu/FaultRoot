import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { fakeApi, investigation, openIncident } from './fakeApi';
import { openApp } from './openApp';

describe('changes page', () => {
  it('links a change to the incident it was confirmed to have caused, and only that one', async () => {
    const [cause, other] = investigation.suspects.map(({ change }) => change);
    const resolved = openIncident({
      status: 'resolved',
      resolvedAt: '2026-12-23T10:20:00.000Z',
      rootCause: {
        changeId: cause!.id,
        summary: cause!.summary,
        type: cause!.type,
        author: cause!.author,
        serviceName: 'payments',
        minutesBefore: 9,
        path: ['checkout', 'payments'],
        rank: 1,
      },
    });
    fakeApi({
      'GET /changes': () => ({ body: [cause, other] }),
      'GET /incidents': () => ({ body: [resolved] }),
      'GET /services': () => ({ body: [] }),
    });
    await openApp('/changes');

    const link = await screen.findByRole('link', { name: 'High error rate on checkout' });
    expect(link).toHaveAttribute('href', '/incidents/inc1');
    expect(link.closest('li')).toHaveTextContent('Drop unused index');

    const otherRow = screen.getByText('Turn on one-tap checkout').closest('li')!;
    expect(within(otherRow).queryByRole('link')).not.toBeInTheDocument();
  });

  it('marks the change that a link points to', async () => {
    const [chosen, other] = investigation.suspects.map(({ change }) => change);
    fakeApi({
      'GET /changes': () => ({ body: [chosen, other] }),
      'GET /incidents': () => ({ body: [] }),
      'GET /services': () => ({ body: [] }),
    });
    await openApp(`/changes#${chosen!.id}`);

    const row = (await screen.findByText(chosen!.summary)).closest('li');
    expect(row).toHaveAttribute('aria-current', 'true');
    expect(screen.getByText(other!.summary).closest('li')).not.toHaveAttribute('aria-current');
  });
});
