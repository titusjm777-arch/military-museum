# Разбирает пришедшие архивы и сразу обрабатывает модели. node-скрипты сами знают, чего не хватает.
# bash scripts/pull.sh <сколько готовых нужно> <сколько минут тишины терпеть после первой новой модели> <сколько часов ждать всего>
goal=${1:-267}; quiet=$(( ${2:-15} * 60 )); end=$(( $(date +%s) + ${3:-20} * 3600 ))
count() { ls public/models/*.glb | wc -l; }; n0=$(count); p=$n0; t=$(date +%s)
while :; do
  if ls "$HOME"/Downloads/*.zip "$HOME"/Downloads/*.glb >/dev/null 2>&1; then node scripts/ingest.mjs > raw/ingest.log 2>&1; fi
  node scripts/process.mjs >> raw/process.log 2>&1
  n=$(count); now=$(date +%s); [ "$n" != "$p" ] && t=$now; p=$n
  [ "$n" -ge "$goal" ] || [ "$now" -ge "$end" ] && break; [ "$n" -gt "$n0" ] && [ $((now - t)) -ge "$quiet" ] && break; sleep 30
done
echo "готовых $n из $goal, новых $((n - n0))"; tail -1 raw/ingest.log; grep ОШИБКА raw/process.log | sort -u | tail
