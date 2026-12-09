/* GET /api/data : saved weeks and open assignments, from the database. No Gmail call. */
import { handler } from '../lib/http.js';
import { snapshot } from '../lib/sync.js';

export default handler(async () => snapshot());
