import { statusLabels } from './domain.js';

function node(tag, className, value) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (value !== undefined) element.textContent = value;
  return element;
}

const covers = new Set(['oxblood', 'ochre', 'pine', 'ink', 'plum', 'teal', 'olive', 'rust']);

export function createCover(book) {
  const theme = covers.has(book.cover) ? book.cover : 'pine';
  const cover = node('div', `cover cover-${theme}`);
  cover.setAttribute('aria-hidden', 'true');
  cover.append(node('strong', '', book.title), node('small', '', book.author));
  return cover;
}

export function renderCards(container, books, entries) {
  const saved = new Map(entries.map(entry => [entry.book.id, entry]));
  const fragment = document.createDocumentFragment();
  for (const book of books) {
    const article = node('article', 'book-card');
    const art = node('div', 'card-art');
    const cover = createCover(book);
    art.classList.add(...cover.classList);
    art.classList.remove('cover');
    art.append(cover);
    const body = node('div', 'card-body');
    const heading = node('h3');
    const button = node('button', '', book.title);
    button.type = 'button';
    button.dataset.id = book.id;
    heading.append(button);
    body.append(node('p', 'card-genre', `${book.genre} · ${book.year}`), heading, node('p', 'author', book.author));
    const entry = saved.get(book.id);
    if (entry) body.append(node('span', 'card-status', statusLabels[entry.status]));
    article.append(art, body);
    fragment.append(article);
  }
  container.replaceChildren(fragment);
}
