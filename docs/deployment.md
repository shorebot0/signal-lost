# Manual GitHub Pages deployment

SIGNAL//LOST intentionally does not use GitHub Actions for deployment. Build the static site locally and publish the generated files to the `gh-pages` branch.

## One-time GitHub Pages setting

After the first successful static build has been published, open **Settings → Pages** and select:

- **Source:** Deploy from a branch
- **Branch:** `gh-pages`
- **Folder:** `/ (root)`

Save the setting. Do not enable Pages before the first built site is published; the branch is currently only a placeholder.

## Build locally

Requirements: a current Node.js LTS release and npm.

```bash
npm install
npm run typecheck
npm run build
```

Vite writes the production site to `dist/`. The Vite base path is configured as `/signal-lost/`, matching the project Pages URL.

## Publish without Actions

From the repository's local clone, publish the contents of `dist/` to the `gh-pages` branch:

```bash
git add .
git commit -m "your source change"
git push origin main

npm run build

git subtree split --prefix dist -b pages-build
git push origin pages-build:gh-pages --force
git branch -D pages-build
```

The subtree split publishes only the generated directory contents at the root of `gh-pages`. The force push is intentional because the deployment branch is generated output, not a source branch. Never force-push `main`.

## Important

- Do not add a Pages deployment workflow under `.github/workflows/`.
- Do not commit API secrets or private credentials into the browser application.
- GitHub Pages is static hosting. Any future server-side API proxy must be hosted separately.
