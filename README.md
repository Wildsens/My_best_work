# WILDSEN

Personal portfolio of Android applications, browser tools, Dungeons & Dragons tabletop tools, and design work.

- [Live portfolio](https://wildsens.github.io/My_best_work/)
- [Android app: WILDSEN Today](https://wildsens.github.io/My_best_work/wildsen-today/)
- [Official signed Android release](https://github.com/Wildsens/wildsen-today/releases/latest)

## Development

Use the locked npm dependencies. Build and test before deploying to GitHub Pages.

```sh
npm ci
npm run build
node --test scripts/*.test.js
npm run preview
```

The build emits independent entry pages, canonical links, social previews and a sitemap for the portfolio's routes. Existing CI checks the site before deployment.