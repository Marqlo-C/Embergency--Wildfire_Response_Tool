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

      const lookupHandler = require(path.resolve(__dirname, '../api/lookup.js'));

      server.middlewares.use('/api/lookup', async (req, res, next) => {
        try {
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
          await lookupHandler(req, adaptedRes);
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
