const cache = new Map();
const palette = /^#[a-f0-9]{6}$/i;

export function isPreset(preset) {
  return preset && typeof preset.id === 'string' && typeof preset.name === 'string' &&
    typeof preset.tag === 'string' && typeof preset.filter === 'string' && palette.test(preset.color);
}

export async function searchPresets(query, signal, force = false) {
  const key = query.trim().toLocaleLowerCase('ru');
  if (!force && cache.has(key)) return cache.get(key);
  const url = new URL('./api/presets', location.href);
  url.searchParams.set('q', key);
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const body = await response.json();
  if (!Array.isArray(body?.presets) || !body.presets.every(isPreset)) {
    throw new TypeError('Неверные данные плёнок');
  }
  cache.set(key, body.presets);
  if (cache.size > 20) cache.delete(cache.keys().next().value);
  return body.presets;
}
