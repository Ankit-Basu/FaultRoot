import { model, Schema, type Types } from 'mongoose';
import { changeTypes, type ChangeType } from '../domain/settings.js';

export interface ChangeRecord {
  _id: Types.ObjectId;
  service: Types.ObjectId;
  type: ChangeType;
  summary: string;
  author: string;
  reference: string | null;
  /** The commit's page on GitHub. Absent for changes that were not imported. */
  url?: string;
  occurredAt: Date;
}

const changeSchema = new Schema<ChangeRecord>(
  {
    service: { type: Schema.Types.ObjectId, ref: 'Service', required: true },
    type: { type: String, enum: changeTypes, required: true },
    summary: { type: String, required: true },
    author: { type: String, required: true },
    reference: { type: String, default: null },
    url: { type: String },
    occurredAt: { type: Date, required: true },
  },
  { timestamps: true },
);

// Investigations look up one service's changes in a time range; the change log sorts by time.
changeSchema.index({ service: 1, occurredAt: -1 });
changeSchema.index({ occurredAt: -1 });

// Commits are imported again and again, and the database itself keeps each one only once.
changeSchema.index(
  { service: 1, url: 1 },
  { unique: true, partialFilterExpression: { url: { $type: 'string' } } },
);

export const ChangeModel = model('Change', changeSchema);
