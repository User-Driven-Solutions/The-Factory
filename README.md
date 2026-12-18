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

### Personal access token

Create a [fine-grained personal access token](https://github.com/settings/personal-access-tokens/new)
with an expiration and these settings:

- **Resource owner:** `User-Driven-Solutions`.
- **Repository access:** select the target repository (for example, `D365JS`).
  `The-Factory` is public and can be read without selecting it; include it if
  access to the source repository must be explicitly granted.
- **Repository permissions:**
  - **Contents: Read and write** to read files and create Git objects and a branch.
  - **Workflows: Read and write** to import the workflow's `.lock.yml` file.
  - **Pull requests: Read and write** to create the pull request.
  - **Metadata: Read-only** is granted automatically.

The token owner must already have write access to the target repository.
Organization policies may require an administrator to approve the token before
it can write. The token is held in the page's memory, sent only to
`api.github.com`, and discarded when the page is closed or reloaded.

Review the pull request before merging. Imports only copy the selected pair;
any shared files, configuration, secrets, permissions, and other dependencies
must be reviewed and configured separately in the target repository.

Run the focused checks with `npm test` (Node.js 20 or newer).
