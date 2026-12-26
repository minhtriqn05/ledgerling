import { writeFile } from 'node:fs/promises';

// Saves the screen as a WebP picture, about half the size of a JPEG that looks the same. Playwright itself only writes PNG and
// JPEG, so an empty page of the same browser turns one into the other.
export async function saveAsWebp(page, path, quality = 0.84) {
  const png = (await page.screenshot()).toString('base64');
  const converter = await page.context().newPage();
  const webp = await converter.evaluate(
    async ([picture, wanted]) => {
      const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${picture}`)).blob());
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      canvas.getContext('2d').drawImage(bitmap, 0, 0);
      const blob = await canvas.convertToBlob({ type: 'image/webp', quality: wanted });
      const bytes = new Uint8Array(await blob.arrayBuffer());
      return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''));
    },
    [png, quality]
  );
  await converter.close();
  await writeFile(path, Buffer.from(webp, 'base64'));
}
