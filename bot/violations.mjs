// What each violation code means, in plain English.
//
// t = title, s = short label for lists, x = explanation, k = kind, r = how
// early it is mentioned when a visit found many things (1 = first),
// m = words the city's own wording must contain, tag = used to find pests.
//
// The city reuses codes. A few old rows even carry the wording of a different
// rule, for example code 04K (rats) with a sentence about thermometers. So each
// row is matched on its wording, not only its code. When nothing matches, the
// site shows the city's own words instead of a wrong explanation.

const V = (code, k, r, m, s, t, x, tag = '') => ({ code, k, r, m, s, t, x, tag });

export const KINDS = {
  pest: 'Pests',
  temp: 'Food temperature',
  food: 'Food handling',
  source: 'Food source',
  clean: 'Cleaning',
  building: 'Building and plumbing',
  paper: 'Signs and paperwork',
};

const DICTIONARY = [
  // Food temperature
  V('02A', 'temp', 20, /cook/i, 'Undercooked food', 'Food not cooked hot enough', 'A food that must be cooked through had not reached the temperature that kills germs.'),
  V('02B', 'temp', 21, /140/, 'Hot food too cool', 'Hot food not kept hot enough', 'Hot food has to stay at 140°F or above until it is served. Below that, bacteria can grow.'),
  V('02C', 'temp', 22, /reheat/i, 'Food not reheated enough', 'Food not reheated hot enough', 'Food that had been cooked and cooled was being kept for serving without first being reheated to 165°F.'),
  V('02D', 'temp', 23, /commercial/i, 'Food not heated enough', 'Ready-made food not heated enough', 'Food cooked by an outside supplier was not heated to 140°F within two hours.'),
  V('02E', 'temp', 24, /frozen poultry/i, 'Poultry cooked from frozen', 'Poultry cooked while still frozen', 'Whole poultry or poultry breasts were being cooked before they had fully thawed.'),
  V('02F', 'temp', 24, /raw or undercooked/i, 'Raw food without a warning', 'Raw or undercooked food without a warning', 'Meat, fish or shellfish was served raw or undercooked without a written notice to the customer.'),
  V('02G', 'temp', 20, /cold/i, 'Cold food too warm', 'Cold food not kept cold enough', 'Most cold food has to stay at 41°F or below. When it gets warmer, bacteria can grow.'),
  V('02H', 'temp', 23, /cooled/i, 'Food cooled too slowly', 'Cooked food cooled too slowly', 'Cooked food must drop from 140°F to 70°F within two hours, then to 41°F within four more. Slow cooling lets bacteria grow.'),
  V('02I', 'temp', 24, /4 hours|four hours/i, 'Food cooled too slowly', 'Prepared food cooled too slowly', 'Food made from room-temperature ingredients was not cooled to 41°F within four hours.'),
  // Food source
  V('03A', 'source', 25, /unapproved|unknown/i, 'Food from an unapproved source', 'Food from an unapproved source', 'Some food came from an unapproved or unknown supplier, was made at home, or was prepared in a way the city bans.'),
  V('03B', 'source', 25, /shellfish/i, 'Shellfish without proper tags', 'Shellfish without proper tags', 'Clams, oysters or mussels were not from an approved source, or the tags that trace where they came from were missing.'),
  V('03C', 'source', 30, /egg/i, 'Cracked or dirty eggs', 'Cracked, dirty or unpasteurized eggs', 'Eggs were cracked or dirty, or liquid or powdered eggs were not pasteurized.'),
  V('03D', 'source', 31, /can|package/i, 'Damaged cans', 'Damaged cans not set aside', 'Dented, swollen, leaking or rusted cans or packages were kept with good stock.'),
  V('03E', 'source', 9, /water/i, 'Unsafe water supply', 'Water supply problem', 'There was not enough safe water, the water or ice was not from an approved source, or the plumbing could contaminate it.'),
  V('03F', 'source', 31, /milk/i, 'Unpasteurized milk', 'Unpasteurized milk', 'Milk or a milk product had not been pasteurized.'),
  V('03G', 'source', 31, /wash/i, 'Unwashed produce', 'Raw food not washed', 'Fruit, vegetables or other raw food was not washed before it was cut or served.'),
  V('03I', 'source', 33, /juice/i, 'Juice without a proper label', 'Juice without a proper label', 'Juice packed on site had no complete label or warning.'),
  // Food handling and pests
  V('04A', 'paper', 60, /certificate/i, 'No certified food safety supervisor', 'No supervisor with a food safety certificate', 'Nobody supervising the kitchen held the city’s Food Protection Certificate.'),
  V('04B', 'food', 10, /disease/i, 'Sick worker on the job', 'Sick worker on the job', 'A worker was on the job with a contagious disease or an infected wound, or broke the rule against spitting.'),
  V('04C', 'food', 26, /bare hand/i, 'Bare hands on food', 'Bare hands on ready-to-eat food', 'A worker touched food with bare hands when that food would not be cooked again.'),
  V('04D', 'food', 26, /wash hands/i, 'Hands not washed', 'Worker did not wash hands properly', 'A worker did not wash their hands or change gloves when they should have, or broke a related hygiene rule.'),
  V('04E', 'food', 12, /toxic|chemical|pesticide/i, 'Chemicals near food', 'Chemicals stored or used near food', 'Chemicals or pesticide were labeled, stored or used in a way that could contaminate food.'),
  V('04F', 'building', 1, /sewage|liquid waste/i, 'Sewage or waste water', 'Sewage or waste water in the restaurant', 'Sewage or liquid waste had contaminated an area used for food, staff or customers.'),
  V('04G', 'food', 27, /served/i, 'Food served again', 'Unprotected food served again', 'Food that had already been served without protection was served again.'),
  V('04H', 'food', 18, /adulterated|contaminated/i, 'Contaminated food', 'Food contaminated or not thrown out', 'Food was spoiled, contaminated or cross-contaminated, or was not thrown out when the safety plan said it should be.'),
  V('04I', 'food', 27, /served/i, 'Food served again', 'Food served a second time', 'Food that had already been served to one customer was served again.'),
  V('04J', 'temp', 40, /thermometer/i, 'No food thermometer', 'No working food thermometer', 'The kitchen had no accurate, easy-to-reach thermometer for checking food temperatures.'),
  V('04K', 'pest', 2, /rats/i, 'Rats', 'Evidence of rats', 'The inspector found live rats or signs of rats, such as droppings.', 'rats'),
  V('04L', 'pest', 3, /mice/i, 'Mice', 'Evidence of mice', 'The inspector found live mice or signs of mice, such as droppings.', 'mice'),
  V('04M', 'pest', 4, /roach/i, 'Roaches', 'Live roaches', 'The inspector found live roaches.', 'roaches'),
  V('04N', 'pest', 5, /flies/i, 'Flies', 'Flies', 'The inspector found flies linked to garbage, food waste or sewage, such as house flies, fruit flies or drain flies, or other nuisance pests.', 'flies'),
  V('04O', 'food', 14, /animal/i, 'Live animals', 'Live animals in the restaurant', 'There was a live animal on site other than fish in a tank or a service animal.'),
  V('04P', 'food', 15, /prohibited/i, 'Prohibited substance in food', 'Prohibited substance in food', 'Food contained a substance that is not allowed.'),
  // Building
  V('05A', 'building', 1, /sewage/i, 'Sewage system problem', 'Sewage system problem', 'The sewage system was missing, unsuitable or not approved.'),
  V('05B', 'building', 6, /gas/i, 'Harmful gas', 'Harmful gas detected', 'The inspector measured a harmful gas or vapor, such as carbon monoxide.'),
  V('05C', 'building', 41, /food contact surface/i, 'Unsuitable food equipment', 'Unsuitable food surface or equipment', 'Equipment or a surface that touches food was badly built, placed or maintained, or there was no proper sink for washing food.'),
  V('05D', 'building', 28, /hand ?wash/i, 'Hand-washing sink problem', 'Hand-washing sink missing, blocked or without supplies', 'There was no usable hand-washing sink near the toilets or food areas, or it lacked running water, soap or a way to dry hands.'),
  V('05E', 'building', 42, /toilet/i, 'Toilet problem', 'Toilets missing or badly placed', 'Toilets were not provided for staff or customers where the rules require them, or were reached through a food area.'),
  V('05F', 'temp', 29, /hot holding|cold holding|refrigerat/i, 'Not enough fridges or warmers', 'Not enough equipment to keep food hot or cold', 'There were not enough working refrigerators, freezers or warmers to keep food at a safe temperature.'),
  V('05H', 'clean', 30, /wash, rinse and sanitize/i, 'Nowhere to sanitize utensils', 'No way to wash and sanitize utensils', 'The kitchen had no proper place to wash, rinse and sanitize utensils and equipment.'),
  V('05H', 'paper', 62, /refillable|reusable|written/i, 'No plan for refillable containers', 'No written plan for refillable containers', 'There was no approved written procedure for keeping refillable containers from contaminating food.'),
  // Hygiene and cleaning
  V('06A', 'clean', 43, /cleanliness/i, 'Poor personal hygiene', 'Poor personal hygiene', 'A food worker’s clothing was dirty, their hair was not covered, or they broke another personal hygiene rule.'),
  V('06B', 'food', 44, /tobacco|eating|drinking/i, 'Eating or smoking in the kitchen', 'Eating, drinking or smoking in the kitchen', 'Someone was eating, drinking from an open container or using tobacco where food is prepared, stored or washed up.'),
  V('06C', 'food', 32, /protected/i, 'Food left unprotected', 'Food not protected from contamination', 'Food, supplies or equipment were left uncovered or kept where something could contaminate them.'),
  V('06D', 'clean', 33, /washed, rinsed/i, 'Unclean food surfaces', 'Food surfaces not washed and sanitized', 'Cutting boards, counters or tools that touch food were not washed, rinsed and sanitized after use.'),
  V('06E', 'clean', 45, /utensil/i, 'Utensils stored badly', 'Clean utensils used or stored improperly', 'Utensils that should have been clean were used or stored in a way that could contaminate them.'),
  V('06F', 'clean', 46, /wiping cloth/i, 'Dirty wiping cloths', 'Wiping cloths not kept clean', 'Wiping cloths were dirty, or were not kept dry or in sanitizer between uses.'),
  V('06G', 'paper', 47, /HACCP/i, 'No approved food safety plan', 'No approved food safety plan', 'The restaurant uses a process that needs an approved safety plan (called HACCP), and the plan was not approved or not on site.'),
  V('06H', 'paper', 48, /HACCP/i, 'Safety plan records missing', 'Food safety plan records missing', 'The restaurant did not keep the records that show its food safety plan is being followed.'),
  V('06I', 'paper', 48, /label/i, 'Food not labeled to plan', 'Food not labeled as its safety plan requires', 'Food was missing the labels that the restaurant’s food safety plan calls for.'),
  V('07A', 'paper', 8, /interfered|obstruct/i, 'Inspector obstructed', 'Inspector obstructed', 'Someone interfered with or obstructed the inspector’s work.'),
  V('08A', 'pest', 34, /conducive/i, 'Conditions that attract pests', 'Conditions that attract pests', 'Gaps, clutter, food waste or standing water could attract or shelter pests. On its own this does not mean pests were seen.'),
  V('08B', 'clean', 49, /garbage/i, 'Garbage stored badly', 'Garbage not stored properly', 'Garbage or its containers were not covered, cleaned, stored or removed the way the rules require.'),
  V('08C', 'pest', 50, /pesticide/i, 'Pesticide used improperly', 'Pesticide or bait used improperly', 'Pesticide was not used, labeled or stored correctly, or a bait station was left open.'),
  // General maintenance
  V('09A', 'source', 51, /can/i, 'Damaged cans', 'Damaged cans not set aside', 'Dented, swollen, leaking or rusted cans were not kept apart from good stock.'),
  V('09B', 'food', 52, /thaw/i, 'Food thawed the wrong way', 'Food thawed the wrong way', 'Frozen food was not thawed by a safe method, such as in a refrigerator or under cold running water.'),
  V('09C', 'clean', 53, /food contact surface/i, 'Worn food surface', 'Food surface worn or badly maintained', 'A surface that touches food was worn, damaged or made of an unsuitable material.'),
  V('09D', 'building', 54, /sleeping|living/i, 'Food prepared in living quarters', 'Food prepared in living quarters', 'Food service took place in a room used for living or sleeping.'),
  V('09E', 'paper', 63, /wash hands/i, 'No hand-washing sign', 'No “wash hands” sign', 'There was no “wash hands” sign near a hand-washing sink.'),
  V('10A', 'building', 55, /toilet/i, 'Toilet not maintained', 'Toilet room not maintained', 'The toilet room was dirty or in poor repair, or lacked toilet paper, a waste bin or a self-closing door.'),
  V('10B', 'building', 35, /siphonage|back-?flow|drained/i, 'Plumbing or drainage problem', 'Plumbing or drainage problem', 'The plumbing lacked a device that stops dirty water flowing back, or equipment, floors or waste water did not drain properly.'),
  V('10C', 'building', 56, /light/i, 'Poor lighting', 'Poor or unprotected lighting', 'Lighting was too weak, missing, or not shielded against breaking near food.'),
  V('10D', 'building', 57, /ventilation/i, 'Poor ventilation', 'Poor ventilation', 'Ventilation was missing, broken or too weak to remove grease, heat, steam or smoke.'),
  V('10E', 'temp', 58, /thermometer/i, 'No fridge thermometer', 'No thermometer in a refrigerator or warmer', 'A refrigerator or hot-holding unit had no accurate thermometer inside.'),
  V('10F', 'clean', 36, /non-food contact/i, 'Dirty or hard-to-clean equipment', 'Equipment or surfaces dirty or hard to clean', 'Something that does not touch food directly, such as a floor, wall, shelf or the outside of equipment, was dirty, damaged or placed so it could not be cleaned.'),
  V('10G', 'clean', 37, /wash/i, 'Dishwashing not done properly', 'Dishwashing not done properly', 'Dishes, utensils or equipment were not washed and sanitized the way the rules require.'),
  V('10G', 'building', 54, /sleeping|living/i, 'Food prepared in living quarters', 'Food prepared in living quarters', 'Food service took place in a room used for living or sleeping.'),
  V('10H', 'clean', 59, /single.?(service|use)/i, 'Single-use items misused', 'Single-use items reused or stored badly', 'Items meant to be used once, such as cups, straws or takeout containers, were reused or not stored cleanly.'),
  V('10H', 'clean', 37, /saniti/i, 'Dishwashing not done properly', 'Dishwashing not done properly', 'Dishes, utensils or equipment were not washed and sanitized the way the rules require.'),
  V('10I', 'clean', 59, /single.?(service|use)/i, 'Single-use items misused', 'Single-use items reused or stored badly', 'Items meant to be used once, such as cups, straws or takeout containers, were reused or not stored cleanly.'),
  V('10J', 'paper', 63, /wash hands|hand wash/i, 'No hand-washing sign', 'No “wash hands” sign', 'There was no “wash hands” sign near a hand-washing sink.'),
  // Common paperwork items
  V('20-06', 'paper', 38, /grade/i, 'Grade card not posted', 'Grade card not posted', 'The letter grade or “Grade Pending” card was not posted where people passing by can see it.'),
  V('20F', 'paper', 38, /grade/i, 'Grade card not posted', 'Grade card not posted', 'The current letter grade card was not posted.'),
  V('28-06', 'pest', 39, /pest/i, 'No pest control contract', 'No pest control contract', 'The restaurant had no contract with a pest control professional, or did not keep the records.', 'no-contract'),
  V('10M', 'paper', 63, /wash hands/i, 'No hand-washing sign', 'No “wash hands” sign', 'There was no “wash hands” sign near a hand-washing sink.'),
  V('20-05', 'paper', 38, /grade/i, 'Grade card hard to see', 'Grade card hard to see', 'The letter grade or “Grade Pending” card was posted where people passing by can’t easily see it.'),
  V('20-07', 'paper', 13, /tampered/i, 'Grade card tampered with', 'Grade card removed or tampered with', 'The letter grade or “Grade Pending” card had been removed, covered, changed or damaged.'),
  V('20-04', 'paper', 64, /choking/i, 'Safety poster or first aid kit missing', 'Choking poster, pregnancy warning or CPR kit missing', 'The restaurant was missing a required safety item: the choking first aid poster, the alcohol and pregnancy warning, or the masks and gloves for CPR.'),
  V('20D', 'paper', 64, /choking/i, 'Safety poster or first aid kit missing', 'Choking poster, pregnancy warning or CPR kit missing', 'The restaurant was missing a required safety item: the choking first aid poster, the alcohol and pregnancy warning, or the masks and gloves for CPR.'),
  V('20-01', 'paper', 61, /translated/i, 'Allergy notice not translated', 'Allergy notice not in the workers’ language', 'The food allergy notice for staff was not in a language the food workers share.'),
  V('20-01', 'paper', 61, /poster/i, 'No food allergy poster', 'No food allergy poster', 'The food allergy poster was not up where food is prepared.'),
  V('20A', 'paper', 61, /poster/i, 'No food allergy poster', 'No food allergy poster', 'The food allergy poster was not up where food is prepared.'),
  V('20-08', 'paper', 66, /healthy eating/i, 'Healthy eating notice missing', 'Healthy eating notice missing', 'The city’s healthy eating information was not posted where it should be.'),
  V('28-01', 'building', 40, /nuisance/i, 'Unsafe or unpleasant conditions', 'Unsafe or unpleasant conditions', 'Something on site was unsafe, hazardous, offensive or a nuisance. The city’s record doesn’t say what.'),
  V('28-03', 'building', 56, /shatter/i, 'Unprotected light bulbs', 'Light bulbs not protected against breaking', 'Lights over food or clean equipment had no shield or shatterproof bulb.'),
  V('28-04', 'building', 57, /ROP/, 'Unapproved vacuum-packing equipment', 'Unapproved vacuum-packing equipment', 'The restaurant used vacuum-packing (reduced oxygen) equipment the city has not approved.'),
  V('28-05', 'food', 19, /adulterated|misbranded/i, 'Spoiled or mislabeled food', 'Food spoiled, contaminated or mislabeled', 'Food on site was adulterated, for example spoiled or contaminated, or its label was false or missing.'),
  V('28-07', 'food', 45, /outdoor|sidewalk/i, 'Cooking outdoors without approval', 'Cooking outdoors without approval', 'Food was being cooked outside or on the sidewalk without approval.'),
  V('18-11', 'paper', 60, /certificate/i, 'Food safety certificate not shown', 'Food safety certificate not available', 'The Food Protection Certificate was not available for the inspector to see.'),
  V('18-12', 'paper', 17, /altered|false/i, 'False or altered document', 'False or altered official document', 'An official document had been copied or altered, or the restaurant gave the city a false statement.'),
  V('18-13', 'paper', 17, /comply with an order/i, 'City order not followed', 'City order not followed', 'The restaurant did not follow an order from the Health Department or Board of Health.'),
  V('18-14', 'paper', 17, /mutilated|obstructed|removed/i, 'City notice removed or covered', 'City notice removed or covered', 'A notice the city had posted, or required to be posted, was damaged, covered or taken down.'),
  V('19-04', 'paper', 70, /polystyrene/i, 'Foam containers', 'Foam containers not allowed', 'The restaurant used foam (polystyrene) cups or containers that can’t be recycled.'),
  V('19-05', 'paper', 70, /stirrers|splash/i, 'Plastic stirrers', 'Plastic stirrers or splash sticks given out', 'Single-use plastic stirrers or splash sticks are not allowed.'),
  V('19-06', 'paper', 70, /straws/i, 'Plastic straws given without asking', 'Plastic straws given out without being asked for', 'Plastic straws may only be given to customers who ask for one.'),
  V('19-07', 'paper', 70, /straws/i, 'No plastic straws in stock', 'No plastic straws in stock', 'Restaurants must keep some plastic straws for customers who need and ask for one.'),
  V('19-08', 'paper', 70, /straw/i, 'Plastic straw refused', 'Plastic straw refused to a customer', 'A customer asked for a plastic straw and was not given one.'),
  V('19-10', 'paper', 70, /straw/i, 'No sign about straws', 'No sign about plastic straws', 'The sign telling customers they can ask for a plastic straw was missing.'),
  V('19-11', 'paper', 70, /straws/i, 'Compostable straws misused', 'Compostable plastic straws misused', 'Compostable plastic straws were given out for use elsewhere, or not thrown away in the right bin.'),
  V('16-01', 'food', 65, /trans.?fat/i, 'Artificial trans fat', 'Food with artificial trans fat', 'A food contained half a gram or more of artificial trans fat per serving.'),
  V('16-02', 'paper', 67, /label/i, 'Ingredient labels missing', 'Oil or ingredient labels not kept', 'The nutrition or ingredient labels for cooking oil, shortening or bulk food were not kept on site.'),
  V('16-03', 'paper', 67, /calori/i, 'Calories not on the menu', 'Calories not on the menu', 'Chains with 15 or more locations must list calories on menus. Some or all were missing.'),
  V('16-04', 'paper', 67, /nutritional/i, 'Nutrition statement missing', 'Nutrition statement missing from the menu', 'The required line about daily calorie needs was missing from the menu.'),
  V('16-06', 'paper', 67, /nutritional/i, 'Nutrition information missing', 'Nutrition information not available', 'The restaurant did not offer the extra nutrition information it has to provide.'),
  V('16-08', 'paper', 67, /sodium/i, 'No salt warning on the menu', 'No salt warning on the menu', 'Chains must mark menu items that contain a full day’s limit of sodium or more. The mark was missing.'),
  V('16-10', 'paper', 67, /sodium/i, 'No salt warning sign', 'No salt warning sign', 'The sign explaining the high-sodium symbol was missing where customers order.'),
  V('16-11', 'paper', 67, /children/i, 'Wrong drink on the kids’ menu', 'Drink not allowed on the children’s menu', 'The children’s menu listed a drink the city doesn’t allow there.'),
  V('15-01', 'paper', 68, /smoking/i, 'Smoking where it’s banned', 'Smoking or vaping where it’s banned', 'Someone was allowed to smoke or vape where the law bans it.'),
  V('15-21', 'paper', 68, /flavored/i, 'Flavored tobacco sold', 'Flavored tobacco for sale', 'Flavored tobacco products were sold or offered for sale.'),
  V('15E2', 'paper', 68, /flavored/i, 'Flavored tobacco sold', 'Flavored tobacco for sale', 'Flavored tobacco products were sold or offered for sale.'),
  V('15-27', 'paper', 68, /sign/i, 'No “no smoking” sign', 'No “no smoking” sign', 'The sign that bans smoking and vaping was missing or hard to see.'),
  V('15-37', 'paper', 68, /policy/i, 'Smoking policy not posted', 'Smoking policy not posted for staff', 'The workplace smoking policy was not posted where staff can see it.'),
  V('15F6', 'paper', 68, /policy/i, 'Smoking policy not posted', 'Smoking policy not posted for staff', 'The workplace smoking policy was not posted where staff can see it.'),
  V('15-39', 'paper', 68, /ashtray/i, 'Ashtray in a no-smoking area', 'Ashtray in a no-smoking area', 'There was an ashtray where smoking is banned.'),
  V('15-42', 'paper', 68, /good faith/i, 'Smokers not told to stop', 'Smokers not told about the ban', 'Staff did not make a fair effort to tell people that smoking or vaping is banned there.'),
];

// Old rows filed under another rule's code. Only wording that can't be misread.
const STRAY = [[/^evidence of mice/i, '04L'], [/^evidence of rats/i, '04K'], [/^(live roaches|evidence of roaches)/i, '04M'], [/^filth flies/i, '04N']];

const byCode = new Map();
for (const v of DICTIONARY) (byCode.get(v.code) || byCode.set(v.code, []).get(v.code)).push(v);

const sentence = (s) => {
  const t = String(s || '').replace(/\s+/g, ' ').trim().replace(/^['"’]+/, '');
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : '';
};

/**
 * @param {string} code      the city's code, e.g. "04L"
 * @param {string} official  the city's wording on that row
 */
export function describe(code, official = '') {
  const words = sentence(official);
  const other = words && STRAY.find(([re]) => re.test(words))?.[1];
  const hit = (other && other !== code ? byCode.get(other)[0] : null) || (byCode.get(code) || []).find((v) => !words || v.m.test(words));
  if (hit) return { c: code, s: hit.s, t: hit.t, x: hit.x, k: hit.k, r: hit.r, tag: hit.tag, o: words };
  if (!words) return { c: code, s: 'Other rule', t: `Other rule (code ${code})`, x: 'The city’s record gives no description for this code.', k: 'paper', r: 90, tag: '', o: '' };
  // No explanation of our own: use the city's first sentence as the title.
  const [first] = words.split(/(?<=\.)\s+/);
  const title = first.replace(/\.$/, '');
  const short = title.length > 70 ? title.slice(0, 67).replace(/\s+\S*$/, '') + '…' : title;
  return { c: code, s: short, t: short, x: words, k: 'paper', r: 80, tag: '', o: words };
}

/** The four kinds of pest the site tracks, worst first. */
export const PESTS = ['rats', 'mice', 'roaches', 'flies'];
