export const tableColumns = Object.freeze({
  parking_information: 'place_id,name,alternative_names,latitude,longitude,google_maps_url,capacity_spaces_total,max_duration_status,max_duration_h,updated_at',
  parking_areas: 'area_id,place_id,area_name,parking_type,height_limit_status,height_limit_m,capacity,ev_charging,coach_suitable,updated_at',
  parking_prices: 'place_id,duration_value,duration_unit,season,price_chf,tariff_label,tariff_conditions,updated_at',
  parking_payment_types: 'place_id,payment_type,accepted,payment_details,updated_at',
});
const order = { parking_information: 'place_id', parking_areas: 'area_id', parking_prices: 'place_id,duration_value,duration_unit,season', parking_payment_types: 'place_id,payment_type' };

export async function readTable(table, config, fetcher = fetch) {
  const rows = [];
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.timeoutMs);
  try {
    for (let offset = 0; offset < 10000; offset += 500) {
      const url = new URL(`/rest/v1/${table}`, config.supabaseUrl);
      url.search = new URLSearchParams({ select: tableColumns[table], order: order[table], limit: 500, offset });
      const response = await fetcher(url, { headers: { apikey: config.publishableKey }, cache: 'no-store', signal: controller.signal });
      if (!response.ok) throw new Error(`${table}: HTTP ${response.status}`);
      const batch = await response.json();
      if (!Array.isArray(batch) || batch.some(r => !r || typeof r !== 'object' || !Number.isInteger(Number(r.place_id)))) throw new Error(`Invalid ${table} response`);
      rows.push(...batch);
      if (batch.length < 500) return rows;
    }
    throw new Error('Too many parking records');
  } finally { clearTimeout(timeout); }
}

export function coordinates(place) {
  // Null/blank numeric fields must not turn into [0, 0].
  if ([place.latitude, place.longitude].some(v => v == null || v === '' || typeof v === 'boolean')) return null;
  const lat = Number(place.latitude), lng = Number(place.longitude);
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 ? [lat, lng] : null;
}

export function joinParking(places, areas, prices, payments) {
  const index = rows => {
    const map = new Map();
    for (const row of rows) { const id = Number(row.place_id); if (!map.has(id)) map.set(id, []); map.get(id).push(row); }
    return map;
  };
  const a = index(areas), p = index(prices), m = index(payments);
  return places.map(place => ({ ...place, place_id: Number(place.place_id), areas: a.get(Number(place.place_id)) || [], prices: p.get(Number(place.place_id)) || [], payments: m.get(Number(place.place_id)) || [] }));
}

export function matches(place, query, filter) {
  const words = [place.name, ...(Array.isArray(place.alternative_names) ? place.alternative_names : [])].join(' ').toLocaleLowerCase('de-CH');
  return words.includes(query.trim().toLocaleLowerCase('de-CH')) && (filter === 'all' || (filter === 'ev' && place.areas.some(a => a.ev_charging === true)) || (filter === 'indoor' && place.areas.some(a => a.parking_type === 'indoor')));
}

export function coordinateGroups(places) {
  const groups = new Map();
  for (const place of places) {
    const point = coordinates(place);
    if (!point) continue;
    const key = point.join(',');
    if (!groups.has(key)) groups.set(key, { point, places: [] });
    groups.get(key).places.push(place);
  }
  return [...groups.values()];
}

export function safeDirections(place) {
  try { const u = new URL(place.google_maps_url); if (u.protocol === 'https:' && !u.username && !u.password) return u.href; } catch {}
  const point = coordinates(place);
  return point ? `https://www.google.com/maps/dir/?api=1&destination=${point.join(',')}` : null;
}

const money = new Intl.NumberFormat('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const units = { hour: ['Stunde', 'Stunden'], day: ['Tag', 'Tage'], week: ['Woche', 'Wochen'], month: ['Monat', 'Monate'], year: ['Jahr', 'Jahre'] };
export const seasons = { year_round: 'Ganzjährig', winter: 'Winter', summer: 'Sommer', off_season: 'Nebensaison', unknown: 'Saison nicht bestätigt' };
export const paymentLabels = { coins: 'Münzen', bank_notes: 'Banknoten', credit_card: 'Kreditkarte', easypark: 'EasyPark', twint: 'TWINT' };
export function tariffText(row) {
  const amount = row.price_chf == null || row.price_chf === '' ? NaN : Number(row.price_chf);
  const duration = Number(row.duration_value);
  const unit = units[row.duration_unit];
  const label = row.tariff_label === 'Free summer parking' ? 'Kostenloses Parkieren im Sommer' : row.tariff_label;
  if (!Number.isFinite(amount)) return label || 'Preis nicht erfasst';
  // Preserve the overall free-summer label instead of implying only one free hour.
  if (amount === 0 && label) return `${label} · CHF ${money.format(amount)}`;
  return `CHF ${money.format(amount)}${unit && Number.isFinite(duration) ? ` / ${duration} ${unit[duration === 1 ? 0 : 1]}` : ''}${label ? ` · ${label}` : ''}`;
}
export function conditionsText(text) {
  return text === 'Summer parking is free. Maximum stay unconfirmed.' ? 'Parkieren im Sommer kostenlos. Maximale Parkdauer nicht bestätigt.' : text;
}
export function clearance(area) {
  if (area.height_limit_status === 'no_posted_limit') return 'Keine ausgeschilderte Höhenbegrenzung';
  if (area.height_limit_status === 'posted_limit' && area.height_limit_m != null && area.height_limit_m !== '' && Number.isFinite(Number(area.height_limit_m))) return `Höhenbegrenzung: ${new Intl.NumberFormat('de-CH', { minimumFractionDigits: 2 }).format(Number(area.height_limit_m))} m`;
  return 'Durchfahrtshöhe nicht bestätigt';
}
