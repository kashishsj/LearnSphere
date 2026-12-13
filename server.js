import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = express();
const port = Number(process.env.PORT) || 3000;
const root = path.dirname(fileURLToPath(import.meta.url));
const distPath = path.join(root, 'dist');

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.get('/health', (_request, response) => response.json({ status: 'ok' }));
app.get('/api/config', (_request, response) => {
  response.set('Cache-Control', 'no-store').json({
    supabaseUrl: process.env.SUPABASE_URL || '',
    supabaseAnonKey: process.env.SUPABASE_ANON_KEY || ''
  });
});
app.get('/robots.txt', (request, response) => {
  const baseUrl = (process.env.PUBLIC_SITE_URL || process.env.RENDER_EXTERNAL_URL || `${request.protocol}://${request.get('host')}`).replace(/\/$/, '');
  response.type('text/plain').send(`User-agent: *\nAllow: /\nSitemap: ${baseUrl}/sitemap.xml\n`);
});
app.get('/sitemap.xml', (request, response) => {
  const baseUrl = (process.env.PUBLIC_SITE_URL || process.env.RENDER_EXTERNAL_URL || `${request.protocol}://${request.get('host')}`).replace(/\/$/, '');
  const pages = [
    '/',
    '/web-development.html',
    '/ui-ux-design.html',
    '/data-analytics.html',
    '/html-basics.html',
    '/css-fundamentals.html',
    '/javascript-basics.html',
    '/build-website.html'
  ];
  const urls = pages.map((page) => `<url><loc>${baseUrl}${page}</loc></url>`).join('');
  response.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`);
});
app.use(express.static(distPath, { etag: true, maxAge: '1h' }));
app.get('*path', (_request, response) => response.sendFile(path.join(distPath, 'index.html')));

app.listen(port, '0.0.0.0', () => {
  console.log(`LearnSphere is listening on port ${port}`);
});
