import type { FotoArmazenada } from '../types/game';
import { gerarId } from './gameLogic';

const TIPOS_ACEITOS = new Set(['image/jpeg', 'image/png', 'image/webp']);
const TAMANHO_MAX_BYTES = 15 * 1024 * 1024; // 15 MB antes da compressão

export interface ImagemCarregada {
  canvas: HTMLCanvasElement;
  largura: number;
  altura: number;
  previewUrl: string;
}

export interface AjusteRecorte {
  zoom: number; // 1 a 3
  offsetX: number; // -1 a 1
  offsetY: number; // -1 a 1
}

export function validarArquivoFoto(arquivo: File): string | null {
  if (!TIPOS_ACEITOS.has(arquivo.type)) {
    return 'Formato inválido. Escolha uma imagem JPEG, PNG ou WebP.';
  }
  if (arquivo.size > TAMANHO_MAX_BYTES) {
    return 'A foto é muito grande (máximo de 15 MB). Tente outra imagem.';
  }
  return null;
}

async function lerOrientacaoExif(arquivo: File): Promise<number> {
  if (arquivo.type !== 'image/jpeg') return 1;
  try {
    const buffer = await arquivo.slice(0, 65536).arrayBuffer();
    const view = new DataView(buffer);
    if (view.byteLength < 4 || view.getUint16(0, false) !== 0xffd8) {
      return 1;
    }
    let offset = 2;
    while (offset + 4 < view.byteLength) {
      const marker = view.getUint16(offset, false);
      offset += 2;
      if (marker === 0xffe1) {
        if (offset + 8 >= view.byteLength) return 1;
        if (view.getUint32(offset + 2, false) !== 0x45786966) return 1;
        const little = view.getUint16(offset + 8, false) === 0x4949;
        const tiffStart = offset + 8;
        const firstIfdOffset = view.getUint32(tiffStart + 4, little);
        const dirStart = tiffStart + firstIfdOffset;
        if (dirStart + 2 >= view.byteLength) return 1;
        const entries = view.getUint16(dirStart, little);
        for (let i = 0; i < entries; i++) {
          const entryOffset = dirStart + 2 + i * 12;
          if (entryOffset + 12 > view.byteLength) break;
          if (view.getUint16(entryOffset, little) === 0x0112) {
            return view.getUint16(entryOffset + 8, little);
          }
        }
        return 1;
      }
      if ((marker & 0xff00) !== 0xff00) break;
      const len = view.getUint16(offset, false);
      offset += len;
    }
  } catch {
    return 1;
  }
  return 1;
}

function desenharComOrientacao(
  img: CanvasImageSource,
  srcW: number,
  srcH: number,
  orientacao: number
): HTMLCanvasElement {
  const maxDim = 960;
  const escala = Math.min(1, maxDim / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * escala));
  const h = Math.max(1, Math.round(srcH * escala));

  const trocouEixos = orientacao >= 5 && orientacao <= 8;
  const canvas = document.createElement('canvas');
  canvas.width = trocouEixos ? h : w;
  canvas.height = trocouEixos ? w : h;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Não foi possível preparar a imagem no navegador.');
  }

  switch (orientacao) {
    case 2:
      ctx.transform(-1, 0, 0, 1, w, 0);
      break;
    case 3:
      ctx.transform(-1, 0, 0, -1, w, h);
      break;
    case 4:
      ctx.transform(1, 0, 0, -1, 0, h);
      break;
    case 5:
      ctx.transform(0, 1, 1, 0, 0, 0);
      break;
    case 6:
      ctx.transform(0, 1, -1, 0, h, 0);
      break;
    case 7:
      ctx.transform(0, -1, -1, 0, h, w);
      break;
    case 8:
      ctx.transform(0, -1, 1, 0, 0, w);
      break;
    default:
      break;
  }

  ctx.drawImage(img, 0, 0, w, h);
  return canvas;
}

export async function carregarImagemParaRecorte(arquivo: File): Promise<ImagemCarregada> {
  const erro = validarArquivoFoto(arquivo);
  if (erro) {
    throw new Error(erro);
  }

  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
      const canvas = desenharComOrientacao(bitmap, bitmap.width, bitmap.height, 1);
      bitmap.close();
      return {
        canvas,
        largura: canvas.width,
        altura: canvas.height,
        previewUrl: canvas.toDataURL('image/jpeg', 0.88),
      };
    } catch {
      // fallback via Image + EXIF manual
    }
  }

  const orientacao = await lerOrientacaoExif(arquivo);
  const url = URL.createObjectURL(arquivo);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const elemento = new Image();
      elemento.onload = () => resolve(elemento);
      elemento.onerror = () =>
        reject(new Error('Não foi possível abrir esta foto. Você pode tentar outra ou usar só a figurinha.'));
      elemento.src = url;
    });

    const canvas = desenharComOrientacao(img, img.naturalWidth, img.naturalHeight, orientacao);
    return {
      canvas,
      largura: canvas.width,
      altura: canvas.height,
      previewUrl: canvas.toDataURL('image/jpeg', 0.88),
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function gerarFotoComprimida(
  imagem: ImagemCarregada,
  ajuste: AjusteRecorte
): Promise<FotoArmazenada> {
  const tamanhoSaida = 560;
  const out = document.createElement('canvas');
  out.width = tamanhoSaida;
  out.height = tamanhoSaida;
  const ctx = out.getContext('2d');
  if (!ctx) {
    throw new Error('Não foi possível processar o recorte da imagem.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, tamanhoSaida, tamanhoSaida);

  const ladoBase = Math.min(imagem.largura, imagem.altura);
  const ladoRecorte = ladoBase / Math.max(1, ajuste.zoom);

  const sobraX = Math.max(0, imagem.largura - ladoRecorte);
  const sobraY = Math.max(0, imagem.altura - ladoRecorte);

  const centroX = sobraX / 2 + (ajuste.offsetX * sobraX) / 2;
  const centroY = sobraY / 2 + (ajuste.offsetY * sobraY) / 2;

  const sx = Math.max(0, Math.min(sobraX, centroX));
  const sy = Math.max(0, Math.min(sobraY, centroY));

  ctx.drawImage(
    imagem.canvas,
    sx,
    sy,
    ladoRecorte,
    ladoRecorte,
    0,
    0,
    tamanhoSaida,
    tamanhoSaida
  );

  const blob = await new Promise<Blob>((resolve, reject) => {
    out.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Falha ao comprimir a foto no dispositivo.'));
      },
      'image/webp',
      0.82
    );
  });

  return {
    id: gerarId('foto'),
    blob,
    mimeType: blob.type || 'image/webp',
    largura: tamanhoSaida,
    altura: tamanhoSaida,
    atualizadaEm: Date.now(),
  };
}
