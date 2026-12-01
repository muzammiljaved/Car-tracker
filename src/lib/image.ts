/**
 * Prepares a photo for upload: fixes rotation, shrinks it and re-encodes it as
 * JPEG. Re-encoding through a canvas also drops ALL metadata (EXIF), including
 * GPS location, camera details and the time the photo was taken.
 */
import { MAX_IMAGE_BASE64_CHARS } from '@/domain/aiContract';

export interface PreparedImage {
  imageBase64: string;
  mimeType: 'image/jpeg';
}

async function encode(bitmap: ImageBitmap, maxSide: number, quality: number): Promise<string> {
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is not available');
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', quality),
  );
  if (!blob) throw new Error('Could not encode image');
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
  return dataUrl.slice(dataUrl.indexOf(',') + 1); // strip "data:image/jpeg;base64,"
}

export async function prepareImageForUpload(file: File): Promise<PreparedImage> {
  let bitmap: ImageBitmap;
  try {
    // 'from-image' applies the phone's rotation flag before we throw the metadata away.
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error("Couldn't open this image. Try a JPEG or PNG photo.");
  }
  try {
    // Big enough to read small print; smaller if needed to stay under the upload limit.
    for (const [maxSide, quality] of [
      [1800, 0.85],
      [1400, 0.75],
      [1000, 0.7],
    ] as const) {
      const imageBase64 = await encode(bitmap, maxSide, quality);
      if (imageBase64.length <= MAX_IMAGE_BASE64_CHARS)
        return { imageBase64, mimeType: 'image/jpeg' };
    }
    throw new Error('This photo is too large to send.');
  } finally {
    bitmap.close();
  }
}
