// Made-up restaurants in the exact shape the city's service returns, so the
// whole job can be tested without the internet.

export const TODAY = '2026-12-22';
const TEXT = {
  '04L': ["Evidence of mice or live mice in establishment's food or non-food areas.", 'Critical'],
  '04K': ["Evidence of rats or live rats in establishment's food or non-food areas.", 'Critical'],
  '02G': ['Cold TCS food item held above 41 °F; smoked or processed fish held above 38 °F.', 'Critical'],
  '10F': ['Non-food contact surface or equipment made of unacceptable material, not kept clean, or not properly sealed.', 'Not Critical'],
  '08A': ['Establishment is not free of harborage or conditions conducive to rodents, insects or other pests.', 'Not Critical'],
  '28-06': ['Contract with a pest management professional not in place. Record of extermination activities not kept on premises.', 'Not Critical'],
  // An old row filed under the rats code with the wording of another rule. Real ones exist.
  '04K*': ['Appropriately scaled metal stem-type thermometer not provided or used to evaluate temperatures.', 'Critical'],
  '99Z': ['A brand new rule nobody has explained yet. It has a second sentence.', 'Not Critical'],
};
const SHUT = 'Establishment Closed by DOHMH. Violations were cited in the following area(s) and those requiring immediate action were addressed.';
const OPEN = 'Establishment re-opened by DOHMH.';
const CITED = 'Violations were cited in the following area(s).';
const NONE = 'No violations were recorded at the time of this inspection.';

let next = 50100000;
/** visits: [date, type, score, grade, codes, action?] */
export function place(name, visits, extra = {}) {
  const base = { camis: String(next++), dba: name, boro: 'Brooklyn', building: '12', street: 'WEST   79 STREET', zipcode: '11211', phone: '7185550100', cuisine_description: 'Pizza', latitude: '40.7144', longitude: '-73.9565', ...extra };
  if (!visits.length) return [{ ...base, inspection_date: '1900-01-01T00:00:00.000', critical_flag: 'Not Applicable' }];
  return visits.flatMap(([d, type, score, grade, codes, action]) => (codes.length ? codes : [null]).map((c) => ({
    ...base, inspection_date: `${d}T00:00:00.000`, inspection_type: type, action: action || (codes.length ? CITED : NONE),
    ...(score == null ? {} : { score: String(score) }), ...(grade ? { grade } : {}),
    ...(c ? { violation_code: c.slice(0, 5).replace('*', ''), violation_description: TEXT[c][0], critical_flag: TEXT[c][1] } : { critical_flag: 'Not Applicable' }),
  })));
}
export const FIRST = 'Cycle Inspection / Initial Inspection';
export const AGAIN = 'Cycle Inspection / Re-inspection';
export const REOPEN = 'Cycle Inspection / Reopening Inspection';
export const PAPER = 'Administrative Miscellaneous / Initial Inspection';
export { SHUT, OPEN };

export function fixture() {
  next = 50100000;
  const rows = [
    ...place("GAP'S GRILL", [['2025-06-01', FIRST, 7, 'A', ['10F']], ['2026-12-10', FIRST, 41, 'N', ['04L', '02G', '10F']]]),
    ...place('SHUT & CO', [['2025-05-01', FIRST, 10, 'A', ['10F']], ['2026-12-17', FIRST, 60, '', ['04K', '02G'], SHUT]]),
    ...place('BACK AGAIN CAFÉ', [['2026-12-08', FIRST, 45, '', ['04L', '08A'], SHUT], ['2026-12-11', REOPEN, 3, 'P', ['10F'], OPEN]]),
    ...place('EL TORO <script>alert(1)</script>', [['2025-02-01', FIRST, 22, '', ['04L']], ['2025-03-01', AGAIN, 18, 'B', ['04L', '08A']], ['2026-01-10', FIRST, 12, 'A', ['04L']]]),
    ...place('BRAND NEW PLACE', []),
    ...place('CLEAN PLATE BISTRO', [['2025-11-01', FIRST, 5, 'A', ['10F']], ['2026-12-15', FIRST, 0, 'A', []]], { latitude: '40.7150', longitude: '-73.9570' }),
    ...place('NO RATS HERE', [['2026-12-14', FIRST, 8, 'A', ['04K*']]], { latitude: '0', longitude: '0', building: undefined, street: undefined }),
    ...place('NO CONTRACT DINER', [['2026-12-16', FIRST, 20, 'N', ['28-06', '99Z']]]),
    // Combinations found in the live records.
    ...place('ODD GRADE CAFE', [['2026-09-28', AGAIN, 40, 'B', ['04L', '02G']]]),
    ...place('LOW BUT UNGRADED', [['2026-05-15', FIRST, 4, 'N', ['10F']]]),
    ...place('OPEN AGAIN GRILL', [['2025-04-01', FIRST, 9, 'A', ['10F']], ['2026-12-09', REOPEN, 0, 'Z', [], OPEN]]),
    ...place('TWO FORMS PIZZA', [['2026-10-07', PAPER, null, '', ['99Z'], SHUT], ['2026-10-07', FIRST, 50, '', ['04K', '02G'], SHUT], ['2026-10-12', REOPEN, 2, 'Z', ['10F'], OPEN]]),
    ...place('RATS THEN MICE', [['2026-12-01', FIRST, 35, 'N', ['04K']], ['2026-12-15', AGAIN, 20, 'Z', ['04L']]]),
  ];
  // Enough ordinary places for area, cuisine and chain pages to appear.
  const boros = [['Manhattan', '10003', 40.7318, -73.9892], ['Bronx', '10458', 40.8627, -73.8881], ['Queens', '11354', 40.7685, -73.8277], ['Staten Island', '10301', 40.6313, -74.0926]];
  for (let i = 0; i < 120; i++) {
    const [boro, zipcode, lat, lng] = boros[i % 4];
    rows.push(...place(i % 6 ? `ORDINARY KITCHEN ${i}` : `DUNKIN #${i}`, [
      [`2025-0${1 + (i % 9)}-11`, FIRST, i % 14, 'A', ['10F']],
      [`2026-${i % 2 ? '10' : '12'}-0${1 + (i % 9)}`, FIRST, (i * 7) % 40, (i * 7) % 40 < 14 ? 'A' : 'N', i % 3 ? ['08A', '10F'] : ['04L', '10F']],
    ], { boro, zipcode, latitude: String(lat + i * 1e-4), longitude: String(lng + i * 1e-4) }));
  }
  const zipNames = { 11211: { n: ['Williamsburg (North)', 'Williamsburg (South)'], b: 'Brooklyn' }, 10003: { n: ['East Village', 'Gramercy'], b: 'Manhattan' } };
  return { rows, zipNames, meta: { expected: rows.length } };
}
