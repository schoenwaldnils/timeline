#!/bin/sh
# Makes a new git worktree ready for `pnpm dev`: .env, dependencies and a
# database of its own with sample entries. T3 Code runs it through the Setup
# action in t3.json; in any other worktree run `sh scripts/setup-worktree.sh`.
# Safe to run again.
set -eu

cd "$(dirname "$0")/.."
worktree=$(pwd -P)
# The main checkout is the folder that holds the shared .git directory.
main=$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")

if [ "$(git rev-parse --path-format=absolute --git-dir)" = "$main/.git" ]; then
  echo 'This is the main checkout, not a worktree: see "Local development" in readme.md.' >&2
  exit 1
fi

# Each worktree gets its own database: the dev server changes the schema to
# match the branch, so a shared one would get the changes of every branch.
if [ ! -e .env ]; then
  name=$(basename "$worktree" | tr '[:upper:]' '[:lower:]' | tr -cs 'a-z0-9\n' '_' | cut -c1-54)
  # An old setup linked .env to the main checkout, which can leave a dead link.
  rm -f .env
  sed "s#^\(POSTGRES_URL=.*/\)worktree_db\$#\1worktree_$name#" .env.worktree > .env
fi
url=$(sed -n 's/^POSTGRES_URL=//p' .env)
database=${url##*/}

# CI=true: pnpm must not wait for an answer in an unattended terminal.
CI=true pnpm install --frozen-lockfile

case $database in
  worktree_*) ;;
  *)
    echo 'Ready, without sample entries: .env does not name a worktree_ database.'
    exit 0
    ;;
esac

# All checkouts share one Postgres container; leave it alone when it runs.
if [ -z "$(docker compose ps --quiet --status running postgres)" ]; then
  docker compose up --detach --wait postgres
fi

psql() {
  docker compose exec -T postgres psql -U postgres -v ON_ERROR_STOP=1 -At "$@" < /dev/null
}
if [ -z "$(psql -c "SELECT 1 FROM pg_database WHERE datname = '$database'")" ]; then
  psql -c "CREATE DATABASE $database"
fi
# The seed adds entries only to a database without any. In development mode
# Payload first creates the tables from the collections, as the dev server does.
# Tables from the migrations can differ, and the dev server then asks a question.
entries=$(psql -d "$database" -c 'SELECT (SELECT count(*) FROM person) + (SELECT count(*) FROM "time") + (SELECT count(*) FROM event)' 2>/dev/null || echo none)
case $entries in
  none | 0) TEST_POSTGRES_URL=$url NODE_ENV=development pnpm exec tsx scripts/seed-test-data.ts ;;
  *) echo "Database $database already has entries." ;;
esac

echo 'Ready: start the server with "pnpm dev".'
