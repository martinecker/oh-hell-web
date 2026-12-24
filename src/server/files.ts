import { readdirSync, readFileSync } from 'node:fs';
import type { RequestListener } from 'node:http';
import { extname, join } from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

const POLICY = [
  "default-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "worker-src 'self' blob:",
  "connect-src 'self' ws: wss: data: blob:",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ');

/**
 * Serves the built game. Everything is read once at the start, so a request
 * can only ever get one of these files and never reaches the disk.
 */
export function serveFiles(root: string): RequestListener {
  const files = new Map<string, { type: string; plain: Buffer; br?: Buffer; gzip?: Buffer }>();
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    const plain = readFileSync(path);
    const type = TYPES[extname(path)] ?? 'application/octet-stream';
    const packed = /text|json|svg/.test(type)
      ? { br: brotliCompressSync(plain, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }), gzip: gzipSync(plain) }
      : {};
    files.set('/' + path.slice(root.length).replaceAll('\\', '/').replace(/^\/+/, ''), { type, plain, ...packed });
  }
  if (!files.has('/index.html')) throw new Error(`No game in ${root}. Run "npm run build" first.`);

  return (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return void res.writeHead(405).end();
    const path = (req.url ?? '/').split('?')[0]!;
    if (path === '/healthz') return void res.writeHead(200, { 'content-type': 'text/plain' }).end('ok');
    const file = files.get(path === '/' ? '/index.html' : path);
    if (!file) return void res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
    const accepts = String(req.headers['accept-encoding'] ?? '');
    const how = file.br && /\bbr\b/.test(accepts) ? 'br' : file.gzip && /\bgzip\b/.test(accepts) ? 'gzip' : null;
    const body = how ? file[how]! : file.plain;
    res.writeHead(200, {
      'content-type': file.type,
      'content-length': body.length,
      ...(how && { 'content-encoding': how }),
      vary: 'accept-encoding',
      'cache-control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
      'content-security-policy': POLICY,
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer',
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  };
}
