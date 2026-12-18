# The-Factory
An agentic control hub

## Import a workflow

Serve this directory over HTTP (for example, `python3 -m http.server 8000`) and open
`http://localhost:8000`. You can also host the static site on GitHub Pages.

The `Deploy to GitHub Pages` workflow publishes the site assets on every push to
`main`. In repository settings, set **Pages → Build and deployment → Source** to
**GitHub Actions**. The workflow publishes `index.html` and its required assets.

Enter a GitHub personal access token, load the catalog, and select a writable
User-Driven-Solutions repository and workflow. The app creates a branch and
pull request containing the workflow's `.md` source and `.lock.yml` file. It
does not overwrite existing files. The catalog is generated from matching pairs
in this repository's `.github/workflows` directory; it will be empty until
compiled agentic workflows are added.

The token needs access to The-Factory and the target repository. A fine-grained
token needs repository Contents (read and write), Workflows (read and write),
and Pull requests (read and write) permissions on the target, plus Contents
read access to the source. Organization policies may require token approval.
The token is held in the page's memory, sent only to `api.github.com`, and
discarded when the page is closed or reloaded.

Review the pull request before merging. Imports only copy the selected pair;
any shared files, configuration, secrets, permissions, and other dependencies
must be reviewed and configured separately in the target repository.

Run the focused checks with `npm test` (Node.js 20 or newer).
