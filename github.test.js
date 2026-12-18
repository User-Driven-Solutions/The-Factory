import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient, workflowPairs } from './github.js';

function response(data, status = 200) {
  return { ok: status < 400, status, statusText: '', json: async () => data };
}

test('catalog lists only compiled workflow pairs', () => {
  assert.deepEqual(workflowPairs([
    { type: 'file', name: 'b.md' }, { type: 'file', name: 'b.lock.yml' },
    { type: 'file', name: 'a.md' }, { type: 'file', name: 'ordinary.yml' },
    { type: 'dir', name: 'a.lock.yml' },
  ]), [{ name: 'b', files: ['b.md', 'b.lock.yml'] }]);
});

test('empty source catalog and writable organization repositories', async () => {
  const client = createClient('test-token', async url => {
    if (url.endsWith('/repos/User-Driven-Solutions/The-Factory')) return response({ default_branch: 'main' });
    if (url.endsWith('/branches/main')) return response({ commit: { sha: 'source-sha' } });
    if (url.includes('/contents/')) return response({ message: 'Not Found' }, 404);
    if (url.includes('/orgs/')) return response([
      { name: 'target', full_name: 'User-Driven-Solutions/target', permissions: { push: true } },
      { name: 'readonly', full_name: 'User-Driven-Solutions/readonly', permissions: { push: false } },
      { name: 'archived', full_name: 'User-Driven-Solutions/archived', permissions: { push: true }, archived: true },
    ]);
    throw new Error(`Unexpected request: ${url}`);
  });
  assert.deepEqual((await client.catalog()).workflows, []);
  assert.deepEqual((await client.repositories()).map(repo => repo.name), ['target']);
});

test('imports both files at a pinned source revision in one pull request', async () => {
  const requests = [];
  const client = createClient('test-token', async (url, options) => {
    requests.push({ url, ...options });
    if (url.includes('/branches/')) return response({ commit: { sha: 'base', commit: { tree: { sha: 'base-tree' } } } });
    if (url.includes('/target/contents/')) return response({ message: 'Not Found' }, 404);
    if (url.includes('/The-Factory/contents/')) return response({ encoding: 'base64', content: 'aGVsbG8=' });
    if (url.endsWith('/git/blobs')) return response({ sha: `blob-${requests.length}` });
    if (url.endsWith('/git/trees')) return response({ sha: 'tree' });
    if (url.endsWith('/git/commits')) return response({ sha: 'commit' });
    if (url.endsWith('/git/refs')) return response({});
    if (url.endsWith('/pulls')) return response({ html_url: 'https://github.com/example/pull/1' });
    throw new Error(`Unexpected request: ${url}`);
  });
  const result = await client.importWorkflow(
    { full_name: 'User-Driven-Solutions/target', default_branch: 'main' },
    { sha: 'source-sha' }, { name: 'review', files: ['review.md', 'review.lock.yml'] },
  );
  assert.equal(result.html_url, 'https://github.com/example/pull/1');
  assert.equal(requests.filter(request => request.url.includes('/The-Factory/contents/') && request.url.endsWith('ref=source-sha')).length, 2);
  const tree = JSON.parse(requests.find(request => request.url.endsWith('/git/trees')).body);
  assert.equal(tree.base_tree, 'base-tree');
  assert.deepEqual(tree.tree.map(entry => entry.path), ['.github/workflows/review.md', '.github/workflows/review.lock.yml']);
  const pull = JSON.parse(requests.find(request => request.url.endsWith('/pulls')).body);
  assert.equal(pull.base, 'main');
  assert.match(pull.head, /^factory-import-/);
});

test('does not overwrite an existing target file', async () => {
  const requests = [];
  const client = createClient('test-token', async url => {
    requests.push(url);
    if (url.includes('/branches/')) return response({ commit: { sha: 'base', commit: { tree: { sha: 'tree' } } } });
    if (url.includes('/contents/')) return response({ name: 'review.md' });
    throw new Error(`Unexpected request: ${url}`);
  });
  await assert.rejects(client.importWorkflow(
    { full_name: 'User-Driven-Solutions/target', default_branch: 'main' },
    { sha: 'source' }, { name: 'review', files: ['review.md', 'review.lock.yml'] },
  ), /already contains/);
  assert.equal(requests.length, 2);
});

test('reports the created branch if pull request creation fails', async () => {
  const client = createClient('test-token', async url => {
    if (url.includes('/branches/')) return response({ commit: { sha: 'base', commit: { tree: { sha: 'tree' } } } });
    if (url.includes('/target/contents/')) return response({ message: 'Not Found' }, 404);
    if (url.includes('/The-Factory/contents/')) return response({ encoding: 'base64', content: 'aGVsbG8=' });
    if (url.endsWith('/git/blobs') || url.endsWith('/git/trees') || url.endsWith('/git/commits')) return response({ sha: 'sha' });
    if (url.endsWith('/git/refs')) return response({});
    if (url.endsWith('/pulls')) return response({ message: 'Forbidden' }, 403);
    throw new Error(`Unexpected request: ${url}`);
  });
  await assert.rejects(client.importWorkflow(
    { full_name: 'User-Driven-Solutions/target', default_branch: 'main' },
    { sha: 'source' }, { name: 'review', files: ['review.md', 'review.lock.yml'] },
  ), /branch factory-import-.*was created/);
});
