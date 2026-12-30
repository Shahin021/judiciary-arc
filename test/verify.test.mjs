import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { verifyEvidenceBundleOffline } from '../dist/verifier.mjs';
import { JudiciaryClient } from '../sdk/index.mjs';

test('ArcBounty Job #4 returns SELF_CONSISTENT offline', () => {
  const bundle = JSON.parse(readFileSync(new URL('../examples/evidence-arcbounty-4.json', import.meta.url), 'utf8'));
  const r = verifyEvidenceBundleOffline(bundle);
  assert.equal(r.overallStatus, 'SELF_CONSISTENT');
  assert.equal(r.independentSourceAuthenticated, false);
  assert.equal(r.merkleInclusionProved, false);
  assert.equal(r.reconstructedTotals.netPayoutRaw6, '1980000');
});
test('balanced $100=$1+$99 forgery returns CONFLICTING', () => {
  const bundle = JSON.parse(readFileSync(new URL('../examples/evidence-arcbounty-4-tampered-balanced.json', import.meta.url), 'utf8'));
  assert.equal(verifyEvidenceBundleOffline(bundle).overallStatus, 'CONFLICTING');
});
test('funding-only returns PARTIAL', () => {
  const bundle = JSON.parse(readFileSync(new URL('../examples/evidence-synthetic-funding-only.json', import.meta.url), 'utf8'));
  assert.equal(verifyEvidenceBundleOffline(bundle).overallStatus, 'PARTIAL');
});
test('unsupported protocol returns UNKNOWN', () => {
  const bundle = JSON.parse(readFileSync(new URL('../examples/evidence-synthetic-unsupported-protocol.json', import.meta.url), 'utf8'));
  assert.equal(verifyEvidenceBundleOffline(bundle).overallStatus, 'UNKNOWN');
});
test('SDK instantiates without monorepo', () => {
  const c = new JudiciaryClient({ baseUrl: 'https://api.example.com', snapshotId: 'snap-A' });
  assert.equal(typeof c.job, 'function');
});
