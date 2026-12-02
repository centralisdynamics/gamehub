import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

async function start() {
  const root = dirname(fileURLToPath(import.meta.url));
  process.chdir(root);
  const { build } = await import('vite');
  console.log('Building Game Hub frontend...');
  await build({ root });
  const { app } = await import('./features/bommer-online/server.mjs');
  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => console.log('Game Hub listening on ' + port));
}

start().catch(error => {
  console.error('Game Hub startup failed:', error);
  process.exit(1);
});
