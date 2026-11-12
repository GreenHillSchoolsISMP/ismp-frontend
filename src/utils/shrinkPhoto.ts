/**
 * Phone photos are often 5 to 12 MB, which is slow to send on mobile data and
 * easy to lose when the connection is poor. A photo of a broken desk does not
 * need that many pixels, so a large JPEG is scaled down and re-saved before it
 * is attached. Anything that is not a large JPEG, or that the browser cannot
 * draw, is left exactly as it was.
 */

/** Photos under this size are sent as they are. */
export const SHRINK_ABOVE_BYTES = 1.5 * 1024 * 1024;
/** The longest side a shrunk photo keeps, in pixels. */
export const MAX_PHOTO_SIDE = 2000;
const JPEG_QUALITY = 0.85;

/** True for a JPEG large enough to be worth shrinking, where the browser can. */
export function shouldShrink(file: File): boolean {
  return (
    file.type === 'image/jpeg' &&
    file.size > SHRINK_ABOVE_BYTES &&
    typeof createImageBitmap === 'function' &&
    typeof document !== 'undefined' &&
    typeof HTMLCanvasElement !== 'undefined' &&
    typeof HTMLCanvasElement.prototype.toBlob === 'function'
  );
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) =>
    canvas.toBlob((blob) => resolve(blob), 'image/jpeg', JPEG_QUALITY)
  );
}

/**
 * The same photo, smaller. Falls back to the original file if anything goes
 * wrong or the result is not actually smaller, so attaching never fails here.
 */
export async function shrinkPhoto(file: File): Promise<File> {
  if (!shouldShrink(file)) return file;

  try {
    // Honour the phone's rotation so the photo is not saved sideways.
    const bitmap = await createImageBitmap(file, {
      imageOrientation: 'from-image',
    });
    const scale = Math.min(1, MAX_PHOTO_SIDE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close?.();

    const blob = await toBlob(canvas);
    if (!blob || blob.size === 0 || blob.size >= file.size) return file;

    return new File([blob], file.name, {
      type: 'image/jpeg',
      lastModified: file.lastModified,
    });
  } catch {
    return file;
  }
}
