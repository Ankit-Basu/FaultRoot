import { Router } from 'express';
import mongoose from 'mongoose';
import { listChanges, recordChange } from '../operations/changes.js';
import { importCommits } from '../operations/commits.js';
import {
  acknowledgeIncident,
  addNote,
  getIncident,
  ingestAlert,
  investigateIncident,
  listIncidents,
  resolveIncident,
  writePostmortem,
} from '../operations/incidents.js';
import { getMetrics } from '../operations/metrics.js';
import {
  createService,
  deleteService,
  listServices,
  updateService,
} from '../operations/services.js';
import {
  acknowledgeBody,
  alertBody,
  changesQuery,
  createServiceBody,
  idParams,
  importBody,
  incidentsQuery,
  metricsQuery,
  noteBody,
  recordChangeBody,
  resolveBody,
  updateServiceBody,
} from '../schemas/index.js';

/**
 * Each route checks its input, calls one operation and sends the result. Express 5 passes a
 * rejected promise to the error handler, so no route needs its own try/catch.
 */
export const routes = Router();

routes.get('/health', (_req, res) => {
  const connected = mongoose.connection.readyState === mongoose.ConnectionStates.connected;
  res.status(connected ? 200 : 503).json({ database: connected ? 'connected' : 'disconnected' });
});

routes.get('/services', async (_req, res) => {
  res.json(await listServices());
});
routes.post('/services', async (req, res) => {
  res.status(201).json(await createService(createServiceBody.parse(req.body)));
});
routes.patch('/services/:id', async (req, res) => {
  const { id } = idParams.parse(req.params);
  res.json(await updateService(id, updateServiceBody.parse(req.body)));
});
routes.delete('/services/:id', async (req, res) => {
  await deleteService(idParams.parse(req.params).id);
  res.status(204).end();
});

routes.get('/changes', async (req, res) => {
  res.json(await listChanges(changesQuery.parse(req.query)));
});
routes.post('/changes', async (req, res) => {
  res.status(201).json(await recordChange(recordChangeBody.parse(req.body)));
});

routes.post('/changes/import', async (req, res) => {
  res.json(await importCommits(importBody.parse(req.body).service));
});

routes.post('/alerts', async (req, res) => {
  const result = await ingestAlert(alertBody.parse(req.body));
  res.status(result.deduplicated ? 200 : 201).json(result);
});

routes.get('/incidents', async (req, res) => {
  res.json(await listIncidents(incidentsQuery.parse(req.query)));
});
routes.get('/incidents/:id', async (req, res) => {
  res.json(await getIncident(idParams.parse(req.params).id));
});
routes.get('/incidents/:id/investigation', async (req, res) => {
  res.json(await investigateIncident(idParams.parse(req.params).id));
});
routes.post('/incidents/:id/acknowledge', async (req, res) => {
  const { id } = idParams.parse(req.params);
  res.json(await acknowledgeIncident(id, acknowledgeBody.parse(req.body).actor));
});
routes.post('/incidents/:id/notes', async (req, res) => {
  const { id } = idParams.parse(req.params);
  res.status(201).json(await addNote(id, noteBody.parse(req.body)));
});
routes.post('/incidents/:id/resolve', async (req, res) => {
  const { id } = idParams.parse(req.params);
  res.json(await resolveIncident(id, resolveBody.parse(req.body)));
});
routes.get('/incidents/:id/postmortem', async (req, res) => {
  res.type('text/markdown').send(await writePostmortem(idParams.parse(req.params).id));
});

routes.get('/metrics', async (req, res) => {
  res.json(await getMetrics(metricsQuery.parse(req.query).days));
});
