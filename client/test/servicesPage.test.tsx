import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { fakeApi } from './fakeApi';
import { openApp } from './openApp';

const services = [
  { id: 'web', name: 'web-store', owner: 'Storefront', dependsOn: ['checkout'] },
  { id: 'checkout', name: 'checkout', owner: 'Storefront', dependsOn: ['payments'] },
  { id: 'payments', name: 'payments', owner: 'Payments', dependsOn: ['db'] },
  { id: 'db', name: 'payments-db', owner: 'Payments', dependsOn: [] },
];

const openMap = async () => {
  fakeApi({ 'GET /services': () => ({ body: services }) });
  await openApp('/services');
  return within(await screen.findByRole('region', { name: 'Service map' }));
};

describe('service map', () => {
  it('shows what a failure would reach and where its cause could be', async () => {
    const user = userEvent.setup();
    const map = await openMap();

    await user.click(map.getByRole('button', { name: /^payments / }));

    expect(map.getByRole('heading', { name: 'If payments fails' })).toBeInTheDocument();
    expect(map.getByText('2 other services are affected')).toBeInTheDocument();
    expect(map.getByText(/^checkout and web-store\./)).toBeInTheDocument();
    expect(map.getByText('payments itself, or payments-db.')).toBeInTheDocument();
  });

  it('says so when nothing relies on a service', async () => {
    const user = userEvent.setup();
    const map = await openMap();

    await user.click(map.getByRole('button', { name: /^web-store/ }));

    expect(map.getByText('Nothing else is affected')).toBeInTheDocument();
  });

  it('opens the form for the chosen service', async () => {
    const user = userEvent.setup();
    const map = await openMap();

    await user.click(map.getByRole('button', { name: /^payments-db/ }));
    await user.click(map.getByRole('button', { name: 'Edit' }));

    expect(within(screen.getByRole('dialog')).getByLabelText('Name')).toHaveValue('payments-db');
  });
});
