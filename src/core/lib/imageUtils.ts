/**
 * Ridimensiona e comprime un'immagine lato client fino a `maxDimension` px sul lato lungo
 * in formato JPEG per minimizzare payload e latenza verso Gemini.
 */
export async function prepareImageForAi(
  file: Blob,
  maxDimension = 1024,
  quality = 0.8
): Promise<{ base64: string; mimeType: string }> {
  const { width, height, drawToCanvas, cleanup } = await loadDrawableImage(file);

  const scale = Math.min(1, maxDimension / Math.max(width, height));
  const targetWidth = Math.max(1, Math.round(width * scale));
  const targetHeight = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    cleanup();
    throw new Error("Impossibile elaborare l'immagine nel browser.");
  }

  // Sfondo bianco sotto eventuali PNG/screenshot trasparenti prima dell'export JPEG
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  drawToCanvas(ctx, targetWidth, targetHeight);
  cleanup();

  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;

  if (!base64) {
    throw new Error('Conversione immagine non riuscita.');
  }

  return { base64, mimeType: 'image/jpeg' };
}

interface DrawableSource {
  width: number;
  height: number;
  drawToCanvas: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  cleanup: () => void;
}

async function loadDrawableImage(file: Blob): Promise<DrawableSource> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        width: bitmap.width,
        height: bitmap.height,
        drawToCanvas: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fallback su HTMLImageElement (es. formati particolari iOS)
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Impossibile leggere il file immagine selezionato.'));
      el.src = objectUrl;
    });

    return {
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      drawToCanvas: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}
