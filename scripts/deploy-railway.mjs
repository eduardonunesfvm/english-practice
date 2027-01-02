import { appendFile } from 'node:fs/promises';

const required = [
  'APP_ORIGIN',
  'IMAGE_REF',
  'RAILWAY_ENVIRONMENT_ID',
  'RAILWAY_PROJECT_ID',
  'RAILWAY_SERVICE_ID',
  'RAILWAY_TOKEN',
  'SOURCE_REVISION',
  'DEPLOY_ENVIRONMENT',
];

for (const name of required) {
  if (!process.env[name]) throw new Error(`Missing required environment variable: ${name}`);
}

const { APP_ORIGIN, IMAGE_REF, RAILWAY_ENVIRONMENT_ID, RAILWAY_PROJECT_ID, RAILWAY_SERVICE_ID, RAILWAY_TOKEN, SOURCE_REVISION, DEPLOY_ENVIRONMENT } = process.env;

if (!['staging', 'production'].includes(DEPLOY_ENVIRONMENT)) {
  throw new Error('DEPLOY_ENVIRONMENT must be staging or production');
}

const environmentLabel = DEPLOY_ENVIRONMENT === 'production' ? 'Production' : 'Staging';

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
    const details = result.errors
      ?.map((item) => String(item.message ?? 'Unknown GraphQL error').replaceAll(RAILWAY_TOKEN, '[redacted]').replace(/\s+/g, ' '))
      .join('; ')
      .slice(0, 500);
    throw new Error(`Railway API error while ${operation}${details ? `: ${details}` : ''}`);
  }

  return result.data;
}

async function getLatestDeployment() {
  const data = await railwayRequest(
    'query LatestDeployment($serviceId: String!, $environmentId: String!) { serviceInstance(serviceId: $serviceId, environmentId: $environmentId) { latestDeployment { id status } } }',
    { serviceId: RAILWAY_SERVICE_ID, environmentId: RAILWAY_ENVIRONMENT_ID },
    `checking the ${DEPLOY_ENVIRONMENT} deployment`,
  );

  return data.serviceInstance?.latestDeployment ?? null;
}

const imageUpdate = await railwayRequest(
  'mutation UpdateServiceImage($serviceId: String!, $environmentId: String!, $image: String!) { serviceInstanceUpdate(serviceId: $serviceId, environmentId: $environmentId, input: { source: { image: $image } }) }',
  { serviceId: RAILWAY_SERVICE_ID, environmentId: RAILWAY_ENVIRONMENT_ID, image: IMAGE_REF },
  `updating the ${DEPLOY_ENVIRONMENT} service image`,
);

if (imageUpdate.serviceInstanceUpdate !== true) {
  throw new Error(`Railway did not confirm the ${DEPLOY_ENVIRONMENT} service image update`);
}

const deploymentData = await railwayRequest(
  'mutation DeployService($serviceId: String!, $environmentId: String!) { serviceInstanceDeployV2(serviceId: $serviceId, environmentId: $environmentId) }',
  { serviceId: RAILWAY_SERVICE_ID, environmentId: RAILWAY_ENVIRONMENT_ID },
  `starting the ${DEPLOY_ENVIRONMENT} deployment`,
);
const deploymentId = deploymentData.serviceInstanceDeployV2;

if (
  typeof deploymentId !== 'string' ||
  !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(deploymentId)
) {
  throw new Error(`Railway did not return a ${DEPLOY_ENVIRONMENT} deployment ID`);
}

let lastStatus = 'no response';

for (let attempt = 1; attempt <= 60; attempt += 1) {
  const latestDeployment = await getLatestDeployment();
  if (latestDeployment?.id !== deploymentId) {
    throw new Error(`The ${DEPLOY_ENVIRONMENT} deployment was superseded before readiness was confirmed`);
  }
  if (['FAILED', 'CRASHED', 'REMOVED'].includes(latestDeployment.status)) {
    throw new Error(`Railway ${DEPLOY_ENVIRONMENT} deployment ${deploymentId} ended with status ${latestDeployment.status}`);
  }

  try {
    const response = await fetch(readinessUrl, { signal: AbortSignal.timeout(8_000) });
    lastStatus = `HTTP ${response.status}`;

    if (response.ok) {
      const readiness = await response.json();
      if (latestDeployment.status === 'SUCCESS' && readiness.status === 'ready' && readiness.revision === SOURCE_REVISION) {
        console.log(`${environmentLabel} is ready on revision ${SOURCE_REVISION}.`);
        console.log(`Image digest deployed: ${IMAGE_REF}`);
        console.log(`Railway deployment ID: ${deploymentId}`);
        console.log(`Railway environment: ${RAILWAY_ENVIRONMENT_ID}`);
        console.log(`Railway project: ${RAILWAY_PROJECT_ID}`);
        if (process.env.GITHUB_OUTPUT) {
          await appendFile(
            process.env.GITHUB_OUTPUT,
            `deployment_id=${deploymentId}\nimage_ref=${IMAGE_REF}\nsource_revision=${SOURCE_REVISION}\n`,
            'utf8',
          );
        }
        if (process.env.GITHUB_STEP_SUMMARY) {
          await appendFile(
            process.env.GITHUB_STEP_SUMMARY,
            `### ${environmentLabel} deployment\n\nSource commit: \`${SOURCE_REVISION}\`\nImage digest: \`${IMAGE_REF}\`\nRailway deployment: \`${deploymentId}\`\n`,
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

throw new Error(`${environmentLabel} did not become ready on the expected revision after 5 minutes (${lastStatus})`);
