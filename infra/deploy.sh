#!/usr/bin/env bash
# Testdan o'tgan commit ni serverga chiqaradi. GitHub Actions kaliti faqat shu faylni ishga tushiradi
# (~/.ssh/authorized_keys dagi command=...). Qo'lda: infra/deploy.sh <commit>
# .env va baza volume lariga tegmaydi. Chiqish matni GitHub da hammaga ko'rinadi, log va sir chiqarmang.
set -euo pipefail

main() {
  local sha="${SSH_ORIGINAL_COMMAND:-${1:-}}"
  local backups=/root/ironex-db-backups
  local before service

  if [[ ! "$sha" =~ ^[0-9a-f]{40}$ ]]; then
    echo "Commit raqami noto'g'ri" >&2
    exit 1
  fi

  cd "$(dirname "$(readlink -f "$0")")/.."
  exec 9>/tmp/ironex-deploy.lock
  flock 9

  git fetch --quiet origin main
  if ! git merge-base --is-ancestor "$sha" origin/main; then
    echo "Bu commit main da yo'q" >&2
    exit 1
  fi

  # Migratsiyani orqaga qaytarib bo'lmasligi mumkin: avval nusxa, oxirgi 10 tasi saqlanadi
  mkdir -p -m 700 "$backups"
  (
    umask 077
    file="$backups/$(date -u +%Y%m%d-%H%M%S)-${sha:0:7}.dump"
    docker compose exec -T db sh -c 'pg_dump -Fc -U "$POSTGRES_USER" "$POSTGRES_DB"' \
      < /dev/null > "$file.part"
    mv "$file.part" "$file"
  )
  ls -1t "$backups"/*.dump | tail -n +11 | xargs -r rm --

  # --ff-only: serverda qo'lda qilingan o'zgarish bo'lsa, uni o'chirmaydi, xato bilan to'xtaydi
  before="$(git rev-parse HEAD)"
  git merge --ff-only --quiet "$sha"

  # up healthcheck larni kutadi: api yoki web ishga tushmasa, xato qaytadi
  docker compose up -d --build --remove-orphans --quiet-pull
  if ! git diff --quiet "$before" HEAD -- infra/Caddyfile; then
    docker compose restart proxy
  fi

  curl -fsS --retry 10 --retry-delay 2 --retry-all-errors -o /dev/null http://127.0.0.1:8080/api/v1/health
  curl -fsS --retry 10 --retry-delay 2 --retry-all-errors -o /dev/null http://127.0.0.1:8080/
  for service in api web worker beat bot proxy; do
    if [ -z "$(docker compose ps -q --status running "$service")" ]; then
      echo "$service ishlamayapti" >&2
      exit 1
    fi
  done

  docker image prune -f --filter label=com.docker.compose.project=ironex > /dev/null
  echo "Serverda: $(git log -1 --format='%h %s')"
}

# Fayl deploy paytida yangilanadi: bash uni to'liq o'qib bo'lgach ishga tushadi
main "$@"; exit
