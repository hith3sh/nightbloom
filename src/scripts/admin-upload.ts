// Photo upload for the admin. The browser makes the photo smaller before it sends it,
// because the server (a Cloudflare Worker) cannot resize images.

async function toJpeg(bitmap: ImageBitmap, maxWidth: number): Promise<Blob> {
  const scale = Math.min(1, maxWidth / bitmap.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d')!;
  // A white background, for PNG files with transparent areas.
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The photo could not be read.'))), 'image/jpeg', 0.86),
  );
}

export async function uploadPhoto(file: File): Promise<{ key: string; url: string }> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const body = new FormData();
  body.set('large', await toJpeg(bitmap, 1600), 'large.jpg');
  body.set('small', await toJpeg(bitmap, 640), 'small.jpg');
  body.set('filename', file.name);
  body.set('width', String(Math.min(bitmap.width, 1600)));
  body.set('height', String(Math.round(bitmap.height * Math.min(1, 1600 / bitmap.width))));
  const response = await fetch('/admin/api/upload/', { method: 'POST', body });
  const result = (await response.json().catch(() => ({ error: 'The upload failed.' }))) as { key?: string; url?: string; error?: string };
  if (!response.ok || !result.key || !result.url) throw new Error(result.error ?? 'The upload failed.');
  return { key: result.key, url: result.url };
}

// A single photo field: <div data-photo> with <input type="hidden">, <img>, <input type="file">.
for (const field of document.querySelectorAll<HTMLElement>('[data-photo]')) {
  const input = field.querySelector<HTMLInputElement>('input[type="file"]')!;
  const hidden = field.querySelector<HTMLInputElement>('input[type="hidden"]')!;
  const status = field.querySelector<HTMLElement>('[data-photo-status]');
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    if (status) status.textContent = 'Uploading...';
    try {
      const { key, url } = await uploadPhoto(file);
      hidden.value = key;
      let img = field.querySelector('img');
      if (!img) {
        img = document.createElement('img');
        img.alt = '';
        field.insertBefore(img, field.firstChild);
      }
      img.src = url;
      if (status) status.textContent = 'Uploaded. Save to keep the change.';
    } catch (error) {
      if (status) status.textContent = error instanceof Error ? error.message : 'The upload failed.';
    }
    input.value = '';
  });
}
