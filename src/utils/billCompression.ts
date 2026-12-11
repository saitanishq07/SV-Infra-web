/**
 * Compresses receipt/bill images cleanly so they fit comfortably inside
 * Cloud Firestore documents (< 1 MiB limit) on the free Firebase Spark plan.
 */

export const MAX_FIRESTORE_DATAURL_CHARS = 900_000;

function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read bill file.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image for compression.'));
    img.src = src;
  });
}

export interface PreparedBillPayload {
  dataUrl: string;
  fileName: string;
  fileType: string;
  fileSize: number;
}

export async function prepareBillForFirestore(file: File): Promise<PreparedBillPayload> {
  if (file.type === 'application/pdf') {
    const dataUrl = await readFileAsDataUrl(file);
    if (dataUrl.length > MAX_FIRESTORE_DATAURL_CHARS) {
      throw new Error(
        'PDF file is too large for free Spark storage (max ~650 KB PDF). Please upload a smaller PDF or a photo/screenshot of the bill.',
      );
    }
    return {
      dataUrl,
      fileName: file.name,
      fileType: file.type,
      fileSize: file.size,
    };
  }

  // Image file: read and compress if needed
  const originalDataUrl = await readFileAsDataUrl(file);
  if (originalDataUrl.length <= 350_000) {
    return {
      dataUrl: originalDataUrl,
      fileName: file.name,
      fileType: file.type,
      fileSize: file.size,
    };
  }

  const img = await loadImageElement(originalDataUrl);
  const maxDim = 1600;
  let targetW = img.naturalWidth || img.width;
  let targetH = img.naturalHeight || img.height;
  if (targetW > maxDim || targetH > maxDim) {
    const scale = Math.min(maxDim / targetW, maxDim / targetH);
    targetW = Math.round(targetW * scale);
    targetH = Math.round(targetH * scale);
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser canvas unavailable for image compression.');
  }
  ctx.drawImage(img, 0, 0, targetW, targetH);

  let quality = 0.78;
  let compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
  while (compressedDataUrl.length > MAX_FIRESTORE_DATAURL_CHARS && quality > 0.35) {
    quality -= 0.12;
    compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
  }

  if (compressedDataUrl.length > MAX_FIRESTORE_DATAURL_CHARS) {
    throw new Error('Bill image could not be compressed under 650 KB. Please choose a smaller image.');
  }

  const approxBytes = Math.round((compressedDataUrl.length * 3) / 4);
  const jpgName = file.name.replace(/\.[^.]+$/, '') + '.jpg';

  return {
    dataUrl: compressedDataUrl,
    fileName: jpgName,
    fileType: 'image/jpeg',
    fileSize: approxBytes,
  };
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header?.match(/data:([^;]+);base64/);
  const mime = mimeMatch?.[1] || 'application/octet-stream';
  const binary = atob(base64 || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}
