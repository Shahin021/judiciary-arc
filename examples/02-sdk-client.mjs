import { JudiciaryClient } from '../sdk/index.mjs';
const baseUrl = process.env.JUDICIARY_API_URL ?? 'https://YOUR_API_ORIGIN';
const client = new JudiciaryClient({ baseUrl });
console.log('SDK initialized for:', baseUrl);
if (process.argv.includes('--live')) console.log(await client.status());
