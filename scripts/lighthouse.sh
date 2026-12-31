#!/bin/zsh
# Lighthouse mobile on the start page of a production build served locally (the Standard: 90+, 95 with the opening).
# A browser run: ~/bin/mac-test-queue run "Pint Trader web" -- zsh scripts/lighthouse.sh
set -e
cd "$(dirname "$0")/.."
mkdir -p logs
npx vite build >/dev/null
npx vite preview --port 4318 --strictPort >/dev/null 2>&1 &
PREVIEW=$!
trap "kill $PREVIEW 2>/dev/null" EXIT
sleep 3
# this Mac's Chrome resolves the server to its private tailnet address and blocks it (the page would show the break
# page): map it to its public address, given when run (API_HOST=…), as real phones see it
MAP=""
if [ -n "$API_HOST" ]; then IP=$(dig +short @1.1.1.1 "$API_HOST" | grep -E '^[0-9.]+$' | head -1); MAP="--host-resolver-rules=MAP $API_HOST $IP"; fi
npx --yes lighthouse@12 "http://localhost:4318/pint-web/#/welcome" --quiet --chrome-flags="--headless=new $MAP" \
  --only-categories=performance,accessibility,best-practices,seo --form-factor=mobile \
  --output=json --output=html --output-path=logs/lighthouse-start
node -e 'const r=require("./logs/lighthouse-start.report.json");for(const [k,c] of Object.entries(r.categories))console.log(k,Math.round(c.score*100));for(const a of ["first-contentful-paint","largest-contentful-paint","total-blocking-time","cumulative-layout-shift","speed-index"])console.log(a,r.audits[a].displayValue)'
