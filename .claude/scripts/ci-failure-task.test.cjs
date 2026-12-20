'use strict';
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { taskFor } = require('./ci-failure-task.cjs');

const run = (over = {}, action = 'completed') => ({
  payload: {
    action,
    workflow_run: {
      conclusion: 'failure',
      head_branch: 'main',
      head_sha: 'abcdef1234567890',
      display_title: 'feat(x): add `y` $(rm -rf) now',
      html_url: 'https://github.com/wadeck-app/dsl-view/actions/runs/1',
      name: 'CI / Publish',
      repository: { full_name: 'wadeck-app/dsl-view' },
      ...over,
    },
  },
});

describe('ci-failure-task', () => {
  it('turns a failed main run of a watched repo into a task keyed by repo and sha', () => {
    const task = taskFor(run());
    assert.equal(task.key, 'CI FAILED dsl-view@abcdef1');
    assert.match(task.title, /^CI FAILED dsl-view@abcdef1: feat\(x\)/);
    assert.match(task.description, /actions\/runs\/1/);
  });

  it('keeps shell metacharacters of the commit title off the command line', () => {
    assert.doesNotMatch(taskFor(run()).title, /[`$|&;<>"']/);
  });

  it('ignores success, cancelled, other branches, unwatched repos (agent-manager included) and non-completed events', () => {
    assert.equal(taskFor(run({ conclusion: 'success' })), null);
    assert.equal(taskFor(run({ conclusion: 'cancelled' })), null);
    assert.equal(taskFor(run({ head_branch: 'feature' })), null);
    assert.equal(taskFor(run({ repository: { full_name: 'wadeck-app/other' } })), null);
    assert.equal(taskFor(run({}, 'in_progress')), null);
    assert.equal(taskFor({}), null);
  });
});
