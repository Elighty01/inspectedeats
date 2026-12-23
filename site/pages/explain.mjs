// "You are the inspector": pick a visit, drag the flag to give points, and watch
// what happens to the card in the window. site/client/try.js brings it to life.
// Without scripts the three steps and the picture still explain the rule.
import { roughly } from '../shared/format.mjs';
import { storefront, stairs } from '../shared/shop.mjs';

export function explainer({ model: m }) {
  const later = m.wait ? `, typically after ${roughly(m.wait.median)}` : '';
  return `<section class="try" data-try data-later="${later}"><div>
<h2>Why an A can be out of date</h2>
<ol class="steps"><li data-step="1"><b>The first visit is a surprise.</b> Under 14 points, an A goes up on the spot.</li><li data-step="2"><b>With 14 points or more, nothing changes.</b> The old card stays in the window, whatever the inspector found.</li><li data-step="3"><b>The city comes back${later}.</b> Only this return visit can put up a B or a C.</li></ol>
<div class="pick" role="radiogroup" aria-label="Which visit is it?" hidden><label><input type="radio" name="visit" value="first" checked><span>First visit</span></label><label><input type="radio" name="visit" value="return"><span>Return visit</span></label></div>
</div><div class="play">
${storefront({ sign: 'You are the inspector', g: 'A', points: 33, r: 'C', none: '' })}
${stairs(33, { extra: '<input type="range" min="0" max="60" value="33" aria-label="Points you give" hidden>' })}
<p class="small hint" hidden>Drag the flag to give points.</p>
</div><p class="says" aria-live="polite"><b>The card stays an A.</b> On a first visit, 33 points is in the C range, but it changes nothing in the window.</p>
</section>`;
}
