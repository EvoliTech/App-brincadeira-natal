import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const SOURCE_IMAGE = path.join(ROOT, 'Grade de 16 avatares brasileiros.png');
const AVATARES_JSON = path.join(ROOT, 'public', 'avatares.json');
const OUTPUT_DIR = path.join(ROOT, 'public', 'avatares');

function isBackgroundGreen(r, g, b) {
  return g > 120 && g - Math.max(r, b) > 35;
}

function findSplitPoints(projection, totalSize, parts = 4) {
  const splits = [0];
  for (let i = 1; i < parts; i++) {
    const expected = Math.round((totalSize * i) / parts);
    const windowRadius = Math.round(totalSize * 0.06);
    const start = Math.max(1, expected - windowRadius);
    const end = Math.min(totalSize - 1, expected + windowRadius);
    let bestPos = expected;
    let minVal = Infinity;
    for (let pos = start; pos <= end; pos++) {
      if (projection[pos] < minVal) {
        minVal = projection[pos];
        bestPos = pos;
      }
    }
    splits.push(bestPos);
  }
  splits.push(totalSize);
  return splits;
}

async function main() {
  const catalogRaw = await fs.readFile(AVATARES_JSON, 'utf-8');
  const catalog = JSON.parse(catalogRaw);
  if (!Array.isArray(catalog) || catalog.length !== 16) {
    throw new Error(`Esperado 16 itens em avatares.json, encontrado ${catalog.length}`);
  }

  await fs.mkdir(OUTPUT_DIR, { recursive: true });

  const { data, info } = await sharp(SOURCE_IMAGE)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height, channels } = info;
  console.log(`Imagem carregada: ${width}x${height} (${channels} canais)`);

  // Projeção de pixels não-verdes por linha e coluna para achar os cortes exatos
  const rowCounts = new Int32Array(height);
  const colCounts = new Int32Array(width);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * channels;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      if (!isBackgroundGreen(r, g, b)) {
        rowCounts[y]++;
        colCounts[x]++;
      }
    }
  }

  const rowSplits = findSplitPoints(rowCounts, height, 4);
  const colSplits = findSplitPoints(colCounts, width, 4);
  console.log('Cortes horizontais:', rowSplits);
  console.log('Cortes verticais:', colSplits);

  const TARGET_SIZE = 360;
  const PADDING = 18;

  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const avatar = catalog[row * 4 + col];
      const x0 = colSplits[col];
      const x1 = colSplits[col + 1];
      const y0 = rowSplits[row];
      const y1 = rowSplits[row + 1];
      const cellW = x1 - x0;
      const cellH = y1 - y0;

      // Copia célula para buffer isolado
      const cellBuf = Buffer.alloc(cellW * cellH * 4);
      for (let cy = 0; cy < cellH; cy++) {
        for (let cx = 0; cx < cellW; cx++) {
          const srcIdx = ((y0 + cy) * width + (x0 + cx)) * channels;
          const dstIdx = (cy * cellW + cx) * 4;
          cellBuf[dstIdx] = data[srcIdx];
          cellBuf[dstIdx + 1] = data[srcIdx + 1];
          cellBuf[dstIdx + 2] = data[srcIdx + 2];
          cellBuf[dstIdx + 3] = 255;
        }
      }

      // Flood-fill BFS a partir das bordas da célula para remover apenas o fundo verde externo
      const visited = new Uint8Array(cellW * cellH);
      const isExteriorBg = new Uint8Array(cellW * cellH);
      const queue = new Int32Array(cellW * cellH);
      let head = 0;
      let tail = 0;

      const tryEnqueue = (cx, cy) => {
        const p = cy * cellW + cx;
        if (visited[p]) return;
        const idx = p * 4;
        if (isBackgroundGreen(cellBuf[idx], cellBuf[idx + 1], cellBuf[idx + 2])) {
          visited[p] = 1;
          isExteriorBg[p] = 1;
          queue[tail++] = p;
        }
      };

      for (let cx = 0; cx < cellW; cx++) {
        tryEnqueue(cx, 0);
        tryEnqueue(cx, cellH - 1);
      }
      for (let cy = 0; cy < cellH; cy++) {
        tryEnqueue(0, cy);
        tryEnqueue(cellW - 1, cy);
      }

      while (head < tail) {
        const p = queue[head++];
        const cx = p % cellW;
        const cy = (p - cx) / cellW;
        if (cx > 0) tryEnqueue(cx - 1, cy);
        if (cx < cellW - 1) tryEnqueue(cx + 1, cy);
        if (cy > 0) tryEnqueue(cx, cy - 1);
        if (cy < cellH - 1) tryEnqueue(cx, cy + 1);
      }

      // Zera alpha do fundo externo e suaviza/remove halo verde na borda imediata
      for (let p = 0; p < cellW * cellH; p++) {
        if (isExteriorBg[p]) {
          cellBuf[p * 4 + 3] = 0;
        }
      }

      for (let cy = 1; cy < cellH - 1; cy++) {
        for (let cx = 1; cx < cellW - 1; cx++) {
          const p = cy * cellW + cx;
          if (isExteriorBg[p]) continue;
          const touchesBg =
            isExteriorBg[p - 1] ||
            isExteriorBg[p + 1] ||
            isExteriorBg[p - cellW] ||
            isExteriorBg[p + cellW];
          if (!touchesBg) continue;

          const idx = p * 4;
          const r = cellBuf[idx];
          const g = cellBuf[idx + 1];
          const b = cellBuf[idx + 2];
          const greenExcess = g - Math.max(r, b);
          if (greenExcess > 8) {
            cellBuf[idx + 1] = Math.max(r, b);
            const alpha = Math.max(0, Math.min(255, Math.round(255 - greenExcess * 4)));
            cellBuf[idx + 3] = alpha;
          }
        }
      }

      // Encontra bounding box do sticker recortado
      let minX = cellW;
      let minY = cellH;
      let maxX = -1;
      let maxY = -1;
      for (let cy = 0; cy < cellH; cy++) {
        for (let cx = 0; cx < cellW; cx++) {
          if (cellBuf[(cy * cellW + cx) * 4 + 3] > 10) {
            if (cx < minX) minX = cx;
            if (cx > maxX) maxX = cx;
            if (cy < minY) minY = cy;
            if (cy > maxY) maxY = cy;
          }
        }
      }

      const cropW = maxX - minX + 1;
      const cropH = maxY - minY + 1;

      const trimmed = await sharp(cellBuf, {
        raw: { width: cellW, height: cellH, channels: 4 },
      })
        .extract({ left: minX, top: minY, width: cropW, height: cropH })
        .resize({
          width: TARGET_SIZE - PADDING * 2,
          height: TARGET_SIZE - PADDING * 2,
          fit: 'contain',
          background: { r: 0, g: 0, b: 0, alpha: 0 },
        })
        .extend({
          top: PADDING,
          bottom: PADDING,
          left: PADDING,
          right: PADDING,
          background: { r: 0, g: 0, b: 0, alpha: 0 },
        })
        .png({ compressionLevel: 9 })
        .toFile(path.join(OUTPUT_DIR, `${avatar.id}.png`));

      console.log(`Gerado ${avatar.id}.png (${trimmed.width}x${trimmed.height})`);
    }
  }

  console.log('Todos os 16 avatares foram recortados com sucesso!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
