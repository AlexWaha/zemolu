// Reading and shrinking images picked or dropped by the user.

export function readFile(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

/** Downscale an uploaded image so it does not bloat storage. */
export async function shrinkImage(dataUrl: string, maxWidth: number): Promise<string> {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  if (img.naturalWidth <= maxWidth) return dataUrl;
  const canvas = document.createElement('canvas');
  canvas.width = maxWidth;
  canvas.height = Math.round((img.naturalHeight * maxWidth) / img.naturalWidth);
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.9);
}
