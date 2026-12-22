import { model, Schema, type Types } from 'mongoose';
import { changeTypes, type ChangeType } from '../domain/settings.js';

export const severities = ['warning', 'critical'] as const;
export type Severity = (typeof severities)[number];

export const incidentStatuses = ['open', 'acknowledged', 'resolved'] as const;
export type IncidentStatus = (typeof incidentStatuses)[number];

export type TimelineKind = 'opened' | 'acknowledged' | 'note' | 'resolved';

export interface TimelineEntry {
  at: Date;
  kind: TimelineKind;
  actor: string;
  message: string;
}

/** Copied from the change when it is confirmed, so later edits cannot rewrite the record. */
export interface RootCause {
  changeId: Types.ObjectId;
  summary: string;
  type: ChangeType;
  author: string;
  serviceName: string;
  minutesBefore: number;
  path: string[];
  /** Where the ranking had placed it, or null if it was not on the list. */
  rank: number | null;
}

export interface IncidentRecord {
  _id: Types.ObjectId;
  service: Types.ObjectId;
  title: string;
  message: string;
  severity: Severity;
  status: IncidentStatus;
  fingerprint: string;
  alertCount: number;
  startedAt: Date;
  lastAlertAt: Date;
  acknowledgedAt: Date | null;
  acknowledgedBy: string | null;
  resolvedAt: Date | null;
  resolvedBy: string | null;
  resolution: string | null;
  rootCause: RootCause | null;
  affectedAtResolution: string[];
  unknownAtResolution: string[];
  timeline: TimelineEntry[];
}

const timelineSchema = new Schema<TimelineEntry>(
  {
    at: { type: Date, required: true },
    kind: { type: String, required: true },
    actor: { type: String, required: true },
    message: { type: String, required: true },
  },
  { _id: false },
);

const rootCauseSchema = new Schema<RootCause>(
  {
    changeId: { type: Schema.Types.ObjectId, ref: 'Change', required: true },
    summary: { type: String, required: true },
    type: { type: String, enum: changeTypes, required: true },
    author: { type: String, required: true },
    serviceName: { type: String, required: true },
    minutesBefore: { type: Number, required: true },
    path: { type: [String], required: true },
    rank: { type: Number, default: null },
  },
  { _id: false },
);

const incidentSchema = new Schema<IncidentRecord>(
  {
    service: { type: Schema.Types.ObjectId, ref: 'Service', required: true },
    title: { type: String, required: true },
    message: { type: String, default: '' },
    severity: { type: String, enum: severities, required: true },
    status: { type: String, enum: incidentStatuses, required: true },
    fingerprint: { type: String, required: true },
    alertCount: { type: Number, required: true },
    startedAt: { type: Date, required: true },
    lastAlertAt: { type: Date, required: true },
    acknowledgedAt: { type: Date, default: null },
    acknowledgedBy: { type: String, default: null },
    resolvedAt: { type: Date, default: null },
    resolvedBy: { type: String, default: null },
    resolution: { type: String, default: null },
    rootCause: { type: rootCauseSchema, default: null },
    affectedAtResolution: { type: [String], default: [] },
    unknownAtResolution: { type: [String], default: [] },
    timeline: { type: [timelineSchema], default: [] },
  },
  { timestamps: true },
);

// The database itself guarantees one active incident per alert, even when alerts arrive together.
incidentSchema.index(
  { fingerprint: 1 },
  { unique: true, partialFilterExpression: { status: { $in: ['open', 'acknowledged'] } } },
);
incidentSchema.index({ status: 1, startedAt: -1 });

export const IncidentModel = model('Incident', incidentSchema);
