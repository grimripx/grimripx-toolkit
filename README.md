# GRIMRIPX-GITHUB V12.0 — Source edition

Run from this folder: `py -m http.server 8000 --bind 127.0.0.1` (Windows) or `python3 -m http.server 8000 --bind 127.0.0.1`. Open http://localhost:8000. Do not open index.html via file://: iframe parent theme/resize access may be blocked. Alternatively deploy the entire folder to GitHub Pages.

CSS numbered files preserve the original cascade order; workspace-01.css is the original main style block, later files are successive overrides. JS files preserve original script order and classic-script scope. Modules retain separate documents. Compressor CSP permits same-origin external CSS/JS in addition to original permissions. Existing CDN dependencies remain. No business logic intentionally changed. Node syntax checks passed; browser behavior not tested.
