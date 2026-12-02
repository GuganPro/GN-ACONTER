import { defineConfig, loadEnv, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

function gasDevProxyPlugin(gasUrlFromEnv?: string): Plugin {
  return {
    name: 'gas-dev-proxy',
    configureServer(server) {
      server.middlewares.use('/.netlify/functions/gas-proxy', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ success: false, message: 'Method not allowed' }));
          return;
        }
        const gasUrl = gasUrlFromEnv || process.env.GAS_WEBAPP_URL;
        if (!gasUrl) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, message: 'GAS_WEBAPP_URL is not set.' }));
          return;
        }
        try {
          const chunks: Buffer[] = [];
          for await (const chunk of req) chunks.push(chunk as Buffer);
          const body = Buffer.concat(chunks).toString('utf8');
          const upstream = await fetch(gasUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body,
            redirect: 'follow',
          });
          const text = await upstream.text();
          res.statusCode = upstream.ok ? 200 : upstream.status;
          res.setHeader('Content-Type', 'application/json');
          res.end(text);
        } catch (err) {
          res.statusCode = 502;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, message: (err as Error).message }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), viteSingleFile(), gasDevProxyPlugin(env.GAS_WEBAPP_URL)],
    build: {
      outDir: 'dist',
      assetsInlineLimit: 100000000,
      chunkSizeWarningLimit: 5000,
    },
  };
});
