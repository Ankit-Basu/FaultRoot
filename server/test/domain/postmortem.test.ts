import { describe, expect, it } from 'vitest';
import { renderPostmortem, type PostmortemInput } from '../../src/domain/postmortem.js';

const input: PostmortemInput = {
  reference: 'INC-4F2A9C',
  title: 'High error rate',
  serviceName: 'checkout',
  severity: 'critical',
  alertCount: 4,
  startedAt: new Date('2026-12-01T12:00:00Z'),
  acknowledgedAt: new Date('2026-12-01T12:03:00Z'),
  resolvedAt: new Date('2026-12-01T13:15:00Z'),
  resolution: 'Rolled back v2.4.1.',
  rootCause: {
    summary: 'Release v2.4.1',
    serviceName: 'payments',
    type: 'deploy',
    author: 'priya',
    minutesBefore: 6,
    path: ['checkout', 'payments'],
  },
  affected: ['web'],
  unknown: ['inventory-db'],
  timeline: [
    { at: new Date('2026-12-01T12:00:00Z'), actor: 'alert', message: 'Incident opened' },
    { at: new Date('2026-12-01T13:15:00Z'), actor: 'ankit', message: 'Resolved' },
  ],
};

describe('renderPostmortem', () => {
  it('states how long acknowledgement and resolution took', () => {
    const markdown = renderPostmortem(input);

    expect(markdown).toContain('- Time to acknowledge: 3 min');
    expect(markdown).toContain('- Time to resolve: 1 h 15 min');
  });

  it('describes the confirmed root cause and how it reached the service', () => {
    const markdown = renderPostmortem(input);

    expect(markdown).toContain('Release v2.4.1');
    expect(markdown).toContain('6 min before the incident');
    expect(markdown).toContain('payments broke checkout.');
  });

  it('says so when no root cause was confirmed', () => {
    expect(renderPostmortem({ ...input, rootCause: null })).toContain(
      'No recorded change was confirmed as the root cause.',
    );
  });

  it('says so when the incident was never acknowledged', () => {
    expect(renderPostmortem({ ...input, acknowledgedAt: null })).toContain(
      '- Time to acknowledge: Not acknowledged',
    );
  });

  it('lists the services whose change history was unknown', () => {
    expect(renderPostmortem(input)).toContain('inventory-db');
  });

  it('lists the timeline in order', () => {
    const markdown = renderPostmortem(input);

    expect(markdown.indexOf('Incident opened')).toBeLessThan(markdown.indexOf('Resolved (ankit)'));
  });

  it('says so when the change was on the failing service itself', () => {
    const rootCause = { ...input.rootCause!, serviceName: 'checkout', path: ['checkout'] };

    expect(renderPostmortem({ ...input, rootCause })).toContain(
      'The change was on the failing service itself.',
    );
  });
});
