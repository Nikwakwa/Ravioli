import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
const commitMsgPath = resolve(root, '.commit-msg');
const pkgPath = resolve(root, 'package.json');
const SHIP_BRANCH = 'main';

function git(...args) {
  return execFileSync('git', args, { cwd: root, stdio: 'pipe', encoding: 'utf8' }).trim();
}

function gitInherit(...args) {
  execFileSync('git', args, {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, GIT_EDITOR: ':' },
  });
}

/** Runs git with visible output and reports success instead of throwing. */
function gitInheritOk(...args) {
  try {
    gitInherit(...args);
    return true;
  } catch {
    return false;
  }
}

/** Runs git quietly and reports success instead of throwing. */
function gitOk(...args) {
  try {
    execFileSync('git', args, { cwd: root, stdio: 'pipe' });
    return true;
  } catch {
    return false;
  }
}

function fail(message) {
  console.error(`\n✖ ${message}`);
  process.exit(1);
}

function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

const gitDir = resolve(root, git('rev-parse', '--git-dir'));
const rebaseInProgress = () =>
  existsSync(resolve(gitDir, 'rebase-merge')) || existsSync(resolve(gitDir, 'rebase-apply'));
const mergeInProgress = () => existsSync(resolve(gitDir, 'MERGE_HEAD'));

/** Stops if any conflicted file still contains conflict markers. */
function assertConflictsResolved() {
  const unmerged = git('diff', '--name-only', '--diff-filter=U').split('\n').filter(Boolean);
  const stillBroken = unmerged.filter((file) => {
    const path = resolve(root, file);
    if (!existsSync(path)) return false;
    return /^(<<<<<<<|>>>>>>>)( |$)/m.test(readFileSync(path, 'utf8'));
  });
  if (stillBroken.length) {
    fail(
      `These files still have conflict markers:\n  ${stillBroken.join('\n  ')}\n` +
        'Fix them, then run `node scripts/ship.mjs` again.',
    );
  }
}

const conflictHelp =
  'Nothing was pushed. Fix the conflicted files, then run `node scripts/ship.mjs` again ' +
  '(or undo with `git rebase --abort` / `git merge --abort`).';

// 1. Read package.json version and sync public/version.json to it
const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
const versionTag = pkg.version ? `v${pkg.version}` : null;
if (versionTag) {
  const versionJsonPath = resolve(root, 'public', 'version.json');
  writeFileSync(versionJsonPath, JSON.stringify({ version: versionTag }, null, 2) + '\n');
}

// 2. Commit: finish an interrupted rebase or merge, or make a normal commit
if (rebaseInProgress()) {
  assertConflictsResolved();
  gitInherit('add', '-A');
  // Replayed commits keep their own messages, so .commit-msg (if any) is kept for later.
  try {
    gitInherit('-c', 'core.editor=:', 'rebase', '--continue');
  } catch {
    fail(`The rebase hit another conflict. ${conflictHelp}`);
  }
} else if (mergeInProgress()) {
  assertConflictsResolved();
  gitInherit('add', '-A');
  if (existsSync(commitMsgPath) && readFileSync(commitMsgPath, 'utf8').trim()) {
    gitInherit('commit', '-F', commitMsgPath);
    unlinkSync(commitMsgPath);
  } else {
    gitInherit('commit', '--no-edit');
  }
}

// Any interrupted rebase/merge is finished now, so we must be on the ship branch.
const currentBranch = gitOk('symbolic-ref', '-q', 'HEAD') ? git('symbolic-ref', '--short', 'HEAD') : null;
if (currentBranch !== SHIP_BRANCH) {
  fail(
    `You're on ${currentBranch ? `"${currentBranch}"` : 'no branch'}, not "${SHIP_BRANCH}". ` +
      `Switch with \`git checkout ${SHIP_BRANCH}\` (merge your work into it first), then run this again.`,
  );
}

gitInherit('add', '-A');
let hasStagedChanges = !gitOk('diff', '--cached', '--quiet');
if (hasStagedChanges) {
  if (existsSync(commitMsgPath)) {
    const msg = readFileSync(commitMsgPath, 'utf8').trim();
    if (!msg) fail('.commit-msg is empty.');
    gitInherit('commit', '-F', commitMsgPath);
    unlinkSync(commitMsgPath);
  } else {
    gitInherit('commit', '-m', versionTag ? `chore: release ${versionTag}` : 'chore: update');
  }
} else if (existsSync(commitMsgPath)) {
  unlinkSync(commitMsgPath);
}

// 3. Catch up with origin before pushing.
//    - already up to date / ahead: nothing to do
//    - only behind: fast-forward
//    - diverged with merge commits of our own: merge (a rebase would flatten them and
//      make you re-solve the conflicts they already resolved)
//    - diverged, plain commits: rebase for a tidy history
//    Any conflict stops the script before pushing.
try {
  gitInherit('fetch', 'origin', SHIP_BRANCH);
} catch {
  fail(`Couldn't fetch origin/${SHIP_BRANCH}. Nothing was pushed.`);
}
const upstream = git('rev-parse', 'FETCH_HEAD');
if (gitOk('merge-base', '--is-ancestor', upstream, 'HEAD')) {
  // Up to date or ahead.
} else if (gitOk('merge-base', '--is-ancestor', 'HEAD', upstream)) {
  console.log(`Fast-forwarding to origin/${SHIP_BRANCH}...`);
  gitInherit('merge', '--ff-only', upstream);
} else if (git('rev-list', '--merges', `${upstream}..HEAD`)) {
  console.log(`Your ${SHIP_BRANCH} has merge commits; merging origin/${SHIP_BRANCH} into it...`);
  try {
    gitInherit('merge', '--no-edit', '-m', `Merge origin/${SHIP_BRANCH}`, upstream);
  } catch {
    fail(`Merging origin/${SHIP_BRANCH} hit conflicts. ${conflictHelp}`);
  }
} else {
  console.log(`Rebasing onto origin/${SHIP_BRANCH}...`);
  try {
    gitInherit('rebase', upstream);
  } catch {
    fail(`Rebasing onto origin/${SHIP_BRANCH} hit conflicts. ${conflictHelp}`);
  }
}

// 4. Tag the commit being shipped (after syncing, so the tag lands on the final commit)
let tagOnRemote = false;
if (versionTag) {
  tagOnRemote = gitOk('ls-remote', '--exit-code', '--tags', 'origin', `refs/tags/${versionTag}`);
  const tagExists = gitOk('rev-parse', '-q', '--verify', `refs/tags/${versionTag}`);
  if (!tagExists) {
    gitInherit('tag', versionTag);
    console.log(`Created tag ${versionTag}`);
  } else if (!tagOnRemote && !gitOk('merge-base', '--is-ancestor', versionTag, 'HEAD')) {
    // Left over from an earlier run whose commit was rewritten; move it to what we ship now.
    gitInherit('tag', '-f', versionTag);
    console.log(`Moved tag ${versionTag} to the current commit`);
  }
}

function pushTag() {
  if (!versionTag || tagOnRemote) return;
  try {
    gitInherit('push', 'origin', `refs/tags/${versionTag}`);
  } catch {
    console.warn(
      `Warning: couldn't push tag ${versionTag}. The app is shipped; push it later with \`git push origin ${versionTag}\`.`,
    );
  }
}

// 5. Push. If direct pushes to main are blocked, ship through a pull request instead.
if (gitInheritOk('push', 'origin', SHIP_BRANCH)) {
  console.log(`Pushed ${SHIP_BRANCH}.`);
  pushTag();
} else {
  shipViaPullRequest();
  pushTag();
}

/** owner/repo from the origin URL (https or ssh). */
function repoSlug() {
  const url = git('remote', 'get-url', 'origin');
  const match = url.match(/github\.com[:/]([^/]+)\/([^/]+?)(?:\.git)?\/?$/) ?? url.match(/\/([^/]+)\/([^/]+?)(?:\.git)?\/?$/);
  if (!match) fail(`Couldn't work out the GitHub repo from origin (${url}).`);
  return `${match[1]}/${match[2]}`;
}

/** GitHub REST call through the gh CLI (REST works everywhere, including cloud sessions). */
function ghApi(method, path, fields = {}) {
  const args = ['api', '-X', method, path];
  for (const [key, value] of Object.entries(fields)) args.push('-f', `${key}=${value}`);
  const out = execFileSync('gh', args, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' });
  return out.trim() ? JSON.parse(out) : null;
}

function shipViaPullRequest() {
  const repo = repoSlug();
  const owner = repo.split('/')[0];
  const branch = `ship-${versionTag || Date.now()}`;
  // Name the PR after the release, or after the commit when this version was already released.
  const title = versionTag && !tagOnRemote ? `Release ${versionTag}` : git('log', '-1', '--format=%s');
  console.warn(`Direct push to ${SHIP_BRANCH} blocked; shipping via branch ${branch}...`);

  try {
    gitInherit('push', '-f', 'origin', `HEAD:refs/heads/${branch}`);
  } catch {
    fail(`Couldn't push branch ${branch}. Nothing was shipped.`);
  }

  let pr;
  try {
    const open = ghApi('GET', `repos/${repo}/pulls?state=open&base=${SHIP_BRANCH}&head=${owner}:${branch}`);
    pr = open?.[0] ?? ghApi('POST', `repos/${repo}/pulls`, { title, head: branch, base: SHIP_BRANCH, body: title });
  } catch (error) {
    fail(`Couldn't open a pull request for ${branch}: ${error.stderr || error.message}`);
  }
  console.log(`Pull request: ${pr.html_url}`);

  // GitHub may still be checking mergeability right after the PR opens, so retry briefly.
  let merged = false;
  let lastError = '';
  for (let attempt = 0; attempt < 6 && !merged; attempt++) {
    if (attempt) sleep(3000);
    try {
      merged = ghApi('PUT', `repos/${repo}/pulls/${pr.number}/merge`, {
        merge_method: 'merge',
        commit_title: `${title} (#${pr.number})`,
      })?.merged === true;
    } catch (error) {
      lastError = error.stderr || error.message;
    }
  }
  if (!merged) fail(`Couldn't merge ${pr.html_url}. Merge it on GitHub.\n${lastError}`);
  console.log(`Merged ${pr.html_url}`);

  // Keep local main in step with the merge commit GitHub just made.
  if (gitOk('fetch', 'origin', SHIP_BRANCH)) gitOk('merge', '--ff-only', 'FETCH_HEAD');

  if (!gitOk('push', 'origin', '--delete', branch)) {
    console.warn(`Note: couldn't delete branch ${branch}; delete it on GitHub if you like.`);
  }
}
