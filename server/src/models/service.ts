import { model, Schema, type Types } from 'mongoose';

export interface ServiceRecord {
  _id: Types.ObjectId;
  name: string;
  owner: string;
  dependsOn: Types.ObjectId[];
}

const serviceSchema = new Schema<ServiceRecord>(
  {
    name: { type: String, required: true, unique: true },
    owner: { type: String, required: true },
    dependsOn: [{ type: Schema.Types.ObjectId, ref: 'Service' }],
  },
  { timestamps: true },
);

export const ServiceModel = model('Service', serviceSchema);
