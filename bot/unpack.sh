#!/bin/sh
# Installs a new version of the site from a zip file uploaded to the main folder.
# The files can sit at the top of the zip or inside one folder, as in GitHub's
# own "Download ZIP". These are yours and always stay as they are: settings.mjs,
# the weekly reports in data/weekly, the record of sent Telegram messages in
# data/sent, and the daily job in .github.
# Nothing is saved to the repository here. That happens after the tests pass.
set -e

stop() {
  mkdir -p work
  echo "$1" > work/problem.txt
  echo "$1" >&2
  exit 1
}
is_site() { [ -f "$1/package.json" ] && [ -f "$1/bot/run.mjs" ] && [ -f "$1/site/build.mjs" ]; }

# The braces make the shell read everything first, because this file gets replaced too.
{
  set -- ./*.zip
  if [ ! -e "$1" ]; then exit 0; fi
  if [ "$#" -gt 1 ]; then stop "There are $# zip files in the main folder, so it isn't clear which one to install. Delete the ones you don't need."; fi

  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"' EXIT
  unzip -qo "$1" -d "$tmp" || stop "The zip file ${1#./} could not be opened. Delete it and upload it again."

  from=
  for dir in "$tmp" "$tmp"/*/; do
    if is_site "$dir"; then from=${dir%/}; break; fi
  done
  if [ -z "$from" ]; then stop "The zip file ${1#./} doesn't hold a full copy of this site, so nothing was changed. Delete it, or upload one that has the bot, site and tests folders."; fi

  for item in "$from"/* "$from"/.[!.]*; do
    name=${item##*/}
    case $name in
      '*' | '.[!.]*' | *.zip | .git | .github | dist | work | node_modules | .DS_Store | __MACOSX) continue ;;
      settings.mjs) if [ -e settings.mjs ]; then continue; fi ;;
      data)
        mkdir -p data
        for file in "$item"/*; do if [ -f "$file" ]; then cp "$file" data/; fi; done
        continue ;;
    esac
    # Whole folders are replaced, so files the new version dropped don't linger.
    rm -rf "./$name"
    cp -R "$item" "./$name"
  done
  rm "$1"
  echo "Installed the new version from ${1#./}. Your settings and weekly reports were kept."
  # Shown in the issue if the next step fails. The daily job removes it once the tests pass.
  mkdir -p work
  echo "The new version in ${1#./} failed its tests, so it was not installed. Delete the zip file to go on with the version you had, or upload a corrected one." > work/problem.txt

  job=.github/workflows/daily.yml
  if [ -f "$from/$job" ] && ! cmp -s "$from/$job" "$job"; then
    echo "::warning::This version also changes the daily job. GitHub doesn't let the job change itself, so copy $job from the zip by hand."
  fi
  exit 0
}
