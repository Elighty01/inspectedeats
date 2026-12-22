// The city writes everything in capitals: "JOE'S PIZZA", "WEST   79 STREET".
// These helpers turn that into normal writing.

const SMALL = new Set(['of', 'the', 'and', 'at', 'in', 'on', 'by', 'for', 'a', 'an', 'to', 'de', 'la', 'el', 'las', 'los', 'del', 'du', 'di', 'da', 'y', 'n', 'with', 'or', 'from']);
const KEEP = new Set(['NYC', 'NY', 'USA', 'US', 'BBQ', 'BK', 'II', 'III', 'IV', 'VI', 'VII', 'VIII', 'IX', 'JFK', 'LGA', 'KFC', 'IHOP', 'TGI', 'NYU', 'CUNY', 'FDR', 'LIC', 'YMCA', 'AMC', 'UN', 'BLT', 'TLC', 'VIP', 'NBA', 'NFL', 'MLB', 'UFC', 'PJ', 'JJ', 'TJ', 'BJ', 'AJ', 'DJ', 'MTA', 'NYPD', 'FDNY', 'UPS', 'HBO', 'CBS', 'NBC', 'ABC', 'IKEA', 'LLC', 'XO', 'AKA', 'DBA', 'YWCA', 'ESPN', 'SVA', 'MSG', 'MOMA', 'BAM']);
const TITLE = new Set(['ST', 'MR', 'MRS', 'MS', 'DR', 'JR', 'SR', 'MT', 'FT', 'NTH', 'BLVD', 'PKWY', 'HWY', 'SQ', 'CT', 'LN', 'TH', 'ND', 'RD', 'BY', 'MY', 'TRY', 'FLY', 'DRY', 'FRY', 'SKY', 'SHY', 'WHY', 'GYM', 'PH']);

function word(w, first) {
  if (!w) return w;
  const upper = w.toUpperCase();
  const bare = upper.replace(/[^A-Z]/g, '');
  if (KEEP.has(upper)) return upper;
  if (/\d/.test(w)) return /^\d+(ST|ND|RD|TH)$/i.test(w) ? w.toLowerCase() : upper;
  if (!first && SMALL.has(w.toLowerCase())) return w.toLowerCase();
  // Letters with no vowel are usually initials: HK, MK, BBQ.
  if (bare.length >= 2 && bare.length <= 3 && !/[AEIOUY'’]/.test(upper) && !TITLE.has(bare)) return upper;
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
  const mc = /^MC([A-Z]{3,}.*)$/.exec(upper);
  if (mc) return 'Mc' + cap(mc[1]);
  const pre = /^([ODLN])(['’])([A-ZÀ-Þ]{2,}.*)$/.exec(upper);
  if (pre) return pre[1] + pre[2] + cap(pre[3]);
  return cap(w);
}

/** Repairs text that was saved with the wrong character set, such as "CafÃ©". */
export function repair(text) {
  if (!/[ÃÂâ]/.test(text)) return text;
  try {
    const fixed = Buffer.from(text, 'latin1').toString('utf8');
    return fixed.includes('\uFFFD') ? text : fixed;
  } catch {
    return text;
  }
}

export function clean(text) {
  return repair(String(text ?? ''))
    .replace(/&amp;/gi, '&')
    .replace(/&apos;|&#39;|`/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/[\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function titleCase(text) {
  let first = true;
  return clean(text).replace(/[^\s\-/&(),."+@#!:;]+/g, (w) => {
    const out = word(w, first);
    first = false;
    return out;
  });
}

const TYPES = 'STREET|AVENUE|ROAD|PLACE|DRIVE|LANE|COURT|TERRACE|BOULEVARD|ST|AVE|RD|PL';
const ordinal = (n) => {
  const t = n % 100;
  if (t > 10 && t < 14) return n + 'th';
  return n + (['th', 'st', 'nd', 'rd'][n % 10] || 'th');
};
/** "WEST   79 STREET" -> "West 79th Street" */
export function street(text) {
  const s = clean(text).toUpperCase().replace(new RegExp(`\\b(\\d+)\\s+(?=(?:${TYPES})\\b)`, 'g'), (_, n) => ordinal(Number(n)).toUpperCase() + ' ');
  return titleCase(s).replace(/\b(Avenue) ([a-z])\b/g, (_, a, l) => `${a} ${l.toUpperCase()}`);
}

export function address(building, streetName) {
  const b = clean(building).replace(/^0+$/, '').replace(/^NKA$|^N\/?A$/i, '');
  return `${b ? b.toUpperCase() + ' ' : ''}${street(streetName)}`.trim();
}

export function slugify(text, max = 60) {
  const s = String(text)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return (s.length > max ? s.slice(0, max).replace(/-[^-]*$/, '') : s) || 'restaurant';
}
