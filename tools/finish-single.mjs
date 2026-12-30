import { readFileSync, renameSync, writeFileSync } from 'node:fs';
const D = new URL('../dist-single/', import.meta.url).pathname; let s = readFileSync(D + 'index.html', 'utf8');
s = s.replace(/<!--pwa-->[\s\S]*?<!--\/pwa-->/, '').replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'">`);
writeFileSync(D + 'index.html', s); renameSync(D + 'index.html', D + 'OncoSafety_OPD_v4.0.html'); console.log('dist-single/OncoSafety_OPD_v4.0.html', Math.round(s.length / 1024), 'kB');
