// Cloudflare Pages: every /api/... request comes here. The work is done in cloud/handler.js.
import handle from '../../cloud/handler.js';

export const onRequest = context => handle(context.request, context.env);
