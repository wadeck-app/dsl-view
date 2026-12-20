'use strict';
// Queue subscriber (event on.github.workflow_run): a failed CI run of dsl-view becomes a task of the dsl-view task project,
// so a red CI is never found by chance. The event JSON arrives on stdin. Installed with:
//   queue sub add on.github.workflow_run --name ci-failure-task --type cli --scope project --when payload.action=completed --command "node <repo>/.claude/scripts/ci-failure-task.cjs"
const { execFileSync } = require('node:child_process');

// Only this repo: a task belongs to the project of the repo that broke. Another repo's failure is its owner's task, in its own task project.
const WATCHED_REPOS = ['wadeck-app/dsl-view'];
const TASK_PROJECT = 'dsl-view';

/** The task to create for an event, or null when the event is not a failed run of a watched repo's main branch. */
function taskFor(event) {
  const payload = event && event.payload;
  const run = payload && payload.workflow_run;
  if (!run || payload.action !== 'completed' || run.conclusion !== 'failure') {
    return null;
  }
  const repo = run.repository && run.repository.full_name;
  if (!WATCHED_REPOS.includes(repo) || run.head_branch !== 'main') {
    return null;
  }
  const sha7 = String(run.head_sha).slice(0, 7);
  // The commit title is free text: only a safe subset reaches the command line.
  const subject = String(run.display_title || '').replace(/[^A-Za-z0-9 ._:/()#-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  return {
    key: `CI FAILED ${repo.split('/')[1]}@${sha7}`,
    title: `CI FAILED ${repo.split('/')[1]}@${sha7}: ${subject}`,
    description: `Run ${run.html_url} failed on main (${run.name}). Read the failing step, reproduce locally, fix forward, then close this task.`,
  };
}

function main() {
  let input = '';
  process.stdin.on('data', chunk => (input += chunk)).on('end', () => {
    const task = taskFor(JSON.parse(input));
    if (task === null) {
      return;
    }
    // The idempotency key makes a redelivered event answer the first task instead of creating a second one.
    // shell: true is needed for task.cmd on Windows and joins the arguments unquoted: every argument is quoted here (none can contain a double quote, see taskFor).
    const args = ['new', task.title, '-p', TASK_PROJECT, '--description', task.description, '--requester', 'ci', '--idempotency-key', task.key.replace(/[^A-Za-z0-9._:-]/g, '-')];
    execFileSync('task', args.map(arg => `"${arg}"`), { encoding: 'utf8', shell: true });
  });
}

if (require.main === module) {
  main();
}

module.exports = { taskFor };
