import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

const catalog = JSON.parse(await readFile(new URL('./data/books.json', import.meta.url), 'utf8'));
const genres = new Set(catalog.map(book => book.genre));
const publicFiles = new Set([
  '/index.html', '/styles.css', '/app.js', '/api.js', '/domain.js', '/storage.js', '/view.js'
]);
const mime = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript'
};

function respond(response, status, type, body) {
  response.writeHead(status, {
    'Content-Type': type + '; charset=utf-8',
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff'
  });
  response.end(body);
}

function json(response, status, body) {
  respond(response, status, 'application/json', JSON.stringify(body));
}

function listBooks(response, searchParams) {
  const query = (searchParams.get('q') ?? '').trim().toLocaleLowerCase('ru');
  const genre = searchParams.get('genre') ?? '';
  const sort = searchParams.get('sort') ?? 'recommended';
  if (query.length > 80 || (genre && !genres.has(genre)) ||
      !['recommended', 'title', 'newest'].includes(sort)) {
    return json(response, 400, { message: 'Некорректные параметры каталога.' });
  }

  const books = catalog.filter(book =>
    (!genre || book.genre === genre) &&
    [book.title, book.author].some(value => value.toLocaleLowerCase('ru').includes(query))
  );
  if (sort === 'title') books.sort((first, second) => first.title.localeCompare(second.title, 'ru'));
  if (sort === 'newest') books.sort((first, second) => second.year - first.year);
  json(response, 200, { books, total: books.length });
}

const server = createServer(async (request, response) => {
  try {
    if (request.method !== 'GET') {
      response.setHeader('Allow', 'GET');
      return json(response, 405, { message: 'Допускаются только GET-запросы.' });
    }

    const { pathname, searchParams } = new URL(request.url, 'http://localhost');
    if (pathname === '/api/books') return listBooks(response, searchParams);
    if (pathname === '/favicon.ico') {
      response.writeHead(204).end();
      return;
    }
    const file = pathname === '/' ? '/index.html' : pathname;
    if (!publicFiles.has(file)) return json(response, 404, { message: 'Страница не найдена.' });
    const body = await readFile(new URL('./public' + file, import.meta.url));
    respond(response, 200, mime[extname(file)], body);
  } catch (error) {
    console.error(error);
    json(response, 500, { message: 'Внутренняя ошибка сервера.' });
  }
});

const port = process.env.PORT ?? 4173;
server.listen(Number(port), '127.0.0.1', () => {
  console.log(`Читальный зал → http://127.0.0.1:${server.address().port}`);
});
