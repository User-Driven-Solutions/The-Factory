import { createClient } from './github.js';

const token = document.querySelector('#token');
const connect = document.querySelector('#connect');
const repository = document.querySelector('#repository');
const workflow = document.querySelector('#workflow');
const importButton = document.querySelector('#import');
const status = document.querySelector('#status');
const link = document.querySelector('#pull-request');
let client;
let catalog;
let repositories = [];

function options(select, items, label) {
  select.replaceChildren();
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = label;
  select.append(placeholder);
  for (const item of items) {
    const option = document.createElement('option');
    option.value = item.name;
    option.textContent = item.name;
    select.append(option);
  }
  select.disabled = items.length === 0;
}

function updateImport() {
  importButton.disabled = !repository.value || !workflow.value;
}

repository.addEventListener('change', updateImport);
workflow.addEventListener('change', updateImport);
token.addEventListener('input', () => {
  client = null;
  repository.disabled = true;
  workflow.disabled = true;
  importButton.disabled = true;
});

connect.addEventListener('click', async () => {
  const value = token.value.trim();
  if (!value) {
    status.textContent = 'Enter a GitHub token to continue.';
    return;
  }
  connect.disabled = true;
  token.disabled = true;
  repository.disabled = true;
  workflow.disabled = true;
  importButton.disabled = true;
  link.hidden = true;
  status.textContent = 'Loading repositories and workflows…';
  try {
    client = createClient(value);
    [catalog, repositories] = await Promise.all([client.catalog(), client.repositories()]);
    options(repository, repositories, repositories.length ? 'Select a repository' : 'No writable repositories found');
    options(workflow, catalog.workflows, catalog.workflows.length ? 'Select a workflow' : 'No compiled workflows found');
    status.textContent = catalog.workflows.length ? 'Choose a repository and workflow.' : 'The Factory has no compiled agentic workflows to import yet.';
  } catch (error) {
    client = null;
    status.textContent = error.message;
  } finally {
    connect.disabled = false;
    token.disabled = false;
  }
});

importButton.addEventListener('click', async () => {
  const selectedRepo = repositories.find(item => item.name === repository.value);
  const selectedWorkflow = catalog.workflows.find(item => item.name === workflow.value);
  if (!client || !selectedRepo || !selectedWorkflow) return;
  connect.disabled = true;
  token.disabled = true;
  repository.disabled = true;
  workflow.disabled = true;
  importButton.disabled = true;
  link.hidden = true;
  status.textContent = 'Creating import pull request…';
  try {
    const pull = await client.importWorkflow(selectedRepo, catalog.source, selectedWorkflow);
    link.href = pull.html_url;
    link.hidden = false;
    status.textContent = 'Pull request created. Review it before merging.';
  } catch (error) {
    status.textContent = error.message;
  } finally {
    connect.disabled = false;
    token.disabled = false;
    repository.disabled = false;
    workflow.disabled = false;
    updateImport();
  }
});
