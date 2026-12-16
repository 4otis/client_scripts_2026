export const papers = {
  cream: { paper: '#f4e4c9', ink: '#433328', empty: '#e5d4b8', line: '#b59a79' },
  white: { paper: '#fbf8f2', ink: '#403a33', empty: '#eae2d7', line: '#a69885' },
  black: { paper: '#242323', ink: '#f3e5d5', empty: '#373332', line: '#9e8d80' }
};

function printPhoto(ctx, bitmap, left, top, width, height) {
  const ratio = Math.max(width / bitmap.width, height / bitmap.height);
  const cropWidth = width / ratio;
  const cropHeight = height / ratio;
  ctx.drawImage(bitmap, (bitmap.width - cropWidth) / 2, (bitmap.height - cropHeight) / 2,
    cropWidth, cropHeight, left, top, width, height);
}

export function drawStrip(canvas, { photos, paper, filter, caption }) {
  const ctx = canvas.getContext('2d');
  const theme = papers[paper];
  const inset = 42;
  const width = canvas.width - 2 * inset;
  const height = 514;
  ctx.fillStyle = theme.paper;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let index = 0; index < 3; index++) {
    const top = inset + index * (height + 33);
    if (photos[index]) {
      ctx.filter = filter;
      printPhoto(ctx, photos[index].bitmap, inset, top, width, height);
      ctx.filter = 'none';
    } else {
      ctx.fillStyle = theme.empty;
      ctx.fillRect(inset, top, width, height);
      ctx.strokeStyle = theme.line;
      ctx.lineWidth = 3;
      ctx.setLineDash([9, 10]);
      ctx.strokeRect(inset + 18, top + 18, width - 36, height - 36);
      ctx.setLineDash([]);
      ctx.fillStyle = theme.ink;
      ctx.font = '32px Georgia, serif';
      ctx.fillText(`Кадр ${index + 1}`, canvas.width / 2, top + height / 2);
    }
  }
  ctx.fillStyle = theme.line;
  ctx.fillRect(inset + 195, 1689, width - 390, 2);
  ctx.fillStyle = theme.ink;
  ctx.font = 'italic 39px Georgia, serif';
  ctx.fillText(caption, canvas.width / 2, 1738, width);
}
