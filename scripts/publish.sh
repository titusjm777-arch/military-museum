# Собирает сайт и кладёт dist/ в ветку gh-pages, не трогая рабочую папку.
# bash scripts/publish.sh        только собрать ветку локально
# bash scripts/publish.sh push   ещё и отправить main и gh-pages на GitHub
set -e
node scripts/build-catalog.mjs > /dev/null; node scripts/layout.mjs | tail -1; node scripts/credits.mjs
npx vite build > /dev/null 2>&1; touch dist/.nojekyll
big=$(find dist -type f -size +95M); [ -n "$big" ] && { echo "Больше 95 МБ, GitHub не примет: $big"; exit 1; }
mb=$(du -sm dist | cut -f1); [ "$mb" -gt 950 ] && { echo "Сайт $mb МБ, предел GitHub Pages 1 ГБ"; exit 1; }
export GIT_INDEX_FILE="$(git rev-parse --absolute-git-dir)/pages-index"; rm -f "$GIT_INDEX_FILE"
git --work-tree=dist add -A -f .; tree=$(git write-tree); rm -f "$GIT_INDEX_FILE"; unset GIT_INDEX_FILE
old=$(git rev-parse -q --verify refs/heads/gh-pages || true)
if [ -z "$old" ] || [ "$(git rev-parse "$old^{tree}")" != "$tree" ]; then
  git update-ref refs/heads/gh-pages "$(git commit-tree "$tree" ${old:+-p $old} -m "Сайт: $(git rev-parse --short HEAD)")"
fi
echo "gh-pages: $(git ls-tree -r --name-only gh-pages | wc -l) файлов, $mb МБ"
[ "$1" = push ] && git push origin main gh-pages
exit 0
