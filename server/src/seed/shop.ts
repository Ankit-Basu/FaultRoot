import type { ChangeType } from '../domain/settings.js';
import type { Severity } from '../models/incident.js';

/** A fictional online shop. Every name, change and incident here is made up. */

interface DemoService {
  name: string;
  owner: string;
  dependsOn: string[];
}

/** Listed so that every service comes after the ones it depends on. */
export const services: DemoService[] = [
  { name: 'identity-db', owner: 'Platform', dependsOn: [] },
  { name: 'payments-db', owner: 'Payments', dependsOn: [] },
  { name: 'inventory-db', owner: 'Fulfilment', dependsOn: [] },
  { name: 'session-cache', owner: 'Platform', dependsOn: [] },
  { name: 'identity', owner: 'Platform', dependsOn: ['identity-db'] },
  { name: 'fraud-check', owner: 'Payments', dependsOn: ['identity'] },
  { name: 'payments', owner: 'Payments', dependsOn: ['payments-db', 'fraud-check'] },
  { name: 'inventory', owner: 'Fulfilment', dependsOn: ['inventory-db'] },
  { name: 'pricing', owner: 'Growth', dependsOn: ['session-cache'] },
  { name: 'checkout', owner: 'Storefront', dependsOn: ['payments', 'inventory', 'pricing'] },
  { name: 'web-store', owner: 'Storefront', dependsOn: ['checkout'] },
  { name: 'mobile-api', owner: 'Mobile', dependsOn: ['checkout'] },
];

interface DemoChange {
  service: string;
  type: ChangeType;
  summary: string;
  author: string;
  reference?: string;
}

interface PastIncident {
  service: string;
  title: string;
  message: string;
  severity: Severity;
  alertCount: number;
  daysAgo: number;
  acknowledgedAfter: number;
  resolvedAfter: number;
  resolvedBy: string;
  resolution: string;
  /** Changes in the hours before it. `cause` marks the one confirmed as the root cause. */
  changes: (DemoChange & { minutesBefore: number; cause?: true })[];
}

export const pastIncidents: PastIncident[] = [
  {
    service: 'payments',
    title: 'Card payments timing out',
    message: 'p95 latency above 5 s',
    severity: 'critical',
    alertCount: 11,
    daysAgo: 3,
    acknowledgedAfter: 2,
    resolvedAfter: 34,
    resolvedBy: 'Meera',
    resolution: 'Restored the previous connection pool size and restarted the service.',
    changes: [
      {
        service: 'payments',
        type: 'config',
        summary: 'Lower database pool from 40 to 10',
        author: 'Dev',
        minutesBefore: 12,
        cause: true,
      },
      {
        service: 'fraud-check',
        type: 'deploy',
        summary: 'Release 1.8.0',
        author: 'Sana',
        reference: 'v1.8.0',
        minutesBefore: 95,
      },
    ],
  },
  {
    service: 'web-store',
    title: 'Checkout button missing',
    message: 'Orders from signed-in customers dropped to zero',
    severity: 'critical',
    alertCount: 3,
    daysAgo: 6,
    acknowledgedAfter: 6,
    resolvedAfter: 21,
    resolvedBy: 'Kabir',
    resolution: 'Turned the flag off.',
    changes: [
      {
        service: 'web-store',
        type: 'feature_flag',
        summary: 'Turn on new cart for signed-in users',
        author: 'Kabir',
        minutesBefore: 5,
        cause: true,
      },
    ],
  },
  {
    service: 'inventory',
    title: 'Stock counts out of date',
    message: 'Sync job has not finished for 2 hours',
    severity: 'warning',
    alertCount: 4,
    daysAgo: 9,
    acknowledgedAfter: 18,
    resolvedAfter: 140,
    resolvedBy: 'Isha',
    resolution: 'Added the missing index and re-ran the sync.',
    changes: [
      {
        service: 'inventory',
        type: 'deploy',
        summary: 'Release 5.2.1',
        author: 'Isha',
        reference: 'v5.2.1',
        minutesBefore: 25,
      },
      {
        service: 'inventory-db',
        type: 'migration',
        summary: 'Rebuild stock table without index',
        author: 'Rohan',
        minutesBefore: 130,
        cause: true,
      },
    ],
  },
  {
    service: 'pricing',
    title: 'Discounts not applied',
    message: 'Coupon errors above 10%',
    severity: 'warning',
    alertCount: 6,
    daysAgo: 13,
    acknowledgedAfter: 9,
    resolvedAfter: 52,
    resolvedBy: 'Dev',
    resolution: 'Rolled back to 3.0.4.',
    changes: [
      {
        service: 'pricing',
        type: 'deploy',
        summary: 'Release 3.1.0',
        author: 'Tara',
        reference: 'v3.1.0',
        minutesBefore: 18,
        cause: true,
      },
    ],
  },
  {
    service: 'identity',
    title: 'Sign-in failures',
    message: '401 responses above 30%',
    severity: 'critical',
    alertCount: 15,
    daysAgo: 17,
    acknowledgedAfter: 1,
    resolvedAfter: 26,
    resolvedBy: 'Arjun',
    resolution: 'Restored the previous signing key.',
    changes: [
      {
        service: 'identity',
        type: 'config',
        summary: 'Rotate token signing key',
        author: 'Arjun',
        minutesBefore: 4,
        cause: true,
      },
    ],
  },
  {
    service: 'mobile-api',
    title: 'High memory use',
    message: 'Memory above 90% for 15 minutes',
    severity: 'warning',
    alertCount: 2,
    daysAgo: 22,
    acknowledgedAfter: 11,
    resolvedAfter: 47,
    resolvedBy: 'Sana',
    resolution: 'A traffic spike from a sale. Scaled out, then back in.',
    changes: [],
  },
];

/** What happened today, leading up to the two incidents that are still active. */
export const recentChanges: (DemoChange & { minutesAgo: number })[] = [
  {
    service: 'payments-db',
    type: 'migration',
    summary: 'Drop unused index on charges',
    author: 'Rohan',
    reference: 'migration 0142',
    minutesAgo: 23,
  },
  {
    service: 'payments',
    type: 'deploy',
    summary: 'Release 2.14.0',
    author: 'Meera',
    reference: 'v2.14.0',
    minutesAgo: 58,
  },
  {
    service: 'web-store',
    type: 'deploy',
    summary: 'Release 8.3.2',
    author: 'Kabir',
    reference: 'v8.3.2',
    minutesAgo: 75,
  },
  {
    service: 'checkout',
    type: 'feature_flag',
    summary: 'Turn on one-tap checkout for 10%',
    author: 'Tara',
    minutesAgo: 210,
  },
  {
    service: 'inventory',
    type: 'config',
    summary: 'Raise stock sync frequency to 5 min',
    author: 'Isha',
    minutesAgo: 480,
  },
];

export const activeAlerts = [
  {
    service: 'checkout',
    title: 'High error rate',
    message: '5xx responses above 4% for 5 minutes',
    severity: 'critical',
    minutesAgo: 14,
    repeats: 7,
    acknowledgedBy: null,
  },
  {
    service: 'pricing',
    title: 'Slow responses',
    message: 'p95 latency above 800 ms',
    severity: 'warning',
    minutesAgo: 41,
    repeats: 2,
    acknowledgedBy: 'Tara',
  },
] as const;
