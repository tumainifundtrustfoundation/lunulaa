import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  getResilientFirestoreSettings,
  isOfflineConnectivityError,
  resolveFirestoreDatabaseId,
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
  assert.equal(config.authDomain, 'lupanulla-elimu-hub-2026.firebaseapp.com');
  assert.equal(config.storageBucket, 'lupanulla-elimu-hub-2026.firebasestorage.app');
  assert.equal(config.messagingSenderId, '536062080668');
  assert.equal(config.appId, '1:536062080668:web:653208ad22e5b8bb26df59');
  assert.equal(config.measurementId, 'G-HJGQ5FKGYM');
  assert.equal(resolveFirestoreDatabaseId(config.firestoreDatabaseId), undefined);
});

test('getResilientFirestoreSettings uses auto-detect long polling with a cycle under 10s', () => {
  const settings = getResilientFirestoreSettings();
  assert.equal(settings.experimentalAutoDetectLongPolling, true);
  assert.equal('experimentalForceLongPolling' in settings, false);
  assert.equal(settings.experimentalLongPollingOptions?.timeoutSeconds, 8);
  assert.equal(settings.useFetchStreams, true);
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
