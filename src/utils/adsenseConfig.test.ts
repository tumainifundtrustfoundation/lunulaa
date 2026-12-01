import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ADSENSE_CLIENT_ID,
  DEFAULT_ADSENSE_SLOT_ID,
  getAdSenseScriptUrl,
  resolveAdSenseClientId,
  resolveAdSenseSlotId,
} from './adsenseConfig';

test('defaults match the configured Lupanulla AdSense publisher and slot IDs', () => {
  assert.equal(DEFAULT_ADSENSE_CLIENT_ID, 'ca-pub-9798571631883634');
  assert.equal(DEFAULT_ADSENSE_SLOT_ID, '1377068250');
  assert.equal(resolveAdSenseClientId(), 'ca-pub-9798571631883634');
  assert.equal(resolveAdSenseSlotId(), '1377068250');
});

test('resolveAdSenseClientId rejects mock or malformed client IDs and falls back safely', () => {
  assert.equal(resolveAdSenseClientId('ca-pub-mock-lupanulla'), 'ca-pub-9798571631883634');
  assert.equal(resolveAdSenseClientId('invalid'), 'ca-pub-9798571631883634');
  assert.equal(resolveAdSenseClientId('  ca-pub-9798571631883634  '), 'ca-pub-9798571631883634');
  assert.equal(resolveAdSenseClientId(undefined, 'ca-pub-1234567890123456'), 'ca-pub-1234567890123456');
});

test('resolveAdSenseSlotId normalizes legacy placeholder and non-numeric slots to default slot', () => {
  assert.equal(resolveAdSenseSlotId('adsense-inline-middle'), '1377068250');
  assert.equal(resolveAdSenseSlotId('1000100101'), '1377068250');
  assert.equal(resolveAdSenseSlotId('8026110038'), '1377068250');
  assert.equal(resolveAdSenseSlotId('1377068250'), '1377068250');
  assert.equal(resolveAdSenseSlotId(undefined, '9876543210'), '9876543210');
});

test('getAdSenseScriptUrl produces exact Google AdSense script URL', () => {
  assert.equal(
    getAdSenseScriptUrl(),
    'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-9798571631883634'
  );
  assert.equal(
    getAdSenseScriptUrl('ca-pub-mock-lupanulla'),
    'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-9798571631883634'
  );
});
