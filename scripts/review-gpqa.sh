#!/bin/sh
# Offline review on the operator Mac. Never attach to a running database.
set -eu
cd "$(dirname "$0")/.."
umask 077
export VECLIB_MAXIMUM_THREADS=1 OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 TOKENIZERS_PARALLELISM=false

review() {
  nice -n 16 uv run --offline --no-project --python 3.12 --index-url https://pypi.org/simple \
    --with numpy==2.5.5 --with tokenizers==0.23.3 python -B benchmark/gpqa_semantics.py "$@"
}

test "$(/usr/sbin/sysctl -n kern.memorystatus_vm_pressure_level)" -lt 4 || {
  echo 'Critical memory pressure. Review deferred.' >&2
  exit 1
}
case "$*" in
  --packet-only) review --packet-only; exit ;;
  --postgres) ;;
  *) echo 'Usage: sh scripts/review-gpqa.sh --packet-only | --postgres' >&2; exit 2 ;;
esac

cluster="$HOME/.local/share/qwentum/semantic-pg18"
export PGDATA="$cluster/data" PGHOST="$cluster/socket" PGPORT=55476 PGDATABASE=qwentum
unset PGSERVICE PGSERVICEFILE PGPASSWORD PGUSER PGHOSTADDR PGOPTIONS
test "$(cat "$PGDATA/PG_VERSION")" = 18
test ! -e "$PGDATA/postmaster.pid"
test -z "$(postgres -C listen_addresses)"
test "$(postgres -C unix_socket_directories)" = "$PGHOST"
test "$(postgres -C port)" = "$PGPORT"
nice -n 16 pg_ctl -l "$cluster/local.log" -w start
trap 'pg_ctl -m fast -w stop' EXIT
review --postgres "$PGHOST"
