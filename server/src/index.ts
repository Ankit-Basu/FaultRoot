import mongoose from 'mongoose';
import { createApp } from './app.js';
import { config } from './config.js';
import { buildIndexes } from './database.js';

try {
  await mongoose.connect(config.MONGODB_URI, { serverSelectionTimeoutMS: 5_000 });
} catch (error) {
  console.error('Could not connect to MongoDB. Is it running, and is MONGODB_URI correct?');
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}

// Some rules exist only as indexes, so requests wait until every index is in place.
try {
  await buildIndexes();
} catch (error) {
  console.error('Could not build the database indexes, so the API was not started.');
  console.error(error instanceof Error ? error.message : error);
  await mongoose.disconnect();
  process.exit(1);
}

const app = createApp({ clientOrigin: config.CLIENT_ORIGIN });
const server = app.listen(config.PORT, (error) => {
  if (error) {
    console.error(`Could not start on port ${config.PORT}: ${error.message}`);
    process.exit(1);
  }
  console.log(`FaultRoot API listening on http://localhost:${config.PORT}`);
});

/** Lets requests in progress finish before the process exits. */
function shutDown() {
  server.close(() => {
    void mongoose.disconnect().finally(() => process.exit(0));
  });
}
process.once('SIGINT', shutDown);
process.once('SIGTERM', shutDown);
