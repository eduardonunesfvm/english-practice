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

const connected = await railwayRequest(
  'mutation ConnectImage($id: String!, $input: ServiceConnectInput!) { serviceConnect(id: $id, input: $input) { id } }',
  { id: RAILWAY_SERVICE_ID, input: { image: IMAGE_REF } },
  'updating the staging service image',
);

if (connected.serviceConnect?.id !== RAILWAY_SERVICE_ID) {
  throw new Error('Railway did not confirm the staging service image update');
}

const deploymentData = await railwayRequest(
  'mutation DeployStaging($serviceId: String!, $environmentId: String!) { serviceInstanceDeployV2(serviceId: $serviceId, environmentId: $environmentId) }',
  { serviceId: RAILWAY_SERVICE_ID, environmentId: RAILWAY_ENVIRONMENT_ID },
  'starting the staging deployment',
);
const deploymentId = deploymentData.serviceInstanceDeployV2;

if (typeof deploymentId !== 'string' || deploymentId.length === 0) {
  throw new Error('Railway did not return a staging deployment ID');
}

const readinessUrl = new URL('/api/ready', origin);
let lastStatus = 'no response';

for (let attempt = 1; attempt <= 60; attempt += 1) {
  try {
    const response = await fetch(readinessUrl, { signal: AbortSignal.timeout(8_000) });
    lastStatus = `HTTP ${response.status}`;

    if (response.ok) {
      const readiness = await response.json();
      if (readiness.status === 'ready' && readiness.revision === SOURCE_REVISION) {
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

      lastStatus = `HTTP ${response.status}; revision did not match source SHA`;
    }
  } catch (error) {
    lastStatus = error instanceof Error && error.name === 'TimeoutError' ? 'readiness request timed out' : 'readiness endpoint unavailable';
  }

  if (attempt < 60) await new Promise((resolve) => setTimeout(resolve, 5_000));
}

throw new Error(`Staging did not become ready on the expected revision after 5 minutes (${lastStatus})`);
