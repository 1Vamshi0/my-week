/* Supabase, server side only (service role key never reaches the browser). */
import { createClient } from '@supabase/supabase-js';

let client;
export function db() {
  if (!client) client = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  return client;
}

export function check({ data, error }) {
  if (error) throw new Error('Database: ' + error.message);
  return data;
}
