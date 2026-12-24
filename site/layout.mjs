// The frame around every page, and the pieces pages share.
import { esc, fmtDate, time, num, placeUrl, BOROUGHS, list, lower } from './shared/format.mjs';
import { tile, chip } from './shared/place.mjs';
import { TINY } from './tiny.mjs';

/** Colours a page can stand on. The browser's own bars on a phone take the same one. */
const FIELDS = { taxi: '#ffc72e', mint: '#bfe6d4', amber: '#ffdb7a', coral: '#ffb79d', rose: '#ffb1aa', sky: '#b9e1f2', stone: '#dfe8e3' };

export function makeKit(ctx) {
  const { settings, base, siteUrl, assets, model, hidden } = ctx;
  const url = (path) => siteUrl + path;

  // Ads and sponsors --------------------------------------------------------
  const { adsenseClient, adsenseSlot, headHtml } = settings.ads;
  const validClient = /^ca-pub-\d{10,}$/.test(adsenseClient);
  const adHead = (validClient ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${esc(adsenseClient)}" crossorigin="anonymous"></script>\n` : '') + (headHtml || '');
  const ad = () => (validClient && adsenseSlot
    ? `<aside class="ad" aria-label="Advertisement"><p>Advertisement</p><ins class="adsbygoogle" style="display:block" data-ad-client="${esc(adsenseClient)}" data-ad-slot="${esc(adsenseSlot)}" data-ad-format="auto" data-full-width-responsive="true"></ins><script>(adsbygoogle=window.adsbygoogle||[]).push({})</script></aside>`
    : '');
  const sponsor = (where) => settings.sponsors
    .filter((s) => s.where === where && /^https?:\/\//.test(s.url || ''))
    .map((s) => `<aside class="sponsor" aria-label="Sponsor"><p class="small">Paid sponsor</p><p><a href="${esc(s.url)}" rel="sponsored noopener"><b>${esc(s.name)}</b></a> ${esc(s.text)}</p></aside>`)
    .join('');

  // Lists -------------------------------------------------------------------
  const href = (p) => placeUrl(base, p.id, p.slug, p.page);
  const where = (p) => `${p.addr ? `${esc(p.addr)}, ` : ''}${BOROUGHS[p.boro].name}`;
  /** Rows with a date, a restaurant, what was found, and the window/kitchen pair. */
  const rows = (items, { found, end = (x) => `${tile(x.p.win.g)}${chip(x.s ?? x.p.k?.s)}`, date = (x) => x.d, boro = true } = {}) => `<ul class="rows">${items.map((x) => `<li${boro ? ` data-b="${x.p.boro}"` : ''}><span class="d">${time(date(x))}</span><span class="who"><a href="${href(x.p)}">${esc(x.p.name)}</a><span class="small">${where(x.p)}</span></span><span class="why">${found ? found(x) : ''}</span><span class="end">${end(x)}</span></li>`).join('')}</ul>`;
  const shorts = (codes, max) => said([...new Set(codes.map((c) => model.codeInfo[c].s))], max);
  const said = (s, max = 3) => {
    return s.length ? esc(s.slice(0, max).map((t, i) => (i ? lower(t) : t)).join(', ')) + (s.length > max ? ` <span class="small">and ${s.length - max} more</span>` : '') : 'No violations listed';
  };
  const bars = (items, { max = 100, unit = '%', long = false } = {}) => `<ul class="bars${long ? ' long' : ''}">${items.map((x) => `<li><span class="l">${x.href ? `<a href="${x.href}">${esc(x.label)}</a>` : esc(x.label)}</span><span class="track"><i style="width:${Math.max(0.6, (x.value / max) * 100).toFixed(1)}%"></i></span><b>${x.text ?? `${x.value}${unit}`}</b></li>`).join('')}</ul>`;
  const crumbs = (items) => `<nav class="crumbs" aria-label="Breadcrumb"><a href="${base}">Home</a>${items.map(([t, p]) => (p ? ` <a href="${base}${p}">${esc(t)}</a>` : '')).join('')}</nav>`;
  const boroughFilter = (n) => (n > 12 ? `<div class="filter" data-filter hidden><button type="button" aria-pressed="true" data-b="">All</button>${BOROUGHS.map((b, i) => `<button type="button" aria-pressed="false" data-b="${i}">${b.name}</button>`).join('')}</div>` : '');

  const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="${base}img/icons.svg#${name}"/></svg>`;

  // Navigation ----------------------------------------------------------------
  const contact = settings.contactEmail;
  const nav = [['closures/', 'Closures'], ['pests/', 'Pests'], ['mismatched-grades/', 'Mismatched grades'], ['near-me/', 'Near me'], ['watchlist/', 'Watchlist']];
  // The same places as buttons at the bottom of a phone.
  const tabs = [['search/', 'Search', 'search'], ['near-me/', 'Near me', 'pin'], ['closures/', 'Closures', 'shutter'], ['pests/', 'Pests', 'mouse'], ['watchlist/', 'Watchlist', 'saved']];
  const foot = [
    ['Look up', [['search/', 'Search'], ['near-me/', 'Near me'], ...BOROUGHS.map((b) => [`${b.slug}/`, b.name]), ['cuisine/', 'By cuisine'], ['chain/', 'By chain']]],
    ['What’s new', [['closures/', 'Closures'], ['pests/', 'Pests'], ['mismatched-grades/', 'Mismatched grades'], ['perfect-scores/', 'Perfect scores'], ['highest-scores/', 'Highest points'], ['weekly/', 'Weekly reports'], ['numbers/', 'City numbers']]],
    ['Understand', [['how-grades-work/', 'How grades work'], ['violations/', 'Violations explained'], ['alerts/', 'Get alerts'], ['about/', 'About this site'], ['corrections/', 'Report a mistake'], ...(contact ? [['for-business/', 'For business'], ['advertise/', 'Advertise']] : []), ['privacy/', 'Privacy'], ['terms/', 'Terms']]],
  ];

  /** field: the colour the page stands on, see site/styles/1-base.css. art: a picture beside the title, see pages/art.mjs */
  function layout({ path, title, desc, body, hero = '', art = '', index = true, ld = [], script = '', og = 'home', plainTitle = false, search = true, extraHead = '', field = '' }) {
    const full = plainTitle ? title : `${title} | ${settings.name}`;
    const allow = index && !hidden;
    // The picture of the shop is the largest thing on its page, so the browser should start on it at once. Where one restaurant
    // is opened from the search, the shop is drawn later: that page gets ready for either kind.
    const g = /<div class="shop g-(\w)/.exec(hero)?.[1] || (script === 'place' ? 'A' : ''), still = `3d/shop-${g === 'X' ? 'shut' : 'closed'}`;
    // Until a picture is there, a tiny version of it stands in, right here in the page.
    const tiny = [...(script === 'place' ? ['shop-closed', 'shop-shut'] : g ? [still.slice(3)] : []), ...[...art.matchAll(/<div class="lot (down|up)"/g)].map((m, i) => `lot-${(i % 4) + 1}-${m[1] === 'down' ? 'shut' : 'open'}`)];
    const early = (g ? `<link rel="preload" as="image" type="image/webp" href="${base}${assets.stills[`${still}.webp`]}" media="(max-width:640px),(max-resolution:1.29dppx)"><link rel="preload" as="image" type="image/webp" href="${base}${assets.stills[`${still}-2x.webp`]}" media="(min-width:641px) and (min-resolution:1.3dppx)">\n` : '')
      + (tiny.length ? `<style>:root{${tiny.map((n) => `--${n}:url(data:image/webp;base64,${TINY[n]})`).join(';')}}</style>\n` : '');
    const blocks = [].concat(ld).map((o) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...o }).replace(/</g, '\\u003c')}</script>`).join('\n');
    return `<!doctype html>
<html lang="en" data-base="${base}" data-v="${assets.version}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(full)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url(path))}">
${allow ? '' : '<meta name="robots" content="noindex,follow">\n'}<meta name="theme-color" content="${FIELDS[field] || FIELDS.taxi}">
<meta property="og:type" content="website"><meta property="og:site_name" content="${esc(settings.name)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url(path))}"><meta property="og:image" content="${esc(url(`img/share-${og}.jpg`))}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${base}img/icon.svg" type="image/svg+xml"><link rel="icon" href="${base}img/icon-192.png" sizes="192x192"><link rel="apple-touch-icon" href="${base}img/icon-180.png">
<link rel="manifest" href="${base}site.webmanifest"><link rel="alternate" type="application/rss+xml" title="Closures" href="${base}feeds/closures.xml">
<style>@media (prefers-reduced-motion:no-preference){@view-transition{navigation:auto}}</style>
<link rel="preload" href="${base}fonts/source-sans.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="${base}fonts/archivo.woff2" as="font" type="font/woff2" crossorigin>
${early}<link rel="stylesheet" href="${base}${assets.css}">
${settings.googleSiteVerification ? `<meta name="google-site-verification" content="${esc(settings.googleSiteVerification)}">\n` : ''}${extraHead}${blocks}
${adHead}${/^[a-z0-9-]+$/.test(settings.goatcounter) ? `<script data-goatcounter="https://${settings.goatcounter}.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>` : ''}
</head>
<body${field ? ` class="f-${field}"` : ''}>
<a class="skip" href="#main">Skip to content</a>
<header class="top"><div class="topbar">
<a class="brand" href="${base}"><svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="7" fill="#0b4f3e"/><rect x="5" y="6" width="14" height="28" fill="#cfe8dd"/><rect x="8" y="12" width="8" height="11" fill="#fff"/><path d="M21 6h14v26l-2.3 2-2.4-2-2.3 2-2.3-2-2.4 2-2.3-2z" fill="#fff"/><path d="M24 12h8M24 17h8M24 22h5" stroke="#b3141f" stroke-width="2"/></svg>${esc(settings.name)}</a>
<nav aria-label="Main">${nav.map(([p, t]) => `<a href="${base}${p}"${path === p ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>
${search ? `<form class="mini" action="${base}search/" role="search"><input type="search" name="q" placeholder="Search" aria-label="Search restaurants" autocomplete="off" data-suggest></form>` : ''}
</div></header>
<main id="main">
${hero ? `<div class="front"><div class="wrap${art ? ' with-art' : ''}">${art ? `<div>${hero}</div><div class="art" aria-hidden="true">${art}</div>` : hero}</div></div>\n` : ''}<div class="wrap">
${body}
</div></main>
<footer><div class="wrap">
<div class="foot">${foot.map(([h, links]) => `<nav aria-label="${h}"><h2>${h}</h2><ul>${links.map(([p, t]) => `<li><a href="${base}${p}">${t}</a></li>`).join('')}</ul></nav>`).join('')}</div>
<p>${esc(settings.name)} is an independent site. It is not run by, or connected to, the City of New York. Records come from the NYC Health Department through <a href="https://data.cityofnewyork.us/Health/DOHMH-New-York-City-Restaurant-Inspection-Results/43nn-pn8j" rel="noopener">NYC Open Data</a>.</p>
<p>Updated ${fmtDate(model.today)}. Latest inspection in the city’s records: ${fmtDate(model.through)}.</p>
</div></footer>
<nav class="tabs" aria-label="Main places">${tabs.map(([p, t, i]) => `<a href="${base}${p}"${path === p ? ' aria-current="page"' : ''}>${icon(i)}${t}</a>`).join('')}</nav>
<script type="module" src="${base}${assets.app}"></script>
${script ? `<script type="module" src="${base}${assets[script]}"></script>\n` : ''}</body>
</html>
`;
  }

  return { ...ctx, layout, icon, ad, sponsor, rows, shorts, said, bars, crumbs, boroughFilter, href, where, url, num, contact, list };
}
