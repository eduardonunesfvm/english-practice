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

const graphQLResponse = await fetch('https://backboard.railway.com/graphql/v2', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Project-Access-Token': RAILWAY_TOKEN,
  },
  body: JSON.stringify({
    query: 'mutation ConnectImage($id: String!, $input: ServiceConnectInput!) { serviceConnect(id: $id, input: $input) { id } }',
    variables: {
      id: RAILWAY_SERVICE_ID,
      input: { image: IMAGE_REF },
    },
  }),
  signal: AbortSignal.timeout(15_000),
});

if (!graphQLResponse.ok) {
  throw new Error(`Railway rejected the staging image update (HTTP ${graphQLResponse.status})`);
}

let graphQLResult;
try {
  graphQLResult = await graphQLResponse.json();
} catch {
  throw new Error('Railway returned an unreadable response for the staging image update');
}

if (graphQLResult.errors?.length || graphQLResult.data?.serviceConnect?.id !== RAILWAY_SERVICE_ID) {
  throw new Error('Railway did not accept the staging image update; check the project token scope and service configuration');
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
        console.log(`Railway environment: ${RAILWAY_ENVIRONMENT_ID}`);
        console.log(`Railway project: ${RAILWAY_PROJECT_ID}`);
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
