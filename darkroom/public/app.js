import { readDraft, writeDraft } from './draft.js';
import { openPhoto, preparePhoto, releasePhoto, samplePhotos } from './photos.js';
import { isPreset, searchPresets } from './presets.js';
import { drawStrip, papers } from './strip.js';

const byId = id => document.getElementById(id);
const canvas = byId('strip');
const list = byId('frames');
const picker = byId('photos');
const dropZone = byId('drop-zone');
const caption = byId('caption');
const paperInputs = [...document.querySelectorAll('input[name="paper"]')];
const presetSearch = byId('preset-search');
const presetList = byId('presets');
const limit = 3;
const captionLimit = 42;
const model = { photos: [], paper: 'cream', caption: 'Город после дождя', preset: null };
let busy = true;
let dragged = -1;
let saveQueue = Promise.resolve();
let revision = 0;
let request;
let searchTimer;
let visiblePresets = [];

function message(id, text) {
  const element = byId(id);
  element.textContent = text;
  element.hidden = !text;
}

function showSaveState(text, error = false) {
  const element = byId('save-state');
  element.textContent = text;
  element.toggleAttribute('data-error', error);
}

function storeDraft() {
  const version = ++revision;
  const draft = {
    photos: model.photos.map(({ name, blob, sample }) => ({ name, blob, sample })),
    paper: model.paper, caption: model.caption, preset: model.preset
  };
  showSaveState('Сохраняем черновик…');
  saveQueue = saveQueue.then(async () => {
    try {
      await writeDraft(draft);
      if (version === revision) showSaveState('Черновик сохранён');
    } catch {
      if (version === revision) showSaveState('Черновик не сохранился', true);
    }
  });
}

function demoLoaded() {
  return model.photos.length > 0 && model.photos.every(photo => photo.sample);
}

function swapPhotos(photos) {
  model.photos.forEach(releasePhoto);
  model.photos = photos;
}

function setBusy(next) {
  busy = next;
  byId('pick').disabled = busy || (model.photos.length === limit && !demoLoaded());
  byId('samples').disabled = busy;
  byId('download').disabled = busy || model.photos.length !== limit || caption.value.trim().length > captionLimit;
}

function renderStrip() {
  drawStrip(canvas, {
    photos: model.photos, paper: model.paper, caption: model.caption,
    filter: model.preset?.filter ?? 'none'
  });
  byId('frame-count').textContent = `${model.photos.length} / ${limit}`;
  setBusy(busy);
  byId('print-message').textContent = caption.value.trim().length > captionLimit ?
    'Сократите подпись перед печатью.' : model.photos.length === limit ?
    'Фотополоска готова к печати.' : 'Добавьте три фото для печати.';
}

function frameButton(symbol, title, action, disabled = false) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = symbol;
  button.title = title;
  button.setAttribute('aria-label', title);
  button.dataset.action = action;
  button.disabled = disabled;
  return button;
}

function renderPhotos() {
  const nodes = model.photos.map((photo, index) => {
    const row = document.createElement('li');
    row.draggable = true;
    row.dataset.index = index;
    const order = document.createElement('span');
    order.textContent = String(index + 1).padStart(2, '0');
    const preview = new Image();
    preview.src = photo.url;
    preview.alt = '';
    preview.draggable = false;
    const label = document.createElement('span');
    label.className = 'filename';
    label.textContent = photo.name;
    label.title = photo.name;
    row.append(order, preview, label,
      frameButton('↑', `Переместить кадр ${index + 1} вверх`, 'up', index === 0),
      frameButton('↓', `Переместить кадр ${index + 1} вниз`, 'down', index === model.photos.length - 1),
      frameButton('×', `Удалить кадр ${index + 1}`, 'remove'));
    return row;
  });
  list.replaceChildren(...nodes);
  renderStrip();
}

function movePhoto(from, to) {
  if (busy || from === to || to < 0 || to >= model.photos.length) return;
  const [photo] = model.photos.splice(from, 1);
  model.photos.splice(to, 0, photo);
  renderPhotos();
  storeDraft();
  message('photo-message', `Кадр перемещён на позицию ${to + 1}.`);
}

async function addPhotos(files) {
  if (busy || !files.length) return;
  setBusy(true);
  message('photo-message', 'Подготавливаем снимки…');
  const errors = [];
  const added = [];
  const fromSample = demoLoaded();
  const free = fromSample ? limit : limit - model.photos.length;
  if (free === 0) errors.push('Удалите кадр, чтобы добавить новый.');
  else {
    if (files.length > free) errors.push(`Доступно мест: ${free}. Остальные файлы пропущены.`);
    for (const file of files.slice(0, free)) {
      try {
        const blob = await preparePhoto(file);
        added.push(await openPhoto({ name: file.name, blob, sample: false }));
      } catch (error) {
        errors.push(`${file.name}: ${error.message}.`);
      }
    }
  }
  if (added.length) {
    if (fromSample) {
      swapPhotos(added);
      if (model.caption === 'Город после дождя') {
        model.caption = '';
        caption.value = '';
        caption.removeAttribute('aria-invalid');
        byId('caption-error').hidden = true;
      }
    } else model.photos.push(...added);
    storeDraft();
  }
  message('photo-message', errors.join(' ') || `Новых кадров: ${added.length}.`);
  setBusy(false);
  renderPhotos();
}

async function loadSamples(save = true) {
  if (save && busy) return;
  setBusy(true);
  try {
    const photos = await samplePhotos();
    swapPhotos(photos);
    if (save) {
      caption.value = model.caption = 'Город после дождя';
      caption.removeAttribute('aria-invalid');
      byId('caption-error').hidden = true;
      storeDraft();
      message('photo-message', 'Загружены три примера. Добавьте свои фото, чтобы заменить их.');
    }
  } catch {
    message('photo-message', 'Не удалось загрузить пример. Можно добавить свои фото.');
  } finally {
    setBusy(false);
    renderPhotos();
  }
}

function renderPresets(presets) {
  visiblePresets = presets;
  const buttons = presets.map(preset => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'preset';
    button.title = preset.tag;
    button.setAttribute('aria-pressed', String(preset.id === (model.preset?.id ?? 'clear')));
    const swatch = document.createElement('i');
    swatch.style.backgroundColor = preset.color;
    swatch.setAttribute('aria-hidden', 'true');
    button.append(swatch, document.createTextNode(preset.name));
    button.addEventListener('click', () => {
      model.preset = preset;
      for (const peer of buttons) peer.setAttribute('aria-pressed', String(peer === button));
      renderStrip();
      storeDraft();
    });
    return button;
  });
  presetList.replaceChildren(...buttons);
}

async function refreshPresets(force = false) {
  clearTimeout(searchTimer);
  request?.abort();
  const query = presetSearch.value.trim();
  const retry = byId('retry');
  retry.hidden = true;
  if (query.length > 60) {
    presetSearch.setAttribute('aria-invalid', 'true');
    message('preset-message', 'Введите не более 60 символов.');
    renderPresets([]);
    return;
  }
  presetSearch.removeAttribute('aria-invalid');
  const controller = new AbortController();
  request = controller;
  message('preset-message', 'Загружаем плёнки…');
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const presets = await searchPresets(query, controller.signal, force);
    if (request !== controller) return;
    renderPresets(presets);
    message('preset-message', presets.length ? '' : 'Плёнки по этому запросу не найдены.');
  } catch {
    if (request !== controller) return;
    renderPresets([]);
    message('preset-message', 'Плёнки не загрузились. Повторите запрос.');
    retry.hidden = false;
  } finally {
    clearTimeout(timeout);
  }
}

byId('pick').addEventListener('click', () => picker.click());
picker.addEventListener('change', () => {
  addPhotos([...picker.files]);
  picker.value = '';
});
dropZone.addEventListener('dragover', event => {
  if (!event.dataTransfer.types.includes('Files')) return;
  event.preventDefault();
  dropZone.classList.add('is-over');
});
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('is-over'));
dropZone.addEventListener('drop', event => {
  event.preventDefault();
  dropZone.classList.remove('is-over');
  addPhotos([...event.dataTransfer.files]);
});
for (const type of ['dragover', 'drop']) {
  window.addEventListener(type, event => {
    if (event.dataTransfer.types.includes('Files')) event.preventDefault();
  });
}
list.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button || busy) return;
  const index = Number(button.closest('li').dataset.index);
  if (button.dataset.action === 'remove') {
    releasePhoto(model.photos.splice(index, 1)[0]);
    renderPhotos();
    storeDraft();
    byId('pick').focus();
    message('photo-message', 'Кадр удалён.');
  } else {
    const next = index + (button.dataset.action === 'up' ? -1 : 1);
    movePhoto(index, next);
    const sibling = list.children[next]?.querySelector('button:not(:disabled)');
    sibling?.focus();
  }
});
list.addEventListener('dragstart', event => {
  const row = event.target.closest('li');
  if (!row || busy) return;
  dragged = Number(row.dataset.index);
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', row.dataset.index);
});
list.addEventListener('dragover', event => {
  const row = event.target.closest('li');
  if (!row || dragged < 0) return;
  event.preventDefault();
  list.querySelector('.is-target')?.classList.remove('is-target');
  row.classList.add('is-target');
});
list.addEventListener('drop', event => {
  if (dragged < 0) return;
  event.preventDefault();
  const row = event.target.closest('li');
  if (row) movePhoto(dragged, Number(row.dataset.index));
  dragged = -1;
  list.querySelector('.is-target')?.classList.remove('is-target');
});
list.addEventListener('dragend', () => {
  dragged = -1;
  list.querySelector('.is-target')?.classList.remove('is-target');
});
byId('samples').addEventListener('click', () => {
  if (!model.photos.length || demoLoaded() || confirm('Заменить текущие кадры примером?')) loadSamples();
});
for (const input of paperInputs) input.addEventListener('change', () => {
  model.paper = input.value;
  renderStrip();
  storeDraft();
});
caption.addEventListener('input', () => {
  const value = caption.value.trim();
  const invalid = value.length > captionLimit;
  byId('caption-error').hidden = !invalid;
  if (invalid) {
    caption.setAttribute('aria-invalid', 'true');
    renderStrip();
    return;
  }
  caption.removeAttribute('aria-invalid');
  model.caption = value;
  renderStrip();
  storeDraft();
});
presetSearch.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(refreshPresets, 250);
});
byId('retry').addEventListener('click', () => refreshPresets(true));
byId('download').addEventListener('click', () => {
  canvas.toBlob(blob => {
    if (!blob) {
      byId('print-message').textContent = 'PNG не удалось создать. Попробуйте ещё раз.';
      return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'photo-strip.png';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    byId('print-message').textContent = 'PNG передан браузеру для скачивания.';
  }, 'image/png');
});

async function start() {
  document.querySelector('.studio').inert = true;
  setBusy(true);
  caption.value = model.caption;
  renderStrip();
  refreshPresets();
  try {
    const draft = await readDraft();
    if (draft) {
      const restored = await Promise.allSettled((draft.photos ?? []).slice(0, limit).map(openPhoto));
      model.photos = restored.filter(result => result.status === 'fulfilled').map(result => result.value);
      model.paper = Object.hasOwn(papers, draft.paper) ? draft.paper : 'cream';
      model.caption = typeof draft.caption === 'string' ? draft.caption.slice(0, captionLimit) : '';
      model.preset = isPreset(draft.preset) ? draft.preset : null;
      caption.value = model.caption;
      if (model.preset) renderPresets(visiblePresets);
      showSaveState('Черновик восстановлен');
      if (restored.some(result => result.status === 'rejected')) {
        message('photo-message', 'Часть снимков не удалось восстановить.');
      }
    } else {
      await loadSamples(false);
      showSaveState('Ваши фото остаются в браузере');
    }
  } catch {
    showSaveState('Хранилище недоступно', true);
    await loadSamples(false);
  } finally {
    paperInputs.find(input => input.value === model.paper).checked = true;
    document.querySelector('.studio').inert = false;
    setBusy(false);
    renderPhotos();
  }
}

start();
