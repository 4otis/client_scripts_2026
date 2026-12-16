const types = new Set(['image/jpeg', 'image/png', 'image/webp']);
const limit = 15 * 1024 * 1024;
const maxEdge = 1440;

function canvasBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Не удалось подготовить фото')), 'image/webp', .92);
  });
}

export async function preparePhoto(file) {
  if (!types.has(file.type)) throw new Error('нужен файл JPG, PNG или WebP');
  if (file.size > limit) throw new Error('файл больше 15 МБ');
  let source;
  try {
    source = await createImageBitmap(file);
    const ratio = Math.min(1, maxEdge / Math.max(source.width, source.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(source.width * ratio));
    canvas.height = Math.max(1, Math.round(source.height * ratio));
    const context = canvas.getContext('2d');
    context.fillStyle = '#fbf7f0';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    return await canvasBlob(canvas);
  } catch {
    throw new Error('снимок не удалось прочитать');
  } finally {
    source?.close();
  }
}

export async function openPhoto(record) {
  const bitmap = await createImageBitmap(record.blob);
  return { ...record, bitmap, url: URL.createObjectURL(record.blob) };
}

export function releasePhoto(photo) {
  photo.bitmap.close();
  URL.revokeObjectURL(photo.url);
}

export async function samplePhotos() {
  const response = await fetch('./samples.webp');
  if (!response.ok) throw new Error('Не удалось загрузить пример');
  const sheet = await createImageBitmap(await response.blob());
  const sampleNames = ['Угловое кафе.webp', 'Дневник.webp', 'Вечерний трамвай.webp'];
  const panelWidth = Math.floor(sheet.width / 3);
  const photos = [];
  try {
    for (const [index, name] of sampleNames.entries()) {
      const canvas = document.createElement('canvas');
      canvas.width = panelWidth;
      canvas.height = sheet.height;
      canvas.getContext('2d').drawImage(sheet, index * panelWidth, 0, panelWidth, sheet.height,
        0, 0, panelWidth, sheet.height);
      const blob = await canvasBlob(canvas);
      photos.push(await openPhoto({ name, blob, sample: true }));
    }
    return photos;
  } catch (error) {
    photos.forEach(releasePhoto);
    throw error;
  } finally {
    sheet.close();
  }
}
