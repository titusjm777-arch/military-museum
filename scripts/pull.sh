# Разбирает пришедшие архивы и сразу обрабатывает модели. node-скрипты сами знают, чего не хватает.
# bash scripts/pull.sh <сколько готовых нужно> <сколько минут тишины терпеть>
goal=${1:-267}; quiet=$(( ${2:-30} * 2 )); p=0; s=0
while :; do
  if ls "$HOME"/Downloads/*.zip "$HOME"/Downloads/*.glb >/dev/null 2>&1; then node scripts/ingest.mjs > raw/ingest.log 2>&1; fi
  node scripts/process.mjs >> raw/process.log 2>&1
  n=$(ls public/models/*.glb | wc -l); [ "$n" -ge "$goal" ] && break
  if [ "$n" = "$p" ]; then s=$((s+1)); else s=0; fi; p=$n; [ "$s" -ge "$quiet" ] && break; sleep 30
done
echo "готовых $n из $goal"; tail -1 raw/ingest.log; grep ОШИБКА raw/process.log | sort -u | tail
