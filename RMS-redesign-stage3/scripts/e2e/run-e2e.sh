#!/bin/bash
# Starts API (:5000) + web (:3111) against the local replica set, runs e2e.mjs, stops both.
# Everything must start AND be used inside one command in the sandbox (background jobs are
# killed when a tool call ends). `pkill -f "[x]yz"` bracket trick avoids killing this shell.
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
pkill -f "[d]ist/server.js" 2>/dev/null; pkill -f "[n]ext start" 2>/dev/null; pkill -f "[n]ext-server" 2>/dev/null
"$ROOT/scripts/e2e/start-mongo.sh" >/dev/null
export MONGODB_URI="mongodb://127.0.0.1:27018/rms_e2e_$(date +%s)?directConnection=true&replicaSet=rs0" PORT=5000 NODE_ENV=development
(cd "$ROOT/apps/api" && nohup node dist/server.js >/tmp/api.log 2>&1 &)
for i in $(seq 1 40); do curl -sf localhost:5000/api/v1/health >/dev/null && break; sleep 0.5; done
(cd "$ROOT/apps/web" && nohup npx next start -p 3111 >/tmp/next.log 2>&1 &)
for i in $(seq 1 40); do curl -sf localhost:3111/login -o /dev/null && break; sleep 0.5; done
node --experimental-strip-types --no-warnings "$ROOT/scripts/e2e/e2e.mjs"; code=$?
pkill -f "[d]ist/server.js"; pkill -f "[n]ext start"; pkill -f "[n]ext-server"; exit $code
