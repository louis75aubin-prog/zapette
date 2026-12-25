// Serveur pour essayer Zapette sur cet ordinateur : node essais/serveur.mjs  puis http://localhost:8123/
// /essais/parc.html?n=4 ouvre l'écran et 4 faux téléphones qui se secouent tout seuls.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = fileURLToPath(new URL('..', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

createServer(async (q, r) => {
  const url = new URL(q.url, 'http://localhost');
  let chemin = normalize(decodeURIComponent(url.pathname));
  if (chemin.endsWith('/')) chemin += 'index.html';
  const fichier = join(racine, /^\/(essais|web)\//.test(chemin) ? '' : 'web', chemin);
  try {
    let corps = await readFile(fichier);
    // Avec ?simule, la vraie page de la manette reçoit de faux capteurs avant son propre code.
    if (chemin === '/manette/index.html' && url.searchParams.has('simule')) {
      corps = corps.toString().replace('<script type="module"', '<script src="/essais/faux-capteurs.js"></script>\n<script type="module"');
    }
    r.writeHead(200, { 'content-type': types[extname(fichier)] || 'application/octet-stream', 'cache-control': 'no-store' });
    r.end(corps);
  } catch (e) {
    r.writeHead(404).end('introuvable');
  }
}).listen(Number(process.env.PORT) || 8123, '127.0.0.1');
