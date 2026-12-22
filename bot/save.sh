#!/bin/sh
# Saves files the bot has written, such as the weekly reports, to the repository.
# The built site (dist) and the bot's scratch files (work) are never saved.
# Usage: sh bot/save.sh "What changed"
set -e
for skip in dist/ work/ node_modules/; do
  if ! grep -qsx "$skip" .gitignore; then echo "$skip" >> .gitignore; fi
done
git config user.name "inspected-eats-bot"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git add -A
if git diff --cached --quiet; then exit 0; fi
git commit -q -m "$1"
git pull -q --rebase
git push -q
