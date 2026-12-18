#!/bin/sh
# Stamp the app version so open copies reload themselves, check the script, then commit and push.
# Usage: ./publish.sh "commit message"
set -eu
(set -o pipefail) 2>/dev/null && set -o pipefail
cd "$(dirname "$0")"
# B-07: publish only from an up-to-date main, and fail loudly if the push does not reach origin/main
br=$(git rev-parse --abbrev-ref HEAD)
[ "$br" = "main" ] || { echo "publish.sh: switch to main first (now on $br)"; exit 1; }
git fetch -q origin main
[ "$(git rev-list --count HEAD..origin/main)" = "0" ] || { echo "publish.sh: origin/main has commits this main does not have; pull first"; exit 1; }
# R2-12: the repository is public — never sweep unknown files into it. New files must be added on purpose
# (git add <file>) or listed in .gitignore; only files git already tracks are committed below.
new=$(git ls-files --others --exclude-standard)
[ -z "$new" ] || { echo "publish.sh: new files not yet in git (add them with git add, or ignore them):"; echo "$new"; exit 1; }
v=$(date -u +%Y%m%d%H%M%S)
printf "%s\n" "$v" > version.txt
sed -i "s/^var APP_VERSION=\"[^\"]*\";\$/var APP_VERSION=\"$v\";/" index.html
grep -q "^var APP_VERSION=\"$v\";\$" index.html
PY=python3; $PY -c "" 2>/dev/null || PY=python   # Windows: "python3" may be only a shop shortcut
$PY tools/csp.py && $PY tools/csp.py --check   # new version = new script text = new CSP hash
mkdir -p tests/out
$PY -c "
s=open('index.html',encoding='utf-8').read()
i=s.rindex('<script>');j=s.rindex('</script>')
open('tests/out/publish_check.js','w',encoding='utf-8').write(s[i+8:j])"
node --check tests/out/publish_check.js
# 18.12 (5): every file the page loads from this site (scripts, styles, fonts, pictures) is in git — a renamed library
# (vendor/supabase-*.js) that the page still names would publish an app that cannot start
# 18.12 (c2): also a file named with a query («favicon.png?v=2»): the query is not part of the file's name
for f in $(grep -oE '(src|href|srcset)="[A-Za-z0-9_./-]+\.(js|css|png|webp|svg|woff2|webmanifest)(\?[^"#]*)?"' index.html | sed 's/^[a-z]*="//;s/"$//;s/?.*$//' | sort -u); do
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 || { echo "publish.sh: index.html loads $f, which is not in git; nothing was pushed"; exit 1; }
done
git add -u
# no secret goes out: tools/secret_scan.js checks every tracked file and the history (needs node, as above)
[ ! -f tools/secret_scan.js ] || node tools/secret_scan.js > tests/out/secret_scan.txt || { cat tests/out/secret_scan.txt; echo "publish.sh: possible secret found, nothing was pushed"; exit 1; }
git commit -q -F - <<MSG
$1

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
MSG
git push origin HEAD:main
[ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] || { echo "publish.sh: push did not reach origin/main"; exit 1; }
echo "version $v"
