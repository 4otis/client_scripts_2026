import { isBook, isStatus, MAX_NOTE } from './domain.js';

export const STORAGE_KEY = 'reading-room:shelf:v1';

export function loadShelf() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return { entries: [], warning: '' };
    const entries = JSON.parse(raw);
    if (!Array.isArray(entries)) throw new TypeError('Expected an array');
    const seen = new Set();
    const valid = entries.filter(entry => {
      if (!entry || !isBook(entry.book) || !isStatus(entry.status) ||
          typeof entry.note !== 'string' || entry.note.length > MAX_NOTE ||
          seen.has(entry.book.id)) return false;
      seen.add(entry.book.id);
      return true;
    });
    return {
      entries: valid,
      warning: valid.length < entries.length ? 'Часть записей на полке не удалось восстановить.' : ''
    };
  } catch {
    return { entries: [], warning: 'Не удалось прочитать данные личной полки.' };
  }
}

export function saveShelf(entries) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    return true;
  } catch {
    return false;
  }
}
