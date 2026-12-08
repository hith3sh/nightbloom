import { defineMiddleware } from 'astro:middleware';
import { getAdmin } from './lib/auth';
import { loadSite } from './lib/site';

// All pages below /admin/ need a login. The login page itself is open.
export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname } = context.url;
  if (!pathname.startsWith('/admin')) {
    // An admin can see the draft content of the website with ?preview=1.
    const preview = context.url.searchParams.has('preview') && (await getAdmin(context.cookies)) !== null;
    context.locals.site = await loadSite(preview);
    const response = await next();
    if (preview) response.headers.set('Cache-Control', 'no-store');
    return response;
  }

  const admin = await getAdmin(context.cookies);
  context.locals.admin = admin;

  const isLogin = pathname === '/admin/login/' || pathname === '/admin/login';
  if (!admin && !isLogin) {
    if (context.request.method !== 'GET') return new Response('Sign in first.', { status: 401 });
    return context.redirect(`/admin/login/?next=${encodeURIComponent(pathname)}`);
  }

  const response = await next();
  response.headers.set('Cache-Control', 'no-store');
  response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('Referrer-Policy', 'same-origin');
  return response;
});
