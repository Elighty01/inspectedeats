// "You are the inspector": press what is wrong in the kitchen, choose the visit, and watch what happens to the card
// in the window. site/client/try.js brings it to life. Without scripts the three steps and the picture still explain
// the rule.
import { roughly } from '../shared/format.mjs';
import { storefront, stairs } from '../shared/shop.mjs';

/** Things to find, each with the lowest number of points the city gives for it: 7 for a health hazard such as unsafe
    temperatures, 5 for other critical violations, 2 for general ones. See the city's guide to scoring and grading. */
const PROBLEMS = [
  { spot: 'fridge', t: 'Cold food too warm', k: 'temp', p: 7 }, { spot: 'stove', t: 'Hot food too cool', k: 'temp', p: 7 },
  { spot: 'table', t: 'Unclean cutting board', k: 'clean', p: 5 }, { spot: 'under', t: 'Food left uncovered', k: 'food', p: 5 }, { spot: 'hole', t: 'Signs of mice', k: 'pest', p: 5 },
  { spot: 'sink', t: 'Sink doesn’t drain', k: 'building', p: 2 }, { spot: 'floor', t: 'Dirty floor', k: 'clean', p: 2 },
];

export function explainer({ base, model: m }) {
  const later = m.wait ? `, typically after ${roughly(m.wait.median)}` : '', all = PROBLEMS.reduce((n, x) => n + x.p, 0);
  return `<section class="try" data-try data-later="${later}"><div>
<h2>Why an A can be out of date</h2>
<ol class="steps"><li data-step="1"><b>The first visit is a surprise.</b> Under 14 points, an A goes up on the spot.</li><li data-step="2"><b>With 14 points or more, nothing changes.</b> The old card stays in the window, whatever the inspector found.</li><li data-step="3"><b>The city comes back${later}.</b> Only this return visit can put up a B or a C.</li></ol>
<div class="pick" role="radiogroup" aria-label="Which visit is it?" hidden><label><input type="radio" name="visit" value="first" checked><span>First visit</span></label><label><input type="radio" name="visit" value="return"><span>Return visit</span></label></div>
</div><div class="round">
<p class="lead2" hidden><b>You are the inspector.</b> Press everything that is wrong in this kitchen.</p>
${storefront({ base, sign: '', g: 'A', points: all, r: 'C', pins: PROBLEMS, play: true })}
${stairs(all)}
</div><div class="says" aria-live="polite"><b>The card stays an A.</b> On a first visit, ${all} points is in the C range, but it changes nothing in the window.</div>
<p class="small fine">Each problem counts for the lowest number of points the city gives it. Inspectors add more when it is worse.</p>
</section>`;
}
