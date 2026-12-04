// Local HTTPS front for end-to-end runs: terminates TLS with a throwaway
// certificate and forwards to the Next.js server, like Vercel's edge does.
// __Host- cookies need a secure origin, and WebKit does not treat plain-http
// localhost as one.  Usage: node scripts/e2e/tls-front.mjs <cert.pem> <key.pem> <listenPort> <targetPort>
import https from 'node:https';
import http from 'node:http';
import fs from 'node:fs';

const [cert, key, listen, target] = process.argv.slice(2);
https.createServer({ cert: fs.readFileSync(cert), key: fs.readFileSync(key) }, (req, res) => {
  const headers = { ...req.headers, 'x-forwarded-proto': 'https', 'x-forwarded-host': req.headers.host, 'x-forwarded-for': req.socket.remoteAddress };
  const up = http.request({ host: '127.0.0.1', port: Number(target), method: req.method, path: req.url, headers }, (r) => {
    res.writeHead(r.statusCode, r.headers);
    r.pipe(res);
  });
  up.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end(); });
  req.pipe(up);
}).listen(Number(listen), '127.0.0.1', () => console.log(`tls-front https://127.0.0.1:${listen} -> :${target}`));
