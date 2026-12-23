// Downloads every New York City restaurant inspection record from the city's
// open data service. No account is needed.

export const DATASET = 'https://data.cityofnewyork.us/resource/43nn-pn8j.json';
const FIELDS = [
  'camis', 'dba', 'boro', 'building', 'street', 'zipcode', 'phone', 'cuisine_description',
  'inspection_date', 'action', 'violation_code', 'violation_description', 'critical_flag', 'score', 'grade',
  'inspection_type', 'latitude', 'longitude',
].join(',');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** One request, retried with growing pauses. The city's service is sometimes busy. */
export async function getJson(url, { token, tries = 6, log = console.log, pause = 4000 } = {}) {
  let last;
  for (let i = 1; i <= tries; i++) {
    try {
      const res = await fetch(url, {
        headers: { Accept: 'application/json', 'User-Agent': 'inspected-eats-bot', ...(token ? { 'X-App-Token': token } : {}) },
        signal: AbortSignal.timeout(180000),
      });
      if (res.ok) return await res.json();
      last = new Error(`The city's data service answered ${res.status}`);
      // 4xx other than "slow down" means the question itself is wrong: no point repeating it.
      if (res.status >= 400 && res.status < 500 && ![403, 408, 429].includes(res.status)) throw Object.assign(last, { final: true, status: res.status });
    } catch (e) {
      last = e;
      if (e.final) throw e;
    }
    if (i < tries) {
      const ms = pause * 2 ** (i - 1);
      log(`  try ${i} failed (${last.message}); trying again in ${Math.round(ms / 1000)}s`);
      await wait(ms);
    }
  }
  throw last;
}

const query = (params) => `${DATASET}?${new URLSearchParams(params)}`;

export async function fetchAll({ token = '', pageSize = 50000, log = console.log, get = getJson } = {}) {
  const [meta] = await get(query({
    $select: 'count(*) as rows,count(distinct camis) as places,max(inspection_date) as latest,max(record_date) as recorded',
  }), { token, log });
  const expected = Number(meta.rows);
  log(`City records: ${expected.toLocaleString('en-US')} rows, latest inspection ${String(meta.latest).slice(0, 10)}`);

  const rows = [];
  const once = new Map(); // the same few hundred sentences repeat on every row; keep one copy of each
  for (let offset = 0; offset < expected + pageSize; offset += pageSize) {
    const page = await get(query({ $select: FIELDS, $order: ':id', $limit: String(pageSize), $offset: String(offset) }), { token, log });
    for (const r of page) {
      const text = r.violation_description;
      if (text) { if (!once.has(text)) once.set(text, text); r.violation_description = once.get(text); }
      rows.push(r);
    }
    log(`  received ${rows.length.toLocaleString('en-US')} of ${expected.toLocaleString('en-US')}`);
    if (page.length < pageSize) break;
  }
  return { rows, meta: { expected, places: Number(meta.places), latest: String(meta.latest).slice(0, 10), recorded: String(meta.recorded).slice(0, 10) } };
}
