#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { verifyEvidenceBundleOffline, verifyEvidenceBundleOnline } from '../dist/verifier.mjs';

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--'));
const rpcIdx = args.indexOf('--rpc');
const rpcUrl = rpcIdx >= 0 ? args[rpcIdx + 1] : null;
if (!file) {
  console.error('Usage: node cli/verify.mjs <evidence.json> [--rpc https://rpc.drpc.mainnet.arc.io]');
  process.exit(2);
}
const bundle = JSON.parse(readFileSync(path.resolve(process.cwd(), file), 'utf8'));
const report = rpcUrl ? await verifyEvidenceBundleOnline(bundle, rpcUrl) : verifyEvidenceBundleOffline(bundle);
console.log(JSON.stringify(report, null, 2));
process.exit(report.overallStatus === 'CONFLICTING' ? 1 : 0);
