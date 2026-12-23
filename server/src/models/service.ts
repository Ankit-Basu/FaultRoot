import { model, Schema, type Types } from 'mongoose';

/** What happened when the service's address was last visited. */
export interface ServiceCheck {
  /** The address that was visited, because the service may have moved since. */
  address: string;
  at: Date;
  ok: boolean;
  message: string;
}

export interface ServiceRecord {
  _id: Types.ObjectId;
  name: string;
  owner: string;
  dependsOn: Types.ObjectId[];
  /** On GitHub, as "owner/name". Its commits are recorded as changes. */
  repository: string | null;
  /** Visited every minute, to notice when the service stops answering. */
  address: string | null;
  lastCheck: ServiceCheck | null;
}

const checkSchema = new Schema<ServiceCheck>(
  {
    address: { type: String, required: true },
    at: { type: Date, required: true },
    ok: { type: Boolean, required: true },
    message: { type: String, required: true },
  },
  { _id: false },
);

const serviceSchema = new Schema<ServiceRecord>(
  {
    name: { type: String, required: true, unique: true },
    owner: { type: String, required: true },
    dependsOn: [{ type: Schema.Types.ObjectId, ref: 'Service' }],
    repository: { type: String, default: null },
    address: { type: String, default: null },
    lastCheck: { type: checkSchema, default: null },
  },
  { timestamps: true },
);

export const ServiceModel = model('Service', serviceSchema);
