import assert from 'node:assert/strict';
import test from 'node:test';
import ar from './ar.js';
import en from './en.js';

test('localizes the Multiple Devices package feature and availability text', () => {
  assert.equal(en.upgrade.multipleDevices, 'Multiple Devices');
  assert.equal(ar.upgrade.multipleDevices, 'ربط أكثر من جهاز');
  assert.deepEqual(Object.keys(en.upgrade.multipleDevicesStatus), ['included', 'notIncluded', 'unknown']);
  assert.deepEqual(Object.keys(ar.upgrade.multipleDevicesStatus), ['included', 'notIncluded', 'unknown']);
});
