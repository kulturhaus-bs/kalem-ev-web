import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
for (const folder of ['scripts','src/assets','tests']) {
  for (const file of readdirSync(folder).filter(file=>file.endsWith('.mjs'))) {
    const result = spawnSync(process.execPath,['--check',folder+'/'+file],{stdio:'inherit'});
    if (result.status !== 0) process.exit(1);
  }
}
