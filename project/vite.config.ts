import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

function localApiProxyPlugin() {
  return {
    name: 'local-api-proxy',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '');
      Object.entries(env).forEach(([key, value]) => {
        if (!process.env[key]) {
          process.env[key] = value;
        }
      });

      const apiDir = path.resolve(__dirname, '../api');

      // Serve every Vercel function in ../api locally: /api/push/check -> api/push/check.js
      server.middlewares.use('/api', async (req, res, next) => {
        try {
          const route = (req.url || '/').split('?')[0].replace(/^\/+|\/+$/g, '');
          const file = path.join(apiDir, `${route}.js`);
          if (!route || route.startsWith('_') || route.includes('..') || !file.startsWith(apiDir)) return next();
          // Re-load handlers on each request so edits apply without a restart.
          for (const key of Object.keys(require.cache)) {
            if (key.includes(`${path.sep}api${path.sep}`)) delete require.cache[key];
          }
          let handler;
          try {
            handler = require(file);
          } catch {
            return next();
          }
          // Vercel handlers see the full URL (/api/lookup?city=...).
          req.url = req.originalUrl || req.url;
          // Polyfill Vercel-style res.status().json()
          const adaptedRes = {
            setHeader: (k, v) => res.setHeader(k, v),
            status: (code) => {
              res.statusCode = code;
              return {
                json: (payload) => {
                  res.setHeader('Content-Type', 'application/json');
                  res.end(JSON.stringify(payload));
                },
              };
            },
          };
          await handler(req, adaptedRes);
        } catch (err) {
          next(err);
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), localApiProxyPlugin()],
});
