import { catalogKey, fetchBooks, readCache } from './api.js';
import { filterShelf, isStatus, MAX_NOTE, MAX_QUERY } from './domain.js';
import { loadShelf, saveShelf, STORAGE_KEY } from './storage.js';
import { createCover, renderCards } from './view.js';

const byId = id => document.getElementById(id);
const filters = byId('filters');
const query = byId('query');
const genre = byId('genre');
const sort = byId('sort');
const statusFilter = byId('status-filter');
const grid = byId('books');
const dialog = byId('details');
const addButton = byId('add-book');
const readingForm = byId('reading-form');
const readingStatus = byId('reading-status');
const readingNote = byId('reading-note');

const initialShelf = loadShelf();
let entries = initialShelf.entries;
let shelfWarning = initialShelf.warning;
let page = '';
let books = [];
let selectedBook = null;
let opener = null;
let searchTimer;
let request;
let state = 'idle';

const pageFilters = {
  catalog: { query: '', genre: '', sort: 'recommended' },
  shelf: { query: '', status: '', sort: 'recommended' }
};

function setError(input, messageId, message = '') {
  input.toggleAttribute('aria-invalid', Boolean(message));
  if (message) input.setAttribute('aria-invalid', 'true');
  const element = byId(messageId);
  element.textContent = message;
  element.hidden = !message;
}

function updateCount() {
  byId('shelf-count').textContent = entries.length;
}

function showResults(nextState, nextBooks = []) {
  state = nextState;
  books = nextBooks;
  renderCards(grid, books, entries);
  const isEmptyShelf = page === 'shelf' && !entries.length;
  const messages = {
    loading: 'Загружаем каталог…',
    invalid: 'Сократите поисковый запрос, чтобы продолжить.',
    error: 'Не удалось загрузить каталог. Проверьте соединение и повторите запрос.',
    empty: isEmptyShelf ? (shelfWarning || 'На полке пока нет книг. Добавьте первую книгу из каталога.') :
      'Книги не найдены. Измените запрос или сбросьте фильтры.'
  };
  const message = messages[state] ?? '';
  byId('state').hidden = !message;
  byId('state-message').textContent = message;
  byId('retry').hidden = state !== 'error';
  byId('empty-browse').hidden = state !== 'empty' || !isEmptyShelf;
  byId('results').textContent = state === 'ready' ? `Найдено: ${books.length}` : message;
  byId('results').classList.toggle('sr-only', Boolean(message));
}

function cancelRequest() {
  request?.controller.abort();
  request = undefined;
}

function updateReset() {
  byId('reset').hidden = !query.value && !genre.value && !statusFilter.value && sort.value === 'recommended';
}

async function refresh(force = false) {
  clearTimeout(searchTimer);
  updateReset();
  const phrase = query.value.trim();
  if (phrase.length > MAX_QUERY) {
    cancelRequest();
    setError(query, 'search-error', 'Введите не более 80 символов.');
    showResults('invalid');
    return;
  }
  setError(query, 'search-error');
  const activeFilters = { query: phrase, genre: genre.value, status: statusFilter.value, sort: sort.value };
  pageFilters[page] = activeFilters;
  if (page === 'shelf') {
    cancelRequest();
    const matches = filterShelf(entries, activeFilters);
    showResults(matches.length ? 'ready' : 'empty', matches);
    return;
  }

  const key = catalogKey(activeFilters);
  if (request?.key === key && !force) return;
  cancelRequest();
  const cached = force ? undefined : readCache(key);
  if (cached) {
    showResults(cached.length ? 'ready' : 'empty', cached);
    return;
  }
  const controller = new AbortController();
  const current = { controller, key };
  request = current;
  showResults('loading');
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const matches = await fetchBooks(key, controller.signal);
    if (request === current) showResults(matches.length ? 'ready' : 'empty', matches);
  } catch {
    if (request === current) showResults('error');
  } finally {
    clearTimeout(timeout);
    if (request === current) request = undefined;
  }
}

function route() {
  const next = location.hash === '#shelf' ? 'shelf' : 'catalog';
  if (next === page) return;
  if (dialog.open) dialog.close();
  page = next;
  const onShelf = page === 'shelf';
  byId('page-title').textContent = onShelf ? 'Моя полка' : 'Следующая книга';
  byId('page-intro').textContent = onShelf ?
    'Храните планы на чтение, отмечайте прочитанное и возвращайтесь к своим заметкам.' :
    'Откройте для себя новую историю и сохраните её на личной полке.';
  byId('section-title').textContent = onShelf ? 'Сохранённые книги' : 'Каталог';
  byId('browse-link').hidden = !onShelf;
  byId('genre-field').hidden = onShelf;
  byId('status-field').hidden = !onShelf;
  byId(onShelf ? 'catalog-link' : 'shelf-link').removeAttribute('aria-current');
  byId(onShelf ? 'shelf-link' : 'catalog-link').setAttribute('aria-current', 'page');
  document.title = `Читальный зал — ${onShelf ? 'моя полка' : 'каталог книг'}`;
  const values = pageFilters[page];
  query.value = values.query;
  genre.value = values.genre ?? '';
  statusFilter.value = values.status ?? '';
  sort.value = values.sort;
  refresh();
}

function showReadingForm() {
  const entry = entries.find(item => item.book.id === selectedBook.id);
  addButton.hidden = Boolean(entry);
  readingForm.hidden = !entry;
  readingStatus.value = entry?.status ?? 'planned';
  readingNote.value = entry?.note ?? '';
  setError(readingNote, 'note-error');
}

function openBook(book, button) {
  selectedBook = book;
  opener = button;
  byId('detail-title').textContent = book.title;
  byId('detail-author').textContent = book.author;
  byId('detail-meta').textContent = `${book.genre} · ${book.year}`;
  byId('detail-description').textContent = book.description;
  byId('detail-cover').replaceChildren(createCover(book));
  byId('detail-message').textContent = '';
  showReadingForm();
  dialog.showModal();
  byId('close').focus();
}

function commit(nextEntries, message) {
  const notice = byId('detail-message');
  if (!saveShelf(nextEntries)) {
    notice.textContent = 'Не удалось сохранить данные. Проверьте доступ к хранилищу браузера.';
    return false;
  }
  entries = nextEntries;
  shelfWarning = '';
  updateCount();
  if (page === 'shelf') refresh();
  if (page === 'catalog' && state === 'ready') renderCards(grid, books, entries);
  showReadingForm();
  notice.textContent = message;
  return true;
}

query.addEventListener('input', () => {
  clearTimeout(searchTimer);
  updateReset();
  searchTimer = setTimeout(refresh, 300);
});
filters.addEventListener('submit', event => {
  event.preventDefault();
  refresh();
});
for (const select of [genre, sort, statusFilter]) select.addEventListener('change', () => refresh());
byId('reset').addEventListener('click', () => {
  filters.reset();
  refresh();
  query.focus();
});
byId('retry').addEventListener('click', () => refresh(true));
grid.addEventListener('click', event => {
  const button = event.target.closest('button[data-id]');
  const book = books.find(item => item.id === button?.dataset.id);
  if (book) openBook(book, button);
});
byId('close').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => {
  const replacement = [...grid.querySelectorAll('button[data-id]')]
    .find(button => button.dataset.id === selectedBook?.id);
  (opener?.isConnected ? opener : replacement ?? query).focus();
  selectedBook = null;
  opener = null;
});

addButton.addEventListener('click', () => {
  if (entries.some(item => item.book.id === selectedBook.id)) return;
  if (commit([{ book: selectedBook, status: 'planned', note: '' }, ...entries], 'Книга добавлена на полку.')) {
    readingStatus.focus();
  }
});
readingForm.addEventListener('submit', event => {
  event.preventDefault();
  byId('detail-message').textContent = '';
  const note = readingNote.value.trim();
  const status = readingStatus.value;
  if (note.length > MAX_NOTE) {
    setError(readingNote, 'note-error', 'Заметка должна содержать не более 250 символов.');
    readingNote.focus();
    return;
  }
  if (!isStatus(status)) {
    byId('detail-message').textContent = 'Выберите статус чтения из списка.';
    readingStatus.focus();
    return;
  }
  const next = entries.map(item => item.book.id === selectedBook.id ? { ...item, note, status } : item);
  commit(next, 'Изменения сохранены.');
});
byId('remove-book').addEventListener('click', () => {
  if (commit(entries.filter(item => item.book.id !== selectedBook.id), 'Книга убрана с полки.')) {
    addButton.focus();
  }
});

window.addEventListener('hashchange', route);
window.addEventListener('storage', event => {
  if (event.key !== STORAGE_KEY && event.key !== null) return;
  ({ entries, warning: shelfWarning } = loadShelf());
  updateCount();
  if (dialog.open) dialog.close();
  if (page === 'shelf') refresh();
  if (page === 'catalog' && state === 'ready') renderCards(grid, books, entries);
  byId('announcement').textContent = shelfWarning || 'Полка обновлена в другой вкладке.';
});

updateCount();
route();
if (shelfWarning) byId('announcement').textContent = shelfWarning;
