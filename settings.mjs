// ---------------------------------------------------------------------------
//  Your settings. Change the text between the quotes, save, and the site
//  rebuilds itself. Leave a setting as '' to keep that feature switched off.
// ---------------------------------------------------------------------------
export default {
  // The name shown in the header, page titles and shared links.
  name: 'Inspected Eats',

  // Public email for corrections, advertisers and lead buyers.
  // The "Advertise" and "For business" pages appear once this is filled in.
  contactEmail: '',

  // ADS ---------------------------------------------------------------------
  ads: {
    // Google AdSense publisher ID, for example 'ca-pub-1234567890123456'.
    // This alone switches on ads and creates the ads.txt file Google asks for.
    adsenseClient: '',
    // Optional: ID of one AdSense "display" ad unit, to choose where ads sit.
    adsenseSlot: '',
    // Another ad network instead? Paste the code it gives you for the <head>.
    headHtml: '',
    // Extra lines for ads.txt that a network asks you to add.
    adsTxt: '',
  },

  // SPONSORS ----------------------------------------------------------------
  // Paid spots you sell yourself. "where" is one of:
  // home, closures, pests, restaurant, manhattan, bronx, brooklyn, queens, staten-island
  // Example:
  // { where: 'closures', name: 'Acme Pest Control', text: 'Same-day kitchen visits in Brooklyn.', url: 'https://example.com' },
  sponsors: [],

  // PEST LEADS --------------------------------------------------------------
  leads: {
    // Shown on the "For business" page, for example '$49 a month per borough'.
    price: '',
    // A payment link (Paystack, Flutterwave, PayPal...). Without one, buyers email you.
    payUrl: '',
  },

  // ALERTS ------------------------------------------------------------------
  // Your public Telegram channel name without the @, for example 'inspectedeats'.
  telegramChannel: '',
  // Sign-up page of your email newsletter, if you have one.
  newsletterUrl: '',

  // GOOGLE ------------------------------------------------------------------
  // The code Google Search Console gives you to prove you own the site.
  googleSiteVerification: '',
  // Visitor counting: a GoatCounter name, for example 'inspectedeats' (free, no cookies).
  goatcounter: '',

  // SIZE --------------------------------------------------------------------
  // How many restaurants get their own ready-made page. The rest still open
  // from search. Keep it under 17,000 to fit free hosting plans.
  readyMadePages: 16000,
};
