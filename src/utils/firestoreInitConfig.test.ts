import test from 'node:test';
import assert from 'node:assert/strict';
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

test('getResilientFirestoreSettings uses auto-detect long polling rather than forced long polling', () => {
  const settings = getResilientFirestoreSettings();
  assert.equal(settings.experimentalAutoDetectLongPolling, true);
  assert.equal('experimentalForceLongPolling' in settings, false);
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
