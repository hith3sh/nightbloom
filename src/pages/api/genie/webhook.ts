// POST /api/genie/webhook/. In production src/worker.ts answers this path before Astro.
// This endpoint is for `astro dev`, where the custom Worker entry does not run.
import type { APIRoute } from 'astro';
import { handleGenieWebhook } from '../../../lib/payments';

export const POST: APIRoute = ({ request }) => handleGenieWebhook(request);
