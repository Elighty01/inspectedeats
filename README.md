# Inspected Eats

New York City restaurant inspections in plain English. A bot rebuilds the whole site every day from the city's public records. Nobody has to touch it.

## What runs by itself

Twice a day, the **Daily update** job (see the *Actions* tab):

1. Downloads every inspection record the city publishes, about 300,000 rows.
2. Checks that the download is complete and looks normal. If not, it stops, keeps yesterday's site online, and opens an issue here to tell you.
3. Works out what the card in each window should say, who was closed, where pests were found and which kitchens slipped.
4. Rebuilds every page.
5. Tests every link and compares 60 restaurant pages with the city's own record. If too many differ, it stops, as in step 2.
6. Puts the new pages online.
7. Writes a report on last week every Thursday, and keeps it up to date for about a month while the city publishes the last inspections. Then it is saved for good.
8. Sends alerts and the pest leads list, if you have switched them on. What Telegram doesn't take goes out at the next update.

To run it right away: *Actions* > *Daily update* > *Run workflow*.

## Your settings

Everything you may want to change is in [`settings.mjs`](settings.mjs), with a note beside each line. Open it, press the pencil, edit, and commit. The site rebuilds in a few minutes.

| To switch on | Fill in |
|---|---|
| "Advertise" and "For business" pages, email for corrections | `contactEmail` |
| Google ads and `ads.txt` | `adsenseClient` |
| Paid sponsor spots | `sponsors` |
| Price and payment link for the leads list | `leads` |
| Google Search Console | `googleSiteVerification` |

## Updating the code

Upload a zip of the new version with *Add file* > *Upload files*. There is no need to unpack it: the job installs it, tests it, deletes the zip, and rebuilds the site.

Your `settings.mjs`, your weekly reports and the record of sent alerts are always kept. If the new version fails its tests, nothing is saved, the site stays as it was, and an issue tells you. Delete the zip to go on with the version you had.

One thing a zip can't update is the daily job itself (`.github/workflows/daily.yml`), because GitHub doesn't let a job change itself. The job warns you when that file differs.

## Telegram alerts and the leads list

1. In Telegram, message **@BotFather**, send `/newbot`, and copy the token it gives you.
2. For public alerts, create a channel and add your bot as an administrator.
3. For the private Monday leads spreadsheet, send your bot any message, then open `https://api.telegram.org/bot<token>/getUpdates` and copy the number after `"chat":{"id":`.
4. Here on GitHub, open *Settings* > *Secrets and variables* > *Actions* and add:
   - `TELEGRAM_BOT_TOKEN`: the token
   - `TELEGRAM_CHANNEL`: your channel's name, such as `@inspectedeats`
   - `TELEGRAM_OWNER_CHAT`: the number from step 3
5. Put the channel's name in `telegramChannel` in `settings.mjs` so visitors can find it.

The channel gets every closure the city publishes from then on. Your first leads list comes with the next update, and after that one comes every Monday. The city takes about a week to publish an inspection, so each list holds everything that appeared since the one before, not only last week's inspections.

If Telegram can't be reached or refuses a message, an issue here tells you why, and every update tries again until it works. What has been sent is remembered in `data/sent/`, so nothing goes out twice. Leave that folder alone.

Never put the token in a file here. Anyone can read this repository.

## Your own domain

While the site is on its starter address, it asks Google not to list it. That way your real domain gets the credit. Once a domain is connected, the next update switches everything over by itself.

GitHub's free hosting isn't meant for running an online business, so move the site to a host that allows it before you switch on ads or sell the leads list. The built site is plain files and stays under the 20,000-file limit of Cloudflare's free plan.

## For developers

No packages to install. Node 22 or newer.

```
npm test                                   # checks the rules, the pages and every link
npm run update                             # downloads live data and builds into dist/
npm run preview                            # opens dist/ at http://localhost:8080/
```

| Folder | What is in it |
|---|---|
| `bot/` | Download, checks, grading rules, violation explanations, leads, alerts |
| `site/` | Page layouts, styles, and the scripts that run in the browser |
| `data/weekly/` | Permanent weekly records, written by the bot |
| `data/sent/` | What has been sent on Telegram, written by the bot once it is switched on |
| `tests/` | Automated tests with made-up restaurants |
| `tools/` | Makes the pictures and the light of the 3D shop. Only needed when its look changes |

Records: [DOHMH New York City Restaurant Inspection Results](https://data.cityofnewyork.us/Health/DOHMH-New-York-City-Restaurant-Inspection-Results/43nn-pn8j), NYC Open Data. This project is not connected to the City of New York. Fonts: Archivo and Source Sans 3, both under the SIL Open Font License.
