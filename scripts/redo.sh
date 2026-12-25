# Заново обрабатывает все готовые модели в три потока (после правок process.mjs или fixes.json)
cd "$(dirname "$0")/.."; ls public/models/*.glb | sed 's/.*models.//;s/.glb//' | grep -v temur | sort > raw/all.txt; split -n l/3 -d raw/all.txt raw/part_
for p in 00 01 02; do node scripts/process.mjs --part r$p $(cat raw/part_$p | tr '\n' ' ') > raw/redo_$p.log 2>&1 & done; wait; node scripts/merge-dims.mjs; cat raw/redo_0?.log | grep -E 'бережно|ОШИБКА'
