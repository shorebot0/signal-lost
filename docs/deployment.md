# Manual GitHub Pages deployment

SIGNAL//LOST uses plain static web files. No compilation, package installation, or GitHub Actions workflow is needed.

## Local preview

Open `index.html` in a browser, or run a local static server if browser features require an HTTP origin.

For example, with Python installed:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Publish without Actions

1. Commit source changes to `main`.
2. Copy the static site files (starting with `index.html`, `styles.css`, `app.js`, and any required assets) to the root of the `gh-pages` branch.
3. Push the `gh-pages` branch.
4. In repository **Settings → Pages**, choose **Deploy from a branch**, branch `gh-pages`, folder `/ (root)`.

The public project URL will be:

`https://shorebot0.github.io/signal-lost/`

## Important

- Do not add a Pages deployment workflow under `.github/workflows/`.
- Do not publish the source repository root if it contains files that should not be public.
- Do not commit API secrets or private credentials into browser JavaScript.
- GitHub Pages is static hosting. Any future server-side API proxy must be hosted separately.
