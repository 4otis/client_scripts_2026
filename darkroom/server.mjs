import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

const presets = JSON.parse(await readFile(new URL('./data/presets.json', import.meta.url), 'utf8'));
const files = new Set([
  '/index.html', '/style.css', '/app.js', '/presets.js', '/draft.js', '/strip.js',
  '/photos.js', '/samples.webp'
]);
const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.webp': 'image/webp'
};

function send(response, status, type, body) {
  response.writeHead(status, {
    'Content-Type': type,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-cache'
  });
  response.end(body);
}

function json(response, status, data) {
  send(response, status, 'application/json; charset=utf-8', JSON.stringify(data));
}

const server = createServer(async (request, response) => {
  try {
    if (request.method !== 'GET') {
      response.setHeader('Allow', 'GET');
      return json(response, 405, { message: 'Допускается только GET.' });
    }
    const { pathname, searchParams } = new URL(request.url, 'http://localhost');
    if (pathname === '/api/presets') {
      const query = (searchParams.get('q') ?? '').trim().toLocaleLowerCase('ru');
      if (query.length > 60) return json(response, 400, { message: 'Сократите запрос до 60 символов.' });
      return json(response, 200, {
        presets: presets.filter(preset => `${preset.name} ${preset.tag}`.toLocaleLowerCase('ru').includes(query))
      });
    }
    if (pathname === '/favicon.ico') return response.writeHead(204).end();
    const path = pathname === '/' ? '/index.html' : pathname;
    if (!files.has(path)) return json(response, 404, { message: 'Ресурс не найден.' });
    const body = await readFile(new URL('./public' + path, import.meta.url));
    send(response, 200, mime[extname(path)], body);
  } catch (error) {
    console.error(error);
    json(response, 500, { message: 'Ошибка сервера.' });
  }
});

server.listen(Number(process.env.PORT ?? 4183), '127.0.0.1', () => {
  console.log(`Проявочная → http://127.0.0.1:${server.address().port}`);
});
