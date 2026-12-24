import { cricket } from './cricket.js';
// Worker entry: /nepse/* serves ShareHub's share-issue data; everything else goes to
// reels.js (Break time), which passes the rest on to PrazBot (index.js).
import reels from './reels.js';
import { handleNepse } from './nepse.js';
export { admin } from './reels.js';

export default {
  async fetch(request, env, ctx) {
    if (new URL(request.url).pathname === '/cricket/daily') return cricket(request, env);
    if (new URL(request.url).pathname.startsWith('/nepse/')) return handleNepse(request, ctx);
    return reels.fetch(request, env, ctx);
  }
};
