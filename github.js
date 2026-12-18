const API = 'https://api.github.com';
const ORG = 'User-Driven-Solutions';
const SOURCE = `${ORG}/The-Factory`;
const WORKFLOWS = '.github/workflows';

export function workflowPairs(entries) {
  const files = new Set(entries.filter(entry => entry.type === 'file').map(entry => entry.name));
  return [...files]
    .filter(name => name.endsWith('.md') && files.has(`${name.slice(0, -3)}.lock.yml`))
    .sort()
    .map(name => ({ name: name.slice(0, -3), files: [name, `${name.slice(0, -3)}.lock.yml`] }));
}

export function createClient(token, fetchImpl = fetch) {
  async function request(path, options = {}) {
    const response = await fetchImpl(`${API}${path}`, {
      ...options,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: 'Bearer ' + token,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      },
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(`GitHub API (${response.status}): ${error.message || response.statusText}`);
    }
    return response.json();
  }

  async function list(path) {
    const result = [];
    for (let page = 1; ; page++) {
      const items = await request(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`);
      result.push(...items);
      if (items.length < 100) return result;
    }
  }

  async function catalog() {
    const source = await request(`/repos/${SOURCE}`);
    const branch = await request(`/repos/${SOURCE}/branches/${encodeURIComponent(source.default_branch)}`);
    source.sha = branch.commit.sha;
    let entries;
    try {
      entries = await request(`/repos/${SOURCE}/contents/${WORKFLOWS}?ref=${encodeURIComponent(source.sha)}`);
    } catch (error) {
      if (!error.message.startsWith('GitHub API (404)')) throw error;
      entries = [];
    }
    return { source, workflows: workflowPairs(entries) };
  }

  async function repositories() {
    const repos = await list(`/orgs/${ORG}/repos?type=all`);
    return repos.filter(repo => repo.full_name.toLowerCase() !== SOURCE.toLowerCase() && repo.permissions?.push && !repo.archived)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async function importWorkflow(repo, source, workflow) {
    const target = `/repos/${repo.full_name}`;
    const branch = await request(`${target}/branches/${encodeURIComponent(repo.default_branch)}`);
    const baseSha = branch.commit.sha;
    const baseTree = branch.commit.commit.tree.sha;
    for (const file of workflow.files) {
      try {
        await request(`${target}/contents/${WORKFLOWS}/${encodeURIComponent(file)}?ref=${encodeURIComponent(baseSha)}`);
        throw new Error(`The target already contains ${WORKFLOWS}/${file}. No files were changed.`);
      } catch (error) {
        if (!error.message.startsWith('GitHub API (404)')) throw error;
      }
    }

    const tree = [];
    for (const file of workflow.files) {
      const content = await request(`/repos/${SOURCE}/contents/${WORKFLOWS}/${encodeURIComponent(file)}?ref=${encodeURIComponent(source.sha)}`);
      if (content.encoding !== 'base64' || !content.content) throw new Error(`Unable to read ${file} from the source repository.`);
      const blob = await request(`${target}/git/blobs`, {
        method: 'POST', body: JSON.stringify({ content: content.content.replace(/\s/g, ''), encoding: 'base64' }),
      });
      tree.push({ path: `${WORKFLOWS}/${file}`, mode: '100644', type: 'blob', sha: blob.sha });
    }
    const newTree = await request(`${target}/git/trees`, {
      method: 'POST', body: JSON.stringify({ base_tree: baseTree, tree }),
    });
    const commit = await request(`${target}/git/commits`, {
      method: 'POST', body: JSON.stringify({ message: `Import ${workflow.name} workflow`, tree: newTree.sha, parents: [baseSha] }),
    });
    const branchName = `factory-import-${crypto.randomUUID()}`;
    await request(`${target}/git/refs`, {
      method: 'POST', body: JSON.stringify({ ref: `refs/heads/${branchName}`, sha: commit.sha }),
    });
    try {
      return await request(`${target}/pulls`, {
        method: 'POST',
        body: JSON.stringify({
          title: `Import ${workflow.name} workflow`,
          head: branchName,
          base: repo.default_branch,
          body: `Imports the ${workflow.name} agentic workflow from ${SOURCE}.\n\nReview the workflow and configure its required imports, secrets, permissions, and other dependencies before enabling it.`,
        }),
      });
    } catch (error) {
      throw new Error(`${error.message} The branch ${branchName} was created in ${repo.full_name}; open a pull request for it manually or delete it.`);
    }
  }

  return { catalog, repositories, importWorkflow };
}
