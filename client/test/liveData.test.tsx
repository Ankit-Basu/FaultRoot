import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Change, Service } from '@/api/types';
import { fakeApi, investigation, openIncident } from './fakeApi';
import { openApp } from './openApp';

afterEach(() => vi.unstubAllEnvs());

const plain: Service = {
  id: 'db',
  name: 'shop-db',
  owner: 'Shop',
  dependsOn: [],
  repository: null,
  address: null,
  lastCheck: null,
};
const answering: Service = {
  ...plain,
  id: 'shop',
  name: 'shop',
  repository: 'acme/shop',
  address: 'https://shop.example/',
  lastCheck: { ok: true, at: '2026-12-23T10:00:00.000Z', message: 'Answered in 240 ms' },
};
const failing: Service = {
  ...answering,
  id: 'blog',
  name: 'blog',
  address: 'https://blog.example/',
  lastCheck: { ok: false, at: '2026-12-23T10:00:00.000Z', message: 'Answered with error 500' },
};
const commit: Change = {
  id: 'chg1',
  service: { id: 'shop', name: 'shop' },
  type: 'deploy',
  summary: 'Lower the timeout',
  author: 'Priya',
  reference: 'a1b2c3d',
  url: 'https://github.com/acme/shop/commit/a1b2c3d4',
  occurredAt: '2026-12-23T09:51:00.000Z',
};

describe('live checks', () => {
  const metrics = {
    days: 30,
    active: 0,
    resolved: 0,
    meanMinutesToAcknowledge: null,
    meanMinutesToResolve: null,
    rootCauses: { confirmed: 0, rankedFirst: 0, byType: [] },
  };
  const openOverview = (services: Service[]) => {
    fakeApi({
      'GET /incidents': () => ({ body: [] }),
      'GET /metrics': () => ({ body: metrics }),
      'GET /services': () => ({ body: services }),
    });
    return openApp('/');
  };

  it('show how each service with an address answered', async () => {
    await openOverview([plain, answering, failing]);

    const panel = within(await screen.findByRole('region', { name: 'Live checks' }));
    const rows = panel.getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent(/shop.*Answered in 240 ms/);
    expect(rows[1]).toHaveTextContent(/blog.*Answered with error 500/);
    expect(within(rows[0]!).getByRole('link')).toHaveAttribute('href', 'https://shop.example/');
  });

  it('take no space when no service has an address', async () => {
    await openOverview([plain]);

    expect(await screen.findByText('Last 30 days')).toBeInTheDocument();
    expect(screen.queryByText('Live checks')).not.toBeInTheDocument();
  });
});

describe('commits on the changes page', () => {
  const openChanges = (services: Service[], imported = { added: 0, problems: [] as string[] }) => {
    const calls = fakeApi({
      'GET /changes': () => ({ body: [commit] }),
      'GET /incidents': () => ({ body: [] }),
      'GET /services': () => ({ body: services }),
      'POST /changes/import': () => ({ body: imported }),
    });
    return openApp('/changes').then(() => calls);
  };

  it('link to GitHub', async () => {
    await openChanges([answering]);
    expect(await screen.findByRole('link', { name: 'a1b2c3d' })).toHaveAttribute(
      'href',
      commit.url,
    );
  });

  it('can be fetched at once, and says what came of it', async () => {
    await openChanges([answering], { added: 2, problems: ['GitHub could not be reached.'] });

    await userEvent.click(await screen.findByRole('button', { name: 'Get latest commits' }));

    expect(await screen.findByText('2 new commits added')).toBeInTheDocument();
    expect(await screen.findByText('GitHub could not be reached.')).toBeInTheDocument();
  });

  it('cannot be fetched when no service is linked', async () => {
    await openChanges([plain]);
    expect(await screen.findByText('Lower the timeout')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Get latest commits' })).not.toBeInTheDocument();
  });

  it('cannot be fetched by visitors of the public demo', async () => {
    vi.stubEnv('DEMO_MODE', 'true');
    await openChanges([answering]);
    expect(await screen.findByText('Lower the timeout')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Get latest commits' })).not.toBeInTheDocument();
  });
});

describe('linking a service', () => {
  const editShopDb = async () => {
    const calls = fakeApi({
      'GET /services': () => ({ body: [plain] }),
      'GET /incidents': () => ({ body: [] }),
      'PATCH /services/db': (body) => ({ body: { ...plain, ...(body as object) } }),
      'POST /changes/import': () => ({ body: { added: 30, problems: [] } }),
    });
    await openApp('/services');
    await userEvent.click(await screen.findByRole('button', { name: 'Edit shop-db' }));
    const save = () => userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    const sent = () => calls.filter(({ route }) => !route.startsWith('GET'));
    return { save, sent };
  };

  it('saves the repository and address, then fetches its commits', async () => {
    const { save, sent } = await editShopDb();

    await userEvent.type(screen.getByLabelText('GitHub repository'), 'acme/shop');
    await userEvent.type(screen.getByLabelText('Address to check'), 'https://shop.example');
    await save();

    expect(await screen.findByText('30 new commits added')).toBeInTheDocument();
    expect(sent()).toEqual([
      {
        route: 'PATCH /services/db',
        body: {
          name: 'shop-db',
          owner: 'Shop',
          dependsOn: [],
          repository: 'acme/shop',
          address: 'https://shop.example',
        },
      },
      { route: 'POST /changes/import', body: { service: 'shop-db' } },
    ]);
  });

  it('asks GitHub for nothing when the repository did not change', async () => {
    const { save, sent } = await editShopDb();
    await save();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sent().map(({ route }) => route)).toEqual(['PATCH /services/db']);
  });

  it('is not offered on the public demo', async () => {
    vi.stubEnv('DEMO_MODE', 'true');
    const { save, sent } = await editShopDb();
    expect(screen.queryByLabelText('GitHub repository')).not.toBeInTheDocument();
    await save();
    await waitFor(() => expect(sent()).toHaveLength(1));
    expect(sent()[0]!.body).toEqual({ name: 'shop-db', owner: 'Shop', dependsOn: [] });
  });
});

describe('an incident after a day with many commits', () => {
  const openBusyIncident = async () => {
    const [suspect] = investigation.suspects;
    const suspects = Array.from({ length: 8 }, (_, i) => ({
      ...suspect!,
      minutesBefore: 9 + i * 60,
      change: { ...suspect!.change, id: `chg${i}`, summary: `Commit ${i + 1}` },
    }));
    fakeApi({
      'GET /incidents': () => ({ body: [openIncident()] }),
      'GET /incidents/inc1': () => ({ body: openIncident() }),
      'GET /incidents/inc1/investigation': () => ({ body: { ...investigation, suspects } }),
    });
    await openApp('/incidents/inc1');
    const list = within(
      (await screen.findByRole('heading', { name: 'Likely causes' })).parentElement!,
    );
    return { commits: () => list.getAllByRole('listitem').length };
  };

  it('starts with the likeliest five, and can show the rest', async () => {
    const { commits } = await openBusyIncident();
    expect(commits()).toBe(5);

    await userEvent.click(screen.getByRole('button', { name: 'Show 3 more' }));
    expect(commits()).toBe(8);
    expect(screen.queryByRole('button', { name: /^Show \d/ })).not.toBeInTheDocument();
  });

  it('shows the rest when one of them is chosen on the timeline', async () => {
    const { commits } = await openBusyIncident();
    expect(commits()).toBe(5);

    // The marks are shortcuts for the mouse, hidden from screen readers.
    const marks = document.querySelectorAll('button[aria-hidden="true"]');
    expect(marks).toHaveLength(8);
    fireEvent.click(marks[6]!);
    expect(commits()).toBe(8);
  });
});
