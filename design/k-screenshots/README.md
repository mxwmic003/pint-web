# Design K screenshots

Taken on the TEST project at 390 px (iPhone), signed in as test account A, shown at 2× here as JPEG (to keep the repo small).
Main set: Welcome, Home, Market and Wallet, each `light`/`dark` × `motion`/`reduced` (reduced motion on).
`extra/`: other screens (Me, Explore, map, Portfolio, Plan a crawl, pub, Friends, drink), light (LAGER) and dark (STOUT,
9 Dec), with motion.

The test browser doesn't draw the frosted blur, so the tab bar looks see-through over content here; a real iPhone blurs it.

Retake (needs nothing else running on the test project for sign-in; changes nothing):

    K_OUT=design/k-screenshots K_SHOTS=1 E2E_READ_ONLY=1 npx playwright test --project=shots
    K_OUT=design/k-screenshots/extra K_SHOTS=1 K_EXTRA=1 E2E_READ_ONLY=1 npx playwright test --project=shots -g "(light|dark) motion"
    for f in design/k-screenshots/*.png design/k-screenshots/extra/*.png; do sips --resampleWidth 780 "$f" >/dev/null && sips -s format jpeg -s formatOptions 82 "$f" --out "${f%.png}.jpg" >/dev/null ; done; find design/k-screenshots -name "*.png" -delete
