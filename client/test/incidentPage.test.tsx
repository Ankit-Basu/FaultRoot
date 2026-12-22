import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { Incident } from '@/api/types';
import { fakeApi, investigation, invalid, openIncident } from './fakeApi';
import { openApp } from './openApp';

/** The incident page backed by one incident that changes the way the real API would change it. */
function openPage(start: Partial<Incident> = {}) {
  let incident = openIncident(start);
  const change = (update: Partial<Incident>) => ({ body: (incident = { ...incident, ...update }) });
  return fakeApi({
    'GET /incidents': () => ({ body: [incident] }),
    'GET /incidents/inc1': () => ({ body: incident }),
    // Slower than the incident itself, as in real use, so the page updates in two steps.
    'GET /incidents/inc1/investigation': async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
      return { body: investigation };
    },
    'GET /incidents/inc1/postmortem': () => ({ body: '# INC-1 post-mortem' }),
    'POST /incidents/inc1/acknowledge': (body) =>
      change({ status: 'acknowledged', acknowledgedBy: (body as { actor: string }).actor }),
    'POST /incidents/inc1/resolve': (body) => {
      const { resolution, resolvedBy } = body as { resolution: string; resolvedBy: string };
      if (!resolution) return invalid('resolution', 'This field is required.');
      return change({
        status: 'resolved',
        resolution,
        resolvedBy,
        resolvedAt: '2026-12-23T10:20:00.000Z',
      });
    },
  });
}

describe('incident page', () => {
  it('asks who is acknowledging once, then remembers the name for the next form', async () => {
    const user = userEvent.setup();
    openPage();
    await openApp('/incidents/inc1');

    await user.click(await screen.findByRole('button', { name: 'Acknowledge' }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText('Your name'), 'Meera');
    await user.click(within(dialog).getByRole('button', { name: 'Acknowledge' }));

    await screen.findByText(/Meera is on it/);
    await waitFor(() => expect(screen.getByLabelText('Your name')).toHaveValue('Meera'));
  });

  it('resolves with the chosen suspect and then shows the post-mortem', async () => {
    const user = userEvent.setup();
    const calls = openPage();
    await openApp('/incidents/inc1');

    await user.click(await screen.findByRole('button', { name: /Turn on one-tap checkout/ }));
    const card = screen.getByRole('button', { name: /Turn on one-tap checkout/ }).closest('li')!;
    await user.click(within(card).getByRole('button', { name: 'This was the cause' }));

    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText('Your name'), 'Meera');
    await user.click(within(dialog).getByRole('button', { name: 'Resolve incident' }));
    expect(await within(dialog).findByText('This field is required.')).toBeVisible();

    await user.type(within(dialog).getByLabelText('What fixed it'), 'Turned it off');
    await user.click(within(dialog).getByRole('button', { name: 'Resolve incident' }));

    expect(await screen.findByRole('heading', { name: 'INC-1 post-mortem' })).toBeInTheDocument();
    expect(calls.findLast(({ route }) => route.endsWith('/resolve'))?.body).toEqual({
      resolvedBy: 'Meera',
      resolution: 'Turned it off',
      rootCauseChangeId: 'chg2',
    });
    expect(screen.queryByRole('button', { name: 'Resolve' })).not.toBeInTheDocument();
  });

  it('explains how the suspected change reached the failing service', async () => {
    openPage();
    await openApp('/incidents/inc1');

    expect(
      await screen.findByText(/payments broke checkout, if this is the cause\./),
    ).toBeInTheDocument();
  });

  it('goes back to before the failure, when later changes had not been made yet', async () => {
    openPage();
    await openApp('/incidents/inc1');
    const handle = await screen.findByRole('slider', { name: 'Go back in time' });
    const map = within(screen.getByRole('region', { name: 'Investigation' }));
    expect(map.getByText('Failing, 1 recent change')).toBeInTheDocument();

    // An hour and a half before: one change was three hours before, the other nine minutes.
    fireEvent.change(handle, { target: { value: '0.75' } });
    expect(handle).toHaveAttribute('aria-valuetext', '1 h 30 min before');
    expect(map.getByText('Working, 1 recent change')).toBeInTheDocument();
    expect(map.getByText('No changes yet')).toBeInTheDocument();

    fireEvent.change(handle, { target: { value: '0' } });
    expect(map.getAllByText('Working')).toHaveLength(2);
    expect(map.getAllByText('No changes yet')).toHaveLength(1);

    fireEvent.change(handle, { target: { value: '1' } });
    expect(handle).toHaveAttribute('aria-valuetext', 'It broke');
    expect(map.getByText('Failing, 1 recent change')).toBeInTheDocument();
    expect(map.queryByText('No changes yet')).not.toBeInTheDocument();
  });
});
