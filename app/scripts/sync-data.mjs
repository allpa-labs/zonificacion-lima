// Until the cutover the live site still serves web/: copy its generated data and fonts into public/.
import { cpSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../..', import.meta.url));
mkdirSync(`${root}app/public/data`, { recursive: true });
for (const f of ['data', 'rules', 'addresses', 'osm_todo']) cpSync(`${root}web/${f}.json`, `${root}app/public/data/${f}.json`);
cpSync(`${root}web/fonts`, `${root}app/public/fonts`, { recursive: true });
console.log('data and fonts synced from web/');
