import { defineConfig } from 'vite';
import { cpSync, mkdirSync, createReadStream, existsSync } from 'node:fs';
import { join, basename } from 'node:path';

// O WASM do MediaPipe é servido localmente, direto do pacote npm.
const WASM = 'node_modules/@mediapipe/tasks-vision/wasm';
const mediapipeWasm = {
  name: 'mediapipe-wasm',
  configureServer(server) {
    server.middlewares.use('/wasm', (req, res, next) => {
      const file = join(WASM, basename(req.url.split('?')[0]));
      if (!existsSync(file)) return next();
      res.setHeader('Content-Type', file.endsWith('.wasm') ? 'application/wasm' : 'text/javascript');
      createReadStream(file).pipe(res);
    });
  },
  writeBundle(opts) {
    mkdirSync(join(opts.dir, 'wasm'), { recursive: true });
    cpSync(WASM, join(opts.dir, 'wasm'), { recursive: true });
  },
};
export default defineConfig({ base: './', plugins: [mediapipeWasm], build: { chunkSizeWarningLimit: 1200 } });
