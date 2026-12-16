import { isBook } from './domain.js';

const cache = new Map();
const CACHE_SIZE = 24;
const CACHE_TTL = 5 * 60 * 1000;

export function catalogKey({ query, genre, sort }) {
  return new URLSearchParams({ q: query.toLocaleLowerCase('ru'), genre, sort }).toString();
}

export function readCache(key) {
  const entry = cache.get(key);
  if (!entry) return undefined;
  cache.delete(key);
  if (Date.now() >= entry.expires) return undefined;
  cache.set(key, entry);
  return entry.books;
}

export async function fetchBooks(key, signal) {
  const response = await fetch(`./api/books?${key}`, { signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const payload = await response.json();
  if (!Array.isArray(payload?.books) || !payload.books.every(isBook) ||
      payload.total !== payload.books.length) throw new TypeError('Invalid catalog response');
  cache.set(key, { books: payload.books, expires: Date.now() + CACHE_TTL });
  if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value);
  return payload.books;
}
