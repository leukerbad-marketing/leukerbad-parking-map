// Public browser configuration. Never add a secret/service-role key.
export const config = Object.freeze({
  supabaseUrl: 'https://tcgurrbcosrvsmaolfru.supabase.co',
  publishableKey: 'sb_publishable_HU0oH2hteLOhFcVYnjmDKQ_c7FExuX2',
  refreshMs: 30 * 60 * 1000,
  timeoutMs: 15000,
  timeZone: 'Europe/Zurich',
  tileUrl: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  tileAttribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
});
