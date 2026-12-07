// Builds the page (../build.mjs) and stages it as page/index.html, the file the desktop shell serves, with the
// build's error-report config beside it as page/sentry.json (the same DSN, release and environment, from the same
// environment variables: SENTRY_RELEASE, SENTRY_ENVIRONMENT...; null where the build has none), which the main process
// reports with (errors.js).
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { sentryConfig } from '../../build.mjs';

const repo = fileURLToPath(new URL('../../', import.meta.url));
execFileSync(process.execPath, ['build.mjs'], { cwd: repo, stdio: 'inherit' });
await mkdir(new URL('../page/', import.meta.url), { recursive: true });
await copyFile(new URL('../../dist/tidemote.html', import.meta.url), new URL('../page/index.html', import.meta.url));
const sentry = sentryConfig();
await writeFile(new URL('../page/sentry.json', import.meta.url), `${JSON.stringify(sentry && { dsn: sentry.dsn, release: sentry.release, environment: sentry.environment })}\n`);
