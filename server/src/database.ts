import mongoose from 'mongoose';

/**
 * Builds every model's indexes and waits for them. Mongoose also builds them in the background,
 * but it ignores a failure there, and some rules (one active incident per alert, unique service
 * names) exist only as indexes. So the server waits for this before it accepts requests.
 */
export async function buildIndexes(): Promise<void> {
  for (const model of Object.values(mongoose.models)) {
    try {
      await model.createIndexes();
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(`Could not build the database indexes for ${model.modelName}: ${reason}`, {
        cause: error,
      });
    }
  }
}
