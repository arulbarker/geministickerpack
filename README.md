# geministickerpack (CDN artifacts)

Auto-generated CDN assets for the StickerPack Studio Canvas deployment.

Source of truth: `index.html` in the local private project `stickerpack_gemini`.
Built by `scripts/build-cdn.mjs` in that repo. Do not edit files here by hand -
changes will be overwritten on the next build.

Files:
- `bundle-classic.js` - concatenated inline classic <script> blocks (app IIFE)
- `bundle-module.js` - inline type="module" script (empty if none)
- `styles.css` - extracted <style> contents
- `body.html` - <body> innerHTML (login overlay, template grids, modals)
- `bootstrap.js` - runtime loader chained by the Canvas shell HTML

Served via jsDelivr at:
```
https://cdn.jsdelivr.net/gh/arulbarker/geministickerpack@main/<file>
```

Last build: 2026-07-29T02:02:17.016Z
