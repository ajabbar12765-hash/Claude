const LIMIT = 650_000;

/** Shrink a photo in the browser. Redrawing it also strips its location data. */
export async function shrink(file) {
  const picture = await createImageBitmap(file, { imageOrientation: 'from-image' });
  let side = 1400;
  let quality = 0.82;
  for (let tries = 0; tries < 6; tries++) {
    const k = Math.min(1, side / Math.max(picture.width, picture.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(picture.width * k));
    canvas.height = Math.max(1, Math.round(picture.height * k));
    const c = canvas.getContext('2d');
    c.fillStyle = '#fff';
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((done) => canvas.toBlob(done, 'image/jpeg', quality));
    if (blob && blob.size <= LIMIT) return blob;
    side *= 0.8;
    quality -= 0.06;
  }
  throw new Error('too large');
}
