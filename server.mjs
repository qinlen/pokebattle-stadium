import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript' };

createServer(async (request, response) => {
  const route = new URL(request.url, 'http://localhost').pathname;
  const path = route === '/' ? '/index.html' : route;
  if (!/^\/(index\.html|sandbox\.html|(?:lab|sandbox)\.css|(?:lab|vfx|sandbox)\/[a-z-]+\.js|node_modules\/three\/build\/three\.(?:module|core)\.js|node_modules\/@dimforge\/rapier3d-compat\/rapier\.mjs)$/.test(path)) {
    response.writeHead(404).end();
    return;
  }
  const file = join(root, path);
  try {
    const info = await stat(file);
    response.writeHead(200, { 'Content-Type': `${types[extname(file)]}; charset=utf-8`, 'Content-Length': info.size });
    createReadStream(file).pipe(response);
  } catch {
    response.writeHead(404).end();
  }
}).listen(Number(process.env.PORT ?? 4173), '127.0.0.1', () => {
  console.log(`http://127.0.0.1:${process.env.PORT ?? 4173}`);
});
