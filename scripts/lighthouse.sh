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
npx --yes lighthouse@12 "http://localhost:4318/pint-web/#/welcome" --quiet --chrome-flags="--headless=new" \
  --only-categories=performance,accessibility,best-practices,seo --form-factor=mobile \
  --output=json --output=html --output-path=logs/lighthouse-start
node -e 'const r=require("./logs/lighthouse-start.report.json");for(const [k,c] of Object.entries(r.categories))console.log(k,Math.round(c.score*100));for(const a of ["first-contentful-paint","largest-contentful-paint","total-blocking-time","cumulative-layout-shift","speed-index"])console.log(a,r.audits[a].displayValue)'
