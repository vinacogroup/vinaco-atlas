import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { reposRouter } from './routes/repos.js';
import { graphRouter } from './routes/graph.js';
import { queryRouter } from './routes/query.js';
import { analyticsRouter } from './routes/analytics.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp(options: { serveStatic?: boolean; webDistPath?: string } = {}) {
  const app = express();
  
  app.use(cors());
  app.use(express.json());
  
  app.use('/api/repos', reposRouter);
  app.use('/api/graph', graphRouter);
  app.use('/api/query', queryRouter);
  app.use('/api/analytics', analyticsRouter);
  
  app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  if (options.serveStatic && options.webDistPath) {
    const staticPath = options.webDistPath;
    app.use(express.static(staticPath));
    app.get('/{*path}', (req, res) => {
      res.sendFile(path.join(staticPath, 'index.html'));
    });
  }

  return app;
}

const PORT = process.env.PORT || 3000;
const rootDir = path.resolve(__dirname, '../..');
const webDistPath = path.join(rootDir, 'web/dist');
const app = createApp({ 
  serveStatic: process.env.SERVE_STATIC === 'true',
  webDistPath: webDistPath
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
