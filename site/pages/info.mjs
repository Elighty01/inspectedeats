// Tools, guides, and the pages about the site itself.
import { esc, num, fmtDate, addDays, fmtSpan, BOROUGHS, phone, plural, time } from '../shared/format.mjs';
import { PESTS } from '../../bot/violations.mjs';
import { explainer } from './explain.mjs';
import { stairs } from '../shared/shop.mjs';
import { orders } from './art.mjs';

const OFFICIAL = {
  grade: 'https://www.nyc.gov/assets/doh/downloads/pdf/rii/how-we-score-grade.pdf',
  cycle: 'https://home4.nyc.gov/assets/doh/downloads/pdf/rii/inspection-cycle-overview.pdf',
  rules: 'https://codelibrary.amlegal.com/codes/newyorkcity/latest/NYCrules/0-0-0-43567',
  data: 'https://data.cityofnewyork.us/Health/DOHMH-New-York-City-Restaurant-Inspection-Results/43nn-pn8j',
};
const prose = (html) => `<div class="prose">${html}</div>`;

export function tools(kit) {
  const { crumbs, base } = kit;
  const needsJs = '<noscript><p>This page needs JavaScript. You can still browse by <a href="' + base + 'closures/">recent closures</a> or borough.</p></noscript>';
  return [{
    path: 'search/', script: 'search', field: 'sky', index: false, search: false, og: 'home', title: 'Search restaurants', desc: 'Search every New York City restaurant inspection record.',
    hero: `${crumbs([])}<h1>Find a restaurant</h1><form class="find" id="find" role="search"><input type="search" id="q" name="q" placeholder="Restaurant, area or ZIP" aria-label="Search by restaurant, neighborhood or ZIP" autocomplete="off"><button class="btn">Search</button></form>`,
    body: `<div id="out" aria-live="polite"><p>Type at least two letters of a restaurant’s name. Add part of the street to narrow it down, for example “joes pizza carmine”.</p></div>${needsJs}`,
  }, {
    path: 'near-me/', script: 'near', og: 'home', field: 'sky', title: 'Restaurant inspections near me in NYC', desc: 'See health inspection results for the New York City restaurants closest to you, sorted by distance or by score.',
    hero: `${crumbs([])}<h1>Restaurants near you</h1><p class="lead">See the closest kitchens and what the inspector found.</p><p class="acts"><button class="btn" id="go" type="button">Use my location</button></p>`,
    body: `<div id="out" aria-live="polite"><p>Your exact location stays on your device. Your browser uses it to work out which restaurants are closest.</p></div>${needsJs}`,
  }, {
    path: 'watchlist/', script: 'watch', index: false, og: 'home', title: 'My watchlist', desc: 'Restaurants you are keeping an eye on.',
    hero: `${crumbs([])}<h1>My watchlist</h1><p class="lead">Places you saved, with anything new since your last visit.</p>`,
    body: `<div id="out" aria-live="polite"><p>Loading your list.</p></div>${needsJs}`,
  }, {
    path: 'r/', script: 'place', field: 'stone', index: false, og: 'record', title: 'Restaurant record', desc: 'Health inspection record for a New York City restaurant.',
    hero: `<div id="hero"><h1>Opening the record</h1></div>`, body: `<div id="out"></div>${needsJs}`,
  }];
}

export function guides(kit) {
  const { crumbs, base, model: m, settings, url } = kit;
  const feeds = [['closures', 'All closures'], ...BOROUGHS.map((b) => [`closures-${b.slug}`, `Closures in ${b.the || b.name}`]), ['pests', 'Pest citations'], ['mismatched-grades', 'Mismatched grades'], ['weekly', 'Weekly reports']];
  const tg = /^[A-Za-z0-9_]{4,}$/.test(settings.telegramChannel) ? settings.telegramChannel : '';
  const mail = /^https:\/\//.test(settings.newsletterUrl) ? settings.newsletterUrl : '';
  return [{
    path: 'how-grades-work/', og: 'gap', title: 'How NYC restaurant grades work',
    desc: 'What A, B, C and Grade Pending mean, why an A can stay in the window after a bad inspection, and how often New York City inspects each restaurant.',
    art: orders([['0 to 13', 'points is an A', 'A'], ['14 to 27', 'points is a B', 'B'], ['28 up', 'points is a C', 'C']]),
    hero: `${crumbs([])}<h1>How New York’s restaurant grades work</h1><p class="lead">Fewer points is better. The letter in the window can lag behind the kitchen by ${m.wait && m.wait.median < 45 ? 'weeks' : 'months'}.</p>`, script: 'try',
    body: explainer(kit) + prose(`<h2>Points become letters</h2>
<p>Inspectors arrive without warning and add points for each violation, with more points for more serious ones. The typical score at a latest inspection is ${m.totals.median}.</p>
${stairs(m.totals.median ?? 0)}
<h2>One round, two visits</h2>
<ol class="steps"><li><b>First visit.</b> Under 14 points earns an A right away. With 14 or more, the restaurant gets a score but no new grade, and the card from the last round stays in the window.</li>
<li><b>Return visit.</b> The city comes back unannounced, no sooner than a week later. This score sets the grade.</li>
<li><b>Hearing.</b> A restaurant that gets a B or C may post “Grade Pending” instead of the letter until it has had a chance to contest the violations at a hearing.</li></ol>
${m.wait ? `<h2>How long the old card really stays up</h2>
<p>The city’s guide says the return visit typically comes within a month. Its records show ${m.wait.median > 30 ? 'a longer wait' : 'about that'}: half of the restaurants waited ${num(m.wait.median)} days or more, and ${Math.round(m.wait.month * 100)}% were visited again within 30 days. That counts ${num(m.wait.n)} first visits of 14 points or more, from ${fmtDate(m.wait.from)} to ${fmtDate(m.wait.to)}.</p>` : ''}
<p>That gap between the two visits is why ${num(m.stillA.filter((p) => p.win.g === 'A' && p.k.s >= 28).length)} restaurants <a href="${base}mismatched-grades/">show an A today after a visit in the C range</a>.</p>
<h2>How often the city comes back</h2>
<p>It depends on the last round. After a first visit under 14 points, the city plans the next round in 11 to 13 months. Otherwise the higher score of the two visits decides: 14 to 27 points means 5 to 7 months, and 28 or more means 3 to 5 months.</p>
<h2>When the city shuts a restaurant</h2>
<p>If a problem is an immediate danger to health and can’t be fixed on the spot, the inspector can close the restaurant. It reopens after a follow-up visit confirms the fix, usually with “Grade Pending” in the window. <a href="${base}closures/">See recent closures</a></p>
<h2>What a grade can’t tell you</h2>
<p>An inspection is one visit on one day. A kitchen can slip the day after an A, or clean up the day after a closure. Look at the history: problems that keep coming back say more than any single score.</p>
<p class="small">Sources: the Health Department’s <a href="${OFFICIAL.grade}" rel="noopener">guide to scoring and grading</a>, its <a href="${OFFICIAL.cycle}" rel="noopener">inspection cycle overview</a>, and the <a href="${OFFICIAL.rules}" rel="noopener">city rule on posting grades</a>.</p>`),
  }, {
    path: 'alerts/', og: 'closed', title: 'Alerts for NYC restaurant closures and inspections',
    desc: 'Follow New York City restaurant closures, pest citations and mismatched grades by feed, or keep a watchlist of your own places.',
    hero: `${crumbs([])}<h1>Get alerts</h1><p class="lead">Follow your own places, or everything that happens in a borough.</p>`,
    body: prose(`<h2>Your own places</h2><p>Press “Add to watchlist” on any restaurant. The list is kept on your device, with no account, and marks every place that has a new inspection since you last looked.</p><p><a class="btn" href="${base}watchlist/">Open my watchlist</a></p>
${tg ? `<h2>Telegram</h2><p>New closures, posted as soon as they appear in the city’s records.</p><p><a class="btn" href="https://t.me/${tg}" rel="noopener">Join @${tg}</a></p>` : ''}
${mail ? `<h2>Email</h2><p>One email a week with every closure and the highest scores.</p><p><a class="btn" href="${esc(mail)}" rel="noopener">Sign up for the weekly email</a></p>` : ''}
<h2>Feeds</h2><p>Paste any of these addresses into a feed reader such as Feedly, or an app like Slack, to get each new item.</p>
<ul class="feeds">${feeds.map(([f, t]) => `<li><a href="${base}feeds/${f}.xml">${t}</a><code>${esc(url(`feeds/${f}.xml`))}</code></li>`).join('')}</ul>`),
  }];
}

export function about(kit) {
  const { crumbs, base, model: m, settings, contact, repo } = kit;
  const mailto = contact ? `<a href="mailto:${esc(contact)}">${esc(contact)}</a>` : '';
  const issue = repo ? `<a href="https://github.com/${esc(repo)}/issues/new" rel="noopener">open a report on our project page</a>` : '';
  const ads = !!(settings.ads.adsenseClient || settings.ads.headHtml);
  const pages = [{
    path: 'about/', og: 'home', title: 'About this site', desc: `How ${settings.name} gets New York City restaurant inspection records, what it changes, and what to keep in mind.`,
    hero: `${crumbs([])}<h1>About ${esc(settings.name)}</h1><p class="lead">An independent site that makes New York City’s inspection records easy to read.</p>`,
    body: prose(`<h2>How it works</h2><p>A program downloads the city’s full set of restaurant inspection records every day, checks that they are complete, and rebuilds every page. Before the new pages go online, it tests every link and compares 60 restaurant pages with the city’s own record. If something looks wrong, it stops and yesterday’s pages stay up.</p>
<p>No person edits the scores. Restaurants can’t pay to change, hide or remove a record.</p>
<h2>What we change</h2><ul><li>Names and addresses are written normally. The city stores them in capitals.</li><li>Violation codes are explained in plain English. The city’s code is always shown so you can check it.</li><li>We work out what the card in the window should say from the city’s own rules on grading, closures and reopening.</li></ul>
<h2>What to keep in mind</h2><ul><li>Inspections usually appear a few days after they happen. The latest one here is from ${fmtDate(m.through)}.</li><li>The city’s records cover restaurants that are still active and about three years of visits. A restaurant that shut for good drops off the list.</li><li>${num(m.totals.waiting)} restaurants on the city’s list have no inspection yet, so they don’t have a page.</li><li>A restaurant can challenge violations at a hearing, and the city may change its record afterwards.</li></ul>
<h2>Where the records come from</h2><p>The New York City Department of Health and Mental Hygiene publishes them on <a href="${OFFICIAL.data}" rel="noopener">NYC Open Data</a>. This site is not run by, or connected to, the city.</p>
<p>Seen something wrong? <a href="${base}corrections/">Report a mistake</a>.${contact ? ` For anything else, write to ${mailto}.` : ''}</p>`),
  }, {
    path: 'corrections/', og: 'home', title: 'Report a mistake', desc: 'How to correct a restaurant inspection record, whether the mistake is ours or the city’s.',
    hero: `${crumbs([])}<h1>Report a mistake</h1><p class="lead">It depends on whose record is wrong.</p>`,
    body: prose(`<h2>This page doesn’t match the city’s record</h2><p>That is our mistake and we want to fix it. Every restaurant page links to the city’s own record so you can compare. ${contact ? `Email ${mailto}` : issue ? `Please ${issue}` : 'Tell us'} with the restaurant’s name and what is different.</p>
<h2>The city’s record is wrong or out of date</h2><p>We show what the Health Department publishes, so the fix has to start there. Call 311 (or 212-639-9675 from outside the city) and ask about a restaurant inspection. Once the city updates its record, this site picks it up at the next daily update.</p>
<h2>You own the restaurant</h2><p>If you have been inspected again since the date shown, wait a few days for the city to publish the new visit. We don’t remove accurate records, and we don’t take payment to change them.</p>`),
  }, {
    path: 'privacy/', og: 'home', title: 'Privacy', desc: `What ${settings.name} does and doesn’t collect.`,
    hero: `${crumbs([])}<h1>Privacy</h1><p class="lead">You can use this site without an account, and we don’t ask who you are.</p>`,
    body: prose(`<h2>What stays on your device</h2><ul><li><b>Your watchlist</b> is saved in your browser. We can’t see it. Clearing your browser’s site data removes it.</li><li><b>Your location</b>, if you use “Near me”, is used in your browser to sort restaurants by distance. Your browser asks for the file that covers your part of the city, but your exact position isn’t sent to us or stored.</li></ul>
<h2>What our host sees</h2><p>Like any website, the company that hosts this site receives your IP address and the pages you open, and may keep them for a time for security.</p>
${settings.goatcounter ? '<h2>Visitor counts</h2><p>We use GoatCounter to count page views. It uses no cookies and doesn’t follow you to other sites.</p>' : ''}
${ads ? `<h2>Advertising</h2><p>Ads help pay for this site. Google and other ad companies may use cookies or similar technology to show ads based on your visits to this and other sites. You can turn off personalized ads from Google at <a href="https://myadcenter.google.com" rel="noopener">My Ad Center</a>, and read <a href="https://policies.google.com/technologies/partner-sites" rel="noopener">how Google uses information from sites that use its services</a>. Where the law requires it, you will be asked before these cookies are used.</p>` : '<h2>Advertising</h2><p>There are no ad trackers on this site at the moment. If that changes, this page will say so.</p>'}
<h2>Restaurant records</h2><p>The records on this site are public records about businesses, published by the City of New York.</p>
${contact ? `<h2>Questions</h2><p>Write to ${mailto}.</p>` : ''}<p class="small">Last changed December 22, 2026.</p>`),
  }, {
    path: 'terms/', og: 'home', title: 'Terms of use', desc: `The terms for using ${settings.name}.`,
    hero: `${crumbs([])}<h1>Terms of use</h1>`,
    body: prose(`<h2>Information, not advice</h2><p>This site republishes public inspection records and explains them. An inspection describes one visit on one day. Nothing here is a promise that a restaurant is safe or unsafe to eat at today, and it isn’t legal, medical or business advice.</p>
<h2>Accuracy</h2><p>We work to match the city’s records, but the city’s data can contain errors, and so can our program. The site is provided as it is, without a guarantee. Check the city’s record before you rely on something important. To the extent the law allows, we aren’t liable for losses that come from using this site.</p>
<h2>Using our pages and data</h2><p>You may quote this site and reuse its data files, including commercially, if you credit ${esc(settings.name)} with a link. Please don’t present the site as your own or as an official city service.</p>
<h2>Independence</h2><p>${esc(settings.name)} is not connected to the City of New York or to any restaurant listed. Names are used only to identify the businesses in the public record.</p><p class="small">Last changed December 22, 2026.</p>`),
  }];

  if (contact) {
    // The city takes about a week to publish an inspection, so the newest week always looks too quiet. This is the latest full one.
    const to = addDays(m.through, -7), from = addDays(to, -6);
    const cited = (kind) => new Set(m.pestVisits.filter((x) => x.d >= from && x.d <= to && (!kind || x.kinds.includes(kind))).map((x) => x.p.id)).size;
    const sample = m.pests.filter((x) => x.d < addDays(m.through, -20) && x.p.phone).slice(0, 4);
    const { price, payUrl } = settings.leads;
    const pay = /^https:\/\//.test(payUrl || '') ? `<a class="btn" href="${esc(payUrl)}" rel="noopener">Subscribe${price ? ` for ${esc(price)}` : ''}</a>` : `<a class="btn" href="mailto:${esc(contact)}?subject=${encodeURIComponent('Weekly pest list')}">Email us to subscribe</a>`;
    pages.push({
      path: 'for-business/', og: 'pests', title: 'NYC restaurants cited for pests, as a weekly list for pest control companies',
      desc: 'New York City restaurants newly cited for rats, mice, roaches or flies, with address and phone number, as a spreadsheet each Monday.',
      hero: `${crumbs([])}<h1>Restaurants just cited for pests</h1><p class="lead">Every Monday, a spreadsheet of New York City restaurants the health inspector has just cited for pests.</p>`,
      body: `<div class="cols wide"><section><h2>What’s in the list</h2><ul><li>Restaurant, address, ZIP and public phone number</li><li>Which pests were recorded, and the date</li><li>The inspection score, and whether the city closed the restaurant</li><li>How many times pests were recorded there in the past three years</li></ul>
<p>The city takes about a week to publish an inspection, and sometimes longer. Each list has everything that was published since the one before, so a citation that appears late isn’t missed.</p>
<p>${price ? `The list costs ${esc(price)}. ` : ''}Everything comes from public city records about businesses. We don’t include owners’ names or personal contact details.</p><p>${pay}</p><p class="small">Or write to ${mailto}.</p></section>
<div class="side"><section><h2>In a recent week</h2><p>${plural(cited(), 'restaurant')} cited, ${fmtSpan(from, to)}.</p>${kit.bars(PESTS.map((k) => ({ label: k[0].toUpperCase() + k.slice(1), value: cited(k), text: num(cited(k)) })), { max: Math.max(1, ...PESTS.map(cited)) })}</section></div></div>
${sample.length ? `<section><h2>Sample rows</h2><p>From an earlier week.</p><div class="scroll"><table><thead><tr><th scope="col">Date</th><th scope="col">Restaurant</th><th scope="col">Address</th><th scope="col">Phone</th><th scope="col">Cited for</th><th scope="col">Points</th></tr></thead><tbody>${sample.map((x) => `<tr><td>${time(x.d)}</td><td>${esc(x.p.name)}</td><td>${esc(x.p.addr)}, ${BOROUGHS[x.p.boro].name} ${x.p.zip}</td><td>${phone(x.p.phone)}</td><td>${esc(x.kinds.join(', '))}</td><td>${x.s ?? ''}</td></tr>`).join('')}</tbody></table></div></section>` : ''}`,
    }, {
      path: 'advertise/', og: 'home', title: 'Advertise', desc: `Sponsor a page on ${settings.name}.`,
      hero: `${crumbs([])}<h1>Advertise on ${esc(settings.name)}</h1><p class="lead">Reach New Yorkers while they decide where to eat, or restaurant owners when they need help.</p>`,
      body: prose(`<h2>Sponsor a page</h2><p>One sponsor at a time on each of these: the home page, recent closures, pest findings, every restaurant page, or a single borough. Your name, one line of text and a link, clearly marked as a paid sponsor.</p>
<h2>What sponsors can’t buy</h2><p>Sponsorship never changes a record, a ranking or what we publish about a restaurant.</p><p><a class="btn" href="mailto:${esc(contact)}?subject=${encodeURIComponent('Sponsorship')}">Email us about sponsoring</a></p><p class="small">Or write to ${mailto}.</p>`),
    });
  }
  return pages;
}

export function notFound(kit) {
  const { base } = kit;
  return [{
    path: '404.html', file: '404.html', index: false, og: 'home', title: 'Page not found', desc: 'That page isn’t here.', script: 'lost',
    hero: `<h1>That page isn’t here</h1><p class="lead">The restaurant may have closed for good, or the address may be mistyped.</p><form class="find" action="${base}search/" role="search"><input type="search" name="q" placeholder="Restaurant, area or ZIP" aria-label="Search by restaurant, neighborhood or ZIP" data-suggest autocomplete="off"><button class="btn">Search</button></form>`,
    body: `<p class="tags"><a href="${base}closures/">Recent closures</a><a href="${base}mismatched-grades/">Mismatched grades</a><a href="${base}near-me/">Near me</a></p>`, search: false,
  }];
}
