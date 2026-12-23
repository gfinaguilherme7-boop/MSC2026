import type { AssetRecord } from '../types';
import { encodeCode39 } from './code39';

const LABEL_HEADER_SRC = '/assets/aistudio/Prancheta_1_2660ea7b.png';
const BASE_WIDTH = 355;
const BASE_HEIGHT = 158;
const SCALE = 3; // 1065 x 474 crisp print-ready PNG

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Não foi possível carregar o cabeçalho da etiqueta.'));
    img.src = src;
  });
}

function sanitizeFilename(code: string): string {
  return code
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'etiqueta';
}

export async function downloadAssetLabelPng(asset: AssetRecord): Promise<void> {
  const width = BASE_WIDTH * SCALE;
  const height = BASE_HEIGHT * SCALE;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('O navegador não suporta a exportação de etiquetas em imagem.');
  }

  // Ensure display font is ready if already loaded
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Fallback to system font
    }
  }

  // Pure white sticker background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Draw official institutional header strip (rows 0–58 of 158)
  const headerImg = await loadImage(LABEL_HEADER_SRC);
  const srcHeaderHeight = 58;
  ctx.drawImage(
    headerImg,
    0,
    0,
    headerImg.naturalWidth,
    srcHeaderHeight,
    0,
    0,
    width,
    srcHeaderHeight * SCALE,
  );

  // Crisp horizontal divider line matching reference layout
  const lineMargin = Math.round(width * 0.06);
  const lineY = Math.round(62 * SCALE);
  ctx.strokeStyle = '#111322';
  ctx.lineWidth = Math.max(2, Math.round(1.5 * SCALE));
  ctx.beginPath();
  ctx.moveTo(lineMargin, lineY);
  ctx.lineTo(width - lineMargin, lineY);
  ctx.stroke();

  // Centered bold asset code
  ctx.fillStyle = '#05060f';
  ctx.font = `700 ${23 * SCALE}px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(asset.code, width / 2, Math.round(73 * SCALE));

  // Crisp full-width Code 39 barcode
  const { bars, totalWidth } = encodeCode39(asset.code);
  const targetBarcodeW = Math.round(width * 0.78);
  const barcodeX = Math.round((width - targetBarcodeW) / 2);
  const barcodeY = Math.round(101 * SCALE);
  const barcodeH = Math.round(42 * SCALE);
  const scaleX = targetBarcodeW / totalWidth;

  ctx.fillStyle = '#0e1022';
  for (const bar of bars) {
    const x = barcodeX + bar.x * scaleX;
    const w = Math.max(1, bar.w * scaleX);
    ctx.fillRect(x, barcodeY, w, barcodeH);
  }

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png'),
  );
  if (!blob) {
    throw new Error('Não foi possível gerar o ficheiro PNG da etiqueta.');
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `etiqueta-${sanitizeFilename(asset.code)}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
