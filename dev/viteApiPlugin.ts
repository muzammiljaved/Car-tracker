/**
 * Runs the serverless functions in api/ inside the Vite dev server, so
 * `npm run dev` serves /api/* the same way Vercel will. No Vercel CLI needed.
 *
 * It turns Node's request into a web-standard Request, calls the file's
 * exported handler (e.g. POST), and copies the Response back.
 * Only GEMINI_* variables from .env.local are passed in, and only to the server
 * side: they are never sent to the browser.
 */
import { existsSync } from 'node:fs';
import type { IncomingMessage } from 'node:http';
import path from 'node:path';
import { loadEnv, type Plugin } from 'vite';

const MAX_BODY_BYTES = 4 * 1024 * 1024;

function readBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('Body too large'));
        req.destroy();
      } else chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

export function apiDevServer(): Plugin {
  return {
    name: 'car-tracker-api-dev',
    configureServer(server) {
      const env = loadEnv(server.config.mode, server.config.root, 'GEMINI_');
      for (const [key, value] of Object.entries(env)) process.env[key] ??= value;

      server.middlewares.use('/api', async (req, res) => {
        const name = (req.url ?? '').split('?')[0].replace(/^\//, '');
        const file = path.join(server.config.root, 'api', `${name}.ts`);
        if (!/^[a-z-]+$/.test(name) || !existsSync(file)) {
          res.statusCode = 404;
          res.setHeader('Content-Type', 'application/json');
          return res.end(
            JSON.stringify({ error: { code: 'bad-request', message: 'No such API' } }),
          );
        }

        try {
          const mod = await server.ssrLoadModule(file);
          const handler = mod[req.method ?? 'GET'] as
            | ((r: Request) => Promise<Response>)
            | undefined;
          if (!handler) {
            res.statusCode = 405;
            return res.end();
          }
          const headers = new Headers();
          for (const [key, value] of Object.entries(req.headers)) {
            if (typeof value === 'string') headers.set(key, value);
            else if (Array.isArray(value)) headers.set(key, value.join(', '));
          }
          const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
          const request = new Request(`http://${req.headers.host}/api/${name}`, {
            method: req.method,
            headers,
            body: hasBody ? await readBody(req) : undefined,
          });
          const response = await handler(request);
          res.statusCode = response.status;
          response.headers.forEach((value, key) => res.setHeader(key, value));
          res.end(Buffer.from(await response.arrayBuffer()));
        } catch (error) {
          server.config.logger.error(`[api] ${name}: ${(error as Error).message}`);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: { code: 'server-error', message: 'Dev API crashed' } }));
        }
      });
    },
  };
}
