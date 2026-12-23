#!/bin/sh
# Tells you by opening an issue when the daily update breaks, or when Telegram
# doesn't take your messages, and closes the issue once things work again.
# Usage: sh bot/report.sh success|failure|cancelled [true, if the new version went online]
status=$1
if [ "$status" = cancelled ]; then exit 0; fi
details="Details: $GITHUB_SERVER_URL/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID"
open_issue() { gh issue list --state open --search "\"$1\" in:title" --json number --jq '.[0].number // empty'; }
all_well() {
  n=$(open_issue "$1")
  if [ -n "$n" ]; then gh issue close "$n" --comment "$2"; fi
}

broken="Daily update failed"
if [ "$status" != success ]; then
  why=$(cat work/problem.txt 2>/dev/null || echo "A step failed outside the bot itself. The details page says which one.")
  online="The site that is already online has not changed."
  if [ "$2" = true ]; then online="The new version of the site is online. Only a step after that failed."; fi
  body=$(printf '%s\n\n%s The next run may fix this by itself.\n\n%s' "$why" "$online" "$details")
  n=$(open_issue "$broken")
  if [ -n "$n" ]; then gh issue comment "$n" --body "$body"; else gh issue create --title "$broken" --body "$body"; fi
  exit 0
fi
all_well "$broken" "The daily update is working again."

# One issue is enough for this one. It isn't repeated at every update.
unsent="Telegram messages are not going out"
if [ ! -f work/unsent.txt ]; then
  all_well "$unsent" "Everything that was waiting has been sent."
elif [ -z "$(open_issue "$unsent")" ]; then
  gh issue create --title "$unsent" --body "$(printf '%s\n\n%s' "$(cat work/unsent.txt)" "$details")"
fi
