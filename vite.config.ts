import { defineConfig } from 'vite';
import { resolve } from 'node:path';

const app = resolve(import.meta.dirname, 'vendor/discobot');
export default defineConfig({ base: '/discobot-croon/', resolve: { alias: { '@discobot/engine': resolve(app, 'engine/src/index.ts'), '@app': resolve(app, 'ui/src') } }, build: { target: 'es2022', chunkSizeWarningLimit: 900 }, worker: { format: 'es' }, server: { port: 3800 } });
