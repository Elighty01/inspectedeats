#!/bin/sh
# Tells you when the daily update breaks by opening an issue, and closes it
# once things work again. Usage: sh bot/report.sh success|failure|cancelled
status=$1
if [ "$status" = cancelled ]; then exit 0; fi
n=$(gh issue list --state open --search '"Daily update failed" in:title' --json number --jq '.[0].number // empty')

if [ "$status" = success ]; then
  if [ -n "$n" ]; then gh issue close "$n" --comment "The daily update is working again."; fi
  exit 0
fi

why=$(cat work/problem.txt 2>/dev/null || echo "A step failed outside the bot itself. The details page says which one.")
body=$(printf '%s\n\nThe site that is already online has not changed. The next run may fix this by itself.\n\nDetails: %s' "$why" "$GITHUB_SERVER_URL/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID")
if [ -n "$n" ]; then gh issue comment "$n" --body "$body"; else gh issue create --title "Daily update failed" --body "$body"; fi
