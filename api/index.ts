import express from 'express';
import { createApiRouter } from '../server/routes.ts';

const app = express();
app.set('trust proxy', 1);
app.use(express.json());

const apiRouter = createApiRouter();
app.use('/api', apiRouter);
app.use('/', apiRouter);

app.use((_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

export default app;
