export const MAX_QUERY = 80;
export const MAX_NOTE = 250;
export const statusLabels = Object.freeze({
  planned: 'В планах',
  reading: 'Читаю',
  finished: 'Прочитано'
});

export function isStatus(value) {
  return Object.prototype.hasOwnProperty.call(statusLabels, value);
}

export function isBook(book) {
  return book && ['id', 'title', 'author', 'genre', 'cover', 'description'].every(
    field => typeof book[field] === 'string' && book[field].trim()
  ) && Number.isInteger(book.year);
}

export function filterShelf(entries, { query, status, sort }) {
  const phrase = query.toLocaleLowerCase('ru');
  const result = entries.filter(entry => {
    const { title, author } = entry.book;
    return (!status || entry.status === status) &&
      [title, author].some(value => value.toLocaleLowerCase('ru').includes(phrase));
  });
  if (sort === 'title') result.sort((first, second) => first.book.title.localeCompare(second.book.title, 'ru'));
  if (sort === 'newest') result.sort((first, second) => second.book.year - first.book.year);
  return result.map(entry => entry.book);
}
