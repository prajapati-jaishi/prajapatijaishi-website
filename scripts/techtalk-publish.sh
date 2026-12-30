#!/usr/bin/env bash
# Publishes one TechTalk article from a JSON file (see scripts/techtalk-add.mjs) and pushes it to main,
# so GitHub Pages puts it live about a minute later. Made for the daily TECH TALK run, with no one watching.
#
#   bash scripts/techtalk-publish.sh article.json
#
# Prints the article's address on the last line. Exits non-zero, and pushes nothing, if any step fails.
set -euo pipefail
cd "$(dirname "$0")/.."
json="$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"
branch="${TECHTALK_BRANCH:-main}"   # only tests set another branch

git fetch -q origin "$branch"
git checkout -q -B "$branch" "origin/$branch"
git config user.name >/dev/null || git config user.name "prajapati-jaishi"
git config user.email >/dev/null || git config user.email "prajapati-jaishi@users.noreply.github.com"

slug="$(node scripts/techtalk-add.mjs "$json")"
python3 scripts/techtalk-card.py "$slug" || echo "No share picture drawn; the article uses the TechTalk picture."
node scripts/techtalk.mjs
node scripts/techtalk.mjs --check
node --test backend/central/techtalk.test.mjs >/dev/null

git add content/techtalk img/techtalk techhub sitemap.xml js/tech-hub-menu.js js/site-guide.js
git commit -q -m "TechTalk: add ${slug}"
for try in 1 2 3 4; do
  if git push -q origin "HEAD:$branch"; then
    echo "https://prajapatijaishi.com.np/techhub/techtalk/${slug}/"
    exit 0
  fi
  sleep $((try * 3))
  # Someone else pushed first: start again from their version, put this article back and rebuild the pages.
  keep="$(mktemp -d)"
  cp "content/techtalk/${slug}.md" "$keep/"
  [ -f "img/techtalk/${slug}.jpg" ] && cp "img/techtalk/${slug}.jpg" "$keep/"
  git fetch -q origin "$branch"
  git reset -q --hard "origin/$branch"
  if [ -e "content/techtalk/${slug}.md" ]; then echo "${slug} was added by someone else meanwhile." >&2; exit 1; fi
  cp "$keep/${slug}.md" content/techtalk/
  [ -f "$keep/${slug}.jpg" ] && cp "$keep/${slug}.jpg" img/techtalk/
  node scripts/techtalk.mjs
  git add content/techtalk img/techtalk techhub sitemap.xml js/tech-hub-menu.js js/site-guide.js
  git commit -q -m "TechTalk: add ${slug}"
done
echo "Could not push ${slug} after 4 tries." >&2
exit 1
