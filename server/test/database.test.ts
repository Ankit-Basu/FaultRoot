import { afterEach, describe, expect, it } from 'vitest';
import { buildIndexes } from '../src/database.js';
import { IncidentModel } from '../src/models/incident.js';
import { useTestDatabase } from './api/helpers.js';

useTestDatabase();

// Put the index back so each test starts from the same place, whatever order they run in.
afterEach(async () => {
  await IncidentModel.deleteMany({});
  await IncidentModel.createIndexes();
});

describe('buildIndexes', () => {
  it('builds an index that is missing', async () => {
    await IncidentModel.collection.dropIndex('fingerprint_1');
    expect(await IncidentModel.collection.indexExists('fingerprint_1')).toBe(false);

    await buildIndexes();

    expect(await IncidentModel.collection.indexExists('fingerprint_1')).toBe(true);
  });

  it('fails with a clear message when an index cannot be built', async () => {
    await IncidentModel.collection.dropIndex('fingerprint_1');
    // Written straight to the collection, so nothing stops the duplicate.
    await IncidentModel.collection.insertMany([
      { fingerprint: 'same', status: 'open' },
      { fingerprint: 'same', status: 'open' },
    ]);

    await expect(buildIndexes()).rejects.toThrow(
      /Could not build the database indexes for Incident: .*duplicate key/,
    );
  });
});
