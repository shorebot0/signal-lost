# Manual GitHub Pages deployment

SIGNAL//LOST intentionally does not use GitHub Actions for deployment. Build the static site locally and publish the generated files to the `gh-pages` branch.

## One-time GitHub Pages setting

In the repository, open **Settings → Pages** and select:

- **Source:** Deploy from a branch
- **Branch:** `gh-pages`
- **Folder:** `/ (root)`

Save the setting. GitHub Pages will publish the contents of that branch.

## Build locally

Requirements: a current Node.js LTS release and npm.

```bash
npm install
npm run typecheck
npm run build
```

Vite writes the production site to `dist/`. The Vite base path is configured as `/signal-lost/`, matching the project Pages URL.

## Publish without Actions

From the repository's local clone, publish the contents of `dist/` to the `gh-pages` branch. One option is the `git subtree` workflow below:

```bash
git add .
git commit -m "your source change"
git push origin main

npm run build

git subtree push --prefix dist origin gh-pages
```

The subtree command publishes the generated directory contents as the root of `gh-pages`. If the branch has not yet received a built site, the first publication may require creating the branch from the built output instead (for example, with a temporary worktree). Do not publish the source repository root to Pages.

## Important

- Do not add a Pages deployment workflow under `.github/workflows/`.
- Do not commit API secrets or private credentials into the browser application.
- GitHub Pages is static hosting. Any future server-side API proxy must be hosted separately.
