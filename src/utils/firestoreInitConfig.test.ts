import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  getResilientFirestoreSettings,
  isOfflineConnectivityError,
  resolveFirestoreDatabaseId,
  shouldActivateAppCheck,
} from './firestoreInitConfig';

test('resolveFirestoreDatabaseId preserves named database IDs and normalizes default', () => {
  assert.equal(
    resolveFirestoreDatabaseId('ai-studio-lupanullaelimuhu-abc7a195-7e19-4695-b20a-82e818d9a037'),
    'ai-studio-lupanullaelimuhu-abc7a195-7e19-4695-b20a-82e818d9a037'
  );
  assert.equal(resolveFirestoreDatabaseId('(default)'), undefined);
  assert.equal(resolveFirestoreDatabaseId(''), undefined);
  assert.equal(resolveFirestoreDatabaseId(undefined), undefined);
});

test('active firebase-applet-config.json is configured for lupanulla-elimu-hub-2026 with default Firestore DB', () => {
  const raw = readFileSync(resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8');
  const config = JSON.parse(raw) as Record<string, string>;
  assert.equal(config.projectId, 'lupanulla-elimu-hub-2026');
  assert.equal(config.authDomain, 'lupanulla.co.tz');
  assert.equal(config.storageBucket, 'lupanulla-elimu-hub-2026.firebasestorage.app');
  assert.equal(config.messagingSenderId, '536062080668');
  assert.equal(config.appId, '1:536062080668:web:653208ad22e5b8bb26df59');
  assert.equal(config.measurementId, 'G-HJGQ5FKGYM');
  assert.equal(resolveFirestoreDatabaseId(config.firestoreDatabaseId), undefined);
});

test('getResilientFirestoreSettings uses auto-detect long polling in production browsers, force long polling on preview iframes, and empty defaults in Node.js', () => {
  const browserSettings = getResilientFirestoreSettings(true);
  assert.equal(browserSettings.experimentalAutoDetectLongPolling, true);
  assert.equal('experimentalForceLongPolling' in browserSettings, false);
  assert.equal('useFetchStreams' in browserSettings, false);
  assert.equal(browserSettings.experimentalLongPollingOptions?.timeoutSeconds, 15);

  const prodSettings = getResilientFirestoreSettings(true, 'www.lupanulla.co.tz');
  assert.equal(prodSettings.experimentalAutoDetectLongPolling, true);
  assert.equal('experimentalForceLongPolling' in prodSettings, false);

  const previewDevSettings = getResilientFirestoreSettings(
    true,
    'ais-dev-wpdi4vzstch6cuz5ueg76j-587592897583.europe-west1.run.app'
  );
  assert.equal(previewDevSettings.experimentalForceLongPolling, true);
  assert.equal(previewDevSettings.useFetchStreams, false);
  assert.equal('experimentalAutoDetectLongPolling' in previewDevSettings, false);
  assert.equal(previewDevSettings.experimentalLongPollingOptions?.timeoutSeconds, 10);

  const previewPreSettings = getResilientFirestoreSettings(
    true,
    'ais-pre-wpdi4vzstch6cuz5ueg76j-587592897583.europe-west1.run.app'
  );
  assert.equal(previewPreSettings.experimentalForceLongPolling, true);
  assert.equal(previewPreSettings.useFetchStreams, false);

  const nodeSettings = getResilientFirestoreSettings(false);
  assert.equal('experimentalAutoDetectLongPolling' in nodeSettings, false);
  assert.equal('experimentalForceLongPolling' in nodeSettings, false);
  assert.deepEqual(nodeSettings, {});
});

test('isOfflineConnectivityError detects Firestore offline and backend timeout errors', () => {
  assert.equal(
    isOfflineConnectivityError(new Error('Failed to get document because the client is offline.')),
    true
  );
  assert.equal(
    isOfflineConnectivityError(new Error('Could not reach Cloud Firestore backend. Backend didn\'t respond within 10 seconds.')),
    true
  );
  assert.equal(
    isOfflineConnectivityError({ code: 'unavailable', message: 'Network unavailable' }),
    true
  );
  assert.equal(
    isOfflineConnectivityError({ code: 'permission-denied', message: 'Missing or insufficient permissions.' }),
    false
  );
});

test('shouldActivateAppCheck enables App Check on production domains and skips local/preview iframe hosts', () => {
  assert.equal(shouldActivateAppCheck('www.lupanulla.co.tz'), true);
  assert.equal(shouldActivateAppCheck('lupanulla.co.tz'), true);
  assert.equal(shouldActivateAppCheck('custom-prod.run.app'), true);
  assert.equal(shouldActivateAppCheck('localhost'), false);
  assert.equal(shouldActivateAppCheck('127.0.0.1'), false);
  assert.equal(
    shouldActivateAppCheck('ais-dev-3wostg4cjlumhmukrdmpkw-679911410874.europe-west2.run.app'),
    false
  );
  assert.equal(
    shouldActivateAppCheck('ais-pre-3wostg4cjlumhmukrdmpkw-679911410874.europe-west2.run.app'),
    false
  );
  assert.equal(shouldActivateAppCheck('localhost', true), true);
  assert.equal(shouldActivateAppCheck('', false), false);
});
