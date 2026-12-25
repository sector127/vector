const MAX_SIDE = 2560;

/**
 * Phone photos are often larger than the 3 MB the form can send. Scales such a photo down to a JPEG;
 * anything that already fits, or is not a photo, comes back untouched.
 */
export async function shrinkPhoto(file, maxBytes) {
  const isWebp = file.type === 'image/webp'; // the API takes no WebP
  if (!isWebp && (file.size <= maxBytes || !/^image\/(jpeg|png)$/.test(file.type))) return file;

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff'; // transparent PNG areas would turn black in a JPEG
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const blob = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/jpeg', 0.85); });
  return blob ? new File([blob], file.name.replace(/\.[^.]*$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
}
