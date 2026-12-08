import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { run } from '../../../lib/db';
import { randomToken } from '../../../lib/auth';

const MAX_BYTES = 4 * 1024 * 1024;

// The browser makes a large and a small JPEG of each photo (see admin/upload.ts), then sends them here.
// The middleware lets only signed-in admins reach this endpoint.
export const POST: APIRoute = async ({ request }) => {
  const form = await request.formData();
  const large = form.get('large');
  const small = form.get('small');
  if (!(large instanceof File) || !(small instanceof File)) return Response.json({ error: 'No photo received.' }, { status: 400 });

  const files = [await large.arrayBuffer(), await small.arrayBuffer()];
  for (const data of files) {
    const head = new Uint8Array(data.slice(0, 3));
    if (data.byteLength > MAX_BYTES) return Response.json({ error: 'The photo is too large.' }, { status: 413 });
    // JPEG files start with FF D8 FF. Other content is refused, whatever the file name says.
    if (head[0] !== 0xff || head[1] !== 0xd8 || head[2] !== 0xff) return Response.json({ error: 'The file is not a photo.' }, { status: 415 });
  }

  const id = randomToken(8);
  const key = `uploads/${id}.jpg`;
  const options = { httpMetadata: { contentType: 'image/jpeg' } };
  await env.MEDIA.put(key, files[0], options);
  await env.MEDIA.put(`uploads/${id}-sm.jpg`, files[1], options);
  await run(
    'INSERT INTO media (image_key, filename, width, height) VALUES (?, ?, ?, ?)',
    key,
    String(form.get('filename') ?? '').slice(0, 200),
    Number(form.get('width')) || null,
    Number(form.get('height')) || null,
  );
  return Response.json({ key, url: `/media/uploads/${id}-sm.jpg` });
};
