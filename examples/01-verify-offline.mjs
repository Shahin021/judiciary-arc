import { readFileSync } from 'node:fs';
import { verifyEvidenceBundleOffline } from '../dist/verifier.mjs';
const bundle = JSON.parse(readFileSync(new URL('./evidence-arcbounty-4.json', import.meta.url), 'utf8'));
const report = verifyEvidenceBundleOffline(bundle);
console.log(report.overallStatus, report.lifecycleState, report.reconstructedTotals, 'merkle:', report.merkleInclusionProved);
