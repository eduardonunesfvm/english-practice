import { execFileSync } from 'node:child_process';
import { appendFile, mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const repository = process.env.GITHUB_REPOSITORY;
const sourceRevision = process.env.SOURCE_REVISION;
const githubCliTimeoutMs = 15 * 1000;

if (!repository || !sourceRevision) {
  throw new Error('GITHUB_REPOSITORY and SOURCE_REVISION are required');
}
if (!/^[a-f0-9]{40}$/.test(sourceRevision)) {
  throw new Error('SOURCE_REVISION must be a full commit SHA');
}

function runGitHubCli(args, failureMessage) {
  try {
    return execFileSync('gh', args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: githubCliTimeoutMs,
    });
  } catch {
    throw new Error(failureMessage);
  }
}

const stagingRunArgs = [
  'run', 'list',
  '--repo', repository,
  '--workflow', 'container.yml',
  '--branch', 'develop',
  '--commit', sourceRevision,
  '--event', 'push',
  '--limit', '100',
  '--json', 'databaseId,status,conclusion,createdAt,headSha',
];
const pendingStatuses = new Set(['queued', 'in_progress', 'waiting', 'requested', 'pending']);
const maxWaitMs = 5 * 60 * 1000;
const pollIntervalMs = 5 * 1000;
const deadline = Date.now() + maxWaitMs;
let latestRun;
let announcedWait = false;

while (!latestRun) {
  const runsJson = runGitHubCli(
    stagingRunArgs,
    'Could not read the staging workflow run for this source commit',
  );

  let runs;
  try {
    runs = JSON.parse(runsJson);
  } catch {
    throw new Error('GitHub returned invalid workflow run data');
  }

  const candidateRun = Array.isArray(runs)
    ? runs.sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt)).at(-1)
    : undefined;

  if (candidateRun && candidateRun.headSha !== sourceRevision) {
    throw new Error('The staging workflow run does not match this release source');
  }
  if (candidateRun?.status === 'completed') {
    if (candidateRun.conclusion !== 'success') {
      throw new Error('The latest staging workflow for this source commit did not complete successfully');
    }
    latestRun = candidateRun;
    break;
  }
  if (candidateRun && !pendingStatuses.has(candidateRun.status)) {
    throw new Error(`The latest staging workflow has unexpected status: ${candidateRun.status}`);
  }
  if (Date.now() >= deadline) {
    throw new Error(candidateRun
      ? 'Timed out waiting for the staging workflow to complete successfully'
      : 'No staging workflow run appeared for this release source');
  }
  if (!announcedWait) {
    console.log('Waiting for the staging workflow to finish before checking its deployment artifact.');
    announcedWait = true;
  }
  await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
}

const tempDir = await mkdtemp(path.join(os.tmpdir(), 'staging-deployment-'));
try {
  runGitHubCli(
    [
      'run', 'download', String(latestRun.databaseId),
      '--repo', repository,
      '--name', 'staging-deployment-metadata',
      '--dir', tempDir,
    ],
    'The successful staging workflow has no deployment metadata artifact',
  );

  let metadata;
  try {
    metadata = JSON.parse(await readFile(path.join(tempDir, 'staging-deployment.json'), 'utf8'));
  } catch {
    throw new Error('The staging deployment metadata artifact is missing or invalid');
  }

  const imagePrefix = `ghcr.io/${repository}@`;
  const imageDigest = typeof metadata.image_ref === 'string' ? metadata.image_ref.slice(imagePrefix.length) : '';
  if (
    metadata.source_revision !== sourceRevision ||
    typeof metadata.image_ref !== 'string' ||
    !metadata.image_ref.startsWith(imagePrefix) ||
    !/^sha256:[a-f0-9]{64}$/.test(imageDigest) ||
    typeof metadata.deployment_id !== 'string' ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(metadata.deployment_id)
  ) {
    throw new Error('The staging deployment metadata does not match this release source or digest');
  }

  if (process.env.GITHUB_OUTPUT) {
    await appendFile(
      process.env.GITHUB_OUTPUT,
      `image_ref=${metadata.image_ref}\nsource_revision=${metadata.source_revision}\nstaging_run_id=${latestRun.databaseId}\nstaging_deployment_id=${metadata.deployment_id}\n`,
      'utf8',
    );
  }

  console.log(`Validated staging run ${latestRun.databaseId}, deployment ${metadata.deployment_id}, digest ${imageDigest}.`);
} finally {
  await rm(tempDir, { recursive: true, force: true });
}
