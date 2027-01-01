import { appendFile } from 'node:fs/promises';

const required = [
  'APP_ORIGIN',
  'IMAGE_REF',
  'RAILWAY_ENVIRONMENT_ID',
  'RAILWAY_PROJECT_ID',
  'RAILWAY_SERVICE_ID',
  'RAILWAY_TOKEN',
  'SOURCE_REVISION',
];

for (const name of required) {
  if (!process.env[name]) throw new Error(`Missing required environment variable: ${name}`);
}

const { APP_ORIGIN, IMAGE_REF, RAILWAY_ENVIRONMENT_ID, RAILWAY_PROJECT_ID, RAILWAY_SERVICE_ID, RAILWAY_TOKEN, SOURCE_REVISION } = process.env;

if (!/^ghcr\.io\/[^\s@]+@sha256:[a-f0-9]{64}$/.test(IMAGE_REF)) {
  throw new Error('IMAGE_REF must be a GHCR image pinned to a SHA-256 digest');
}

const origin = new URL(APP_ORIGIN);
if (origin.protocol !== 'https:') throw new Error('APP_ORIGIN must use HTTPS');
const readinessUrl = new URL('/api/ready', origin);

async function railwayRequest(query, variables, operation) {
  let response;
  try {
    response = await fetch('https://backboard.railway.com/graphql/v2', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Project-Access-Token': RAILWAY_TOKEN,
      },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new Error(`Railway API could not be reached while ${operation}`);
  }

  if (!response.ok) {
    throw new Error(`Railway rejected the request while ${operation} (HTTP ${response.status})`);
  }

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error(`Railway returned an unreadable response while ${operation}`);
  }

  if (result.errors?.length || !result.data) {
    throw new Error(`Railway returned an API error while ${operation}; check the staging token scope and service configuration`);
  }

  return result.data;
}

async function getLatestDeployment() {
  const data = await railwayRequest(
    'query LatestStagingDeployment($serviceId: String!, $environmentId: String!) { serviceInstance(serviceId: $serviceId, environmentId: $environmentId) { latestDeployment { id status } } }',
    { serviceId: RAILWAY_SERVICE_ID, environmentId: RAILWAY_ENVIRONMENT_ID },
    'checking the staging deployment',
  );

  return data.serviceInstance?.latestDeployment ?? null;
}

async function getReadyRevision() {
  try {
    const response = await fetch(readinessUrl, { signal: AbortSignal.timeout(8_000) });
    if (!response.ok) return null;
    const readiness = await response.json();
    return readiness.status === 'ready' ? readiness.revision : null;
  } catch {
    return null;
  }
}

const previousDeployment = await getLatestDeployment();
const previousDeploymentId = previousDeployment?.id ?? null;

const connected = await railwayRequest(
  'mutation ConnectImage($id: String!, $input: ServiceConnectInput!) { serviceConnect(id: $id, input: $input) { id } }',
  { id: RAILWAY_SERVICE_ID, input: { image: IMAGE_REF } },
  'updating the staging service image',
);

if (connected.serviceConnect?.id !== RAILWAY_SERVICE_ID) {
  throw new Error('Railway did not confirm the staging service image update');
}

let deploymentId = null;
for (let attempt = 1; attempt <= 24; attempt += 1) {
  const latestDeployment = await getLatestDeployment();
  if (latestDeployment?.id && latestDeployment.id !== previousDeploymentId) {
    deploymentId = latestDeployment.id;
    if (['FAILED', 'CRASHED', 'REMOVED'].includes(latestDeployment.status)) {
      throw new Error(`Railway staging deployment ${deploymentId} ended with status ${latestDeployment.status}`);
    }
    break;
  }

  if (
    latestDeployment?.id &&
    latestDeployment.id === previousDeploymentId &&
    latestDeployment.status === 'SUCCESS' &&
    (await getReadyRevision()) === SOURCE_REVISION
  ) {
    deploymentId = latestDeployment.id;
    break;
  }

  if (attempt < 24) await new Promise((resolve) => setTimeout(resolve, 5_000));
}

if (!deploymentId) {
  throw new Error('Railway did not report a staging deployment after updating the image source');
}

let lastStatus = 'no response';

for (let attempt = 1; attempt <= 60; attempt += 1) {
  const latestDeployment = await getLatestDeployment();
  if (latestDeployment?.id !== deploymentId) {
    throw new Error('The staging deployment was superseded before readiness was confirmed');
  }
  if (['FAILED', 'CRASHED', 'REMOVED'].includes(latestDeployment.status)) {
    throw new Error(`Railway staging deployment ${deploymentId} ended with status ${latestDeployment.status}`);
  }

  try {
    const response = await fetch(readinessUrl, { signal: AbortSignal.timeout(8_000) });
    lastStatus = `HTTP ${response.status}`;

    if (response.ok) {
      const readiness = await response.json();
      if (latestDeployment.status === 'SUCCESS' && readiness.status === 'ready' && readiness.revision === SOURCE_REVISION) {
        console.log(`Staging is ready on revision ${SOURCE_REVISION}.`);
        console.log(`Image digest deployed: ${IMAGE_REF}`);
        console.log(`Railway deployment ID: ${deploymentId}`);
        console.log(`Railway environment: ${RAILWAY_ENVIRONMENT_ID}`);
        console.log(`Railway project: ${RAILWAY_PROJECT_ID}`);
        if (process.env.GITHUB_STEP_SUMMARY) {
          await appendFile(
            process.env.GITHUB_STEP_SUMMARY,
            `### Staging deployment\n\nSource commit: \`${SOURCE_REVISION}\`\nImage digest: \`${IMAGE_REF}\`\nRailway deployment: \`${deploymentId}\`\n`,
            'utf8',
          );
        }
        process.exit(0);
      }

      lastStatus = `HTTP ${response.status}; deployment status or revision did not match`;
    }
  } catch (error) {
    lastStatus = error instanceof Error && error.name === 'TimeoutError' ? 'readiness request timed out' : 'readiness endpoint unavailable';
  }

  if (attempt < 60) await new Promise((resolve) => setTimeout(resolve, 5_000));
}

throw new Error(`Staging did not become ready on the expected revision after 5 minutes (${lastStatus})`);
