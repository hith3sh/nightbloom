// Worker entry. Astro handles all requests, except:
// - /video/*: static assets do not answer HTTP Range requests, and Safari does not play a video without them.
// - /media/*: photos from the R2 bucket.
// - /api/genie/webhook: payment notices from Genie. Astro would refuse a cross-site form POST (checkOrigin).
// The cron trigger cancels card orders that stay unpaid.
import { handle } from '@astrojs/cloudflare/handler';
import { handleGenieWebhook, expireCardOrders } from './lib/payments';

async function serveVideo(request: Request, env: Env): Promise<Response> {
  const range = request.headers.get('Range');
  const headers = new Headers(request.headers);
  headers.delete('Range');
  const response = await env.ASSETS.fetch(new Request(request.url, { method: request.method, headers }));

  if (response.status !== 200) return response;

  const out = new Headers(response.headers);
  out.set('Accept-Ranges', 'bytes');
  out.set('Cache-Control', 'public, max-age=604800');

  const match = range && /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  if (!match || request.method !== 'GET') {
    return new Response(response.body, { status: 200, headers: out });
  }

  const body = await response.arrayBuffer();
  const size = body.byteLength;
  let start: number;
  let end: number;
  if (match[1] === '') {
    if (match[2] === '') return new Response(body, { status: 200, headers: out });
    start = Math.max(size - Number(match[2]), 0);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] === '' ? size - 1 : Math.min(Number(match[2]), size - 1);
  }

  if (start >= size || start > end) {
    out.set('Content-Range', `bytes */${size}`);
    out.delete('Content-Length');
    return new Response(null, { status: 416, headers: out });
  }

  out.set('Content-Range', `bytes ${start}-${end}/${size}`);
  out.set('Content-Length', String(end - start + 1));
  return new Response(body.slice(start, end + 1), { status: 206, headers: out });
}

// Photos from the media bucket. Keys never change (a new upload gets a new key), thus a long cache is safe.
async function serveMedia(request: Request, env: Env, pathname: string): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405 });
  const object = await env.MEDIA.get(decodeURIComponent(pathname.slice('/media/'.length)));
  if (!object) return new Response('Not found', { status: 404 });

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('ETag', object.httpEtag);
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('X-Content-Type-Options', 'nosniff');
  if (request.headers.get('If-None-Match') === object.httpEtag) return new Response(null, { status: 304, headers });
  return new Response(request.method === 'HEAD' ? null : object.body, { headers });
}

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith('/video/')) return serveVideo(request, env);
    if (pathname.startsWith('/media/')) return serveMedia(request, env, pathname);
    if (pathname === '/api/genie/webhook' || pathname === '/api/genie/webhook/') return handleGenieWebhook(request);
    return handle(request, env, ctx);
  },

  async scheduled(_controller, _env, ctx) {
    ctx.waitUntil(expireCardOrders());
  },
} satisfies ExportedHandler<Env>;
