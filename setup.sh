#!/usr/bin/env bash
# One-time setup: checks Node, installs dependencies, creates .env
set -euo pipefail
cd "$(dirname "$0")"

node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 22 ? 0 : 1)' 2>/dev/null \
  || { echo "Node.js 22 or newer is required"; exit 1; }

npm ci

if [ ! -f .env ]; then
  secret=$(node -e 'console.log(require("crypto").randomBytes(32).toString("hex"))')
  printf 'JSECRET=%s\nJWT_EXPIRATION_TIME=8h\n' "$secret" > .env
  echo "Created .env with a random JSECRET"
fi

echo "Done. Start the app with ./run.sh"
