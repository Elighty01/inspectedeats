#!/bin/sh
# Saves files the bot has written, such as the weekly reports and the record of
# what was sent on Telegram, to the repository.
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
# You may be editing a file on GitHub at this very moment, or GitHub may be busy: try a few times.
for pause in 5 15 45 0; do
  if git pull -q --rebase && git push -q; then exit 0; fi
  git rebase --abort 2>/dev/null || true
  sleep "$pause"
done
# report.sh puts this in the issue.
mkdir -p work
echo "The bot could not save its files to the repository ($1). If this keeps happening, look for a rule on the main branch that keeps the bot out. Until it can save, it doesn't know what it has sent, and the same Telegram messages may go out again." | tee work/problem.txt >&2
exit 1
