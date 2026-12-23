/** Largest side of a stored photo: sharp when opened full size, small enough for a phone. */
const MAX_SIDE = 800;

/** Biggest photo accepted before shrinking. Phone cameras make files of 3 to 12 MB. */
export const MAX_ORIGINAL_BYTES = 20 * 1024 * 1024;

const encode = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85));

/**
 * Makes a photo small before it is uploaded. This also drops details cameras hide in the file, such
 * as where it was taken. Returns the original when the browser cannot read it or it is already small.
 */
export async function shrinkImage(file: File): Promise<File> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return file;
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  if (!context) return file;
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

  let blob = await encode(canvas, 'image/webp');
  if (blob?.type !== 'image/webp') {
    // Safari cannot write WebP. JPEG has no transparency, so put white behind the picture.
    context.globalCompositeOperation = 'destination-over';
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    blob = await encode(canvas, 'image/jpeg');
  }
  bitmap.close();
  if (!blob || (scale === 1 && blob.size >= file.size)) return file;
  const extension = blob.type === 'image/webp' ? 'webp' : 'jpg';
  return new File([blob], `${file.name.replace(/\.[^.]*$/, '') || 'photo'}.${extension}`, {
    type: blob.type,
  });
}
