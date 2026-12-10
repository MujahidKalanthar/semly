const MAX_RAW_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_IMAGE_DIM = 1600;

export interface PreparedDocumentPayload {
  mimeType: string;
  base64Data: string;
  originalSizeBytes: number;
  preparedSizeBytes: number;
}

const SUPPORTED_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'application/pdf',
]);

export function validateSupportedDocument(mimeType: string, sizeBytes: number): void {
  const normalized = mimeType.toLowerCase();
  if (!SUPPORTED_TYPES.has(normalized)) {
    throw new Error(
      `Unsupported file type (${mimeType || 'unknown'}). Please upload a PNG, JPG, WEBP image, or PDF document.`
    );
  }
  if (sizeBytes > MAX_RAW_BYTES) {
    throw new Error(
      'This file exceeds the 15 MB processing limit. Please upload a smaller image or compressed PDF.'
    );
  }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = reader.result as string;
      const idx = res.indexOf(',');
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(reader.error ?? new Error('Failed reading document bytes.'));
    reader.readAsDataURL(blob);
  });
}

async function compressImageBlob(blob: Blob): Promise<Blob> {
  if (typeof document === 'undefined') return blob;
  const imgUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image for compression.'));
      el.src = imgUrl;
    });

    const scale = Math.min(1, MAX_IMAGE_DIM / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return blob;
    ctx.drawImage(img, 0, 0, width, height);

    const compressed = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.85)
    );
    return compressed ?? blob;
  } finally {
    URL.revokeObjectURL(imgUrl);
  }
}

/**
 * Prepares a locally stored document for temporary AI processing.
 * Compresses large images without modifying the original file on device.
 */
export async function prepareDocumentForAi(
  blob: Blob,
  mimeType: string
): Promise<PreparedDocumentPayload> {
  validateSupportedDocument(mimeType, blob.size);

  if (mimeType.toLowerCase() === 'application/pdf') {
    if (blob.size > 10 * 1024 * 1024) {
      throw new Error(
        'PDF is larger than 10 MB. Please split or compress the PDF, or upload screenshots of the timetable pages.'
      );
    }
    const base64Data = await blobToBase64(blob);
    return {
      mimeType: 'application/pdf',
      base64Data,
      originalSizeBytes: blob.size,
      preparedSizeBytes: blob.size,
    };
  }

  const preparedBlob = await compressImageBlob(blob);
  const base64Data = await blobToBase64(preparedBlob);
  return {
    mimeType: preparedBlob.type || 'image/jpeg',
    base64Data,
    originalSizeBytes: blob.size,
    preparedSizeBytes: preparedBlob.size,
  };
}
