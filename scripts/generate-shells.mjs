import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  addModulePreloads,
  buildShell,
  chunkClosure,
  mainScript,
  resolveBrowserDir,
  routeChunk,
} from './shell-lib.mjs';

const TITLE = 'Loading… — 3D Print Log';
const DESCRIPTION = 'Loading your 3D Print Log.';

const SHELLS = [
  { out: 'app-shell.html', body: 'src/shells/app-shell.body.html' },
  { out: 'list-skeleton.html', body: 'src/shells/list-skeleton.body.html' },
  // The list skeleton again, plus the print list's own code: it is the page the app opens most.
  {
    out: 'prints.html',
    body: 'src/shells/list-skeleton.body.html',
    preloadRoute: 'prints',
  },
];

function main() {
  const angularJson = JSON.parse(readFileSync('angular.json', 'utf8'));
  const browserDir = resolveBrowserDir(angularJson);
  const indexHtml = readFileSync(join(browserDir, 'index.html'), 'utf8');
  const shellsDir = join(browserDir, 'shells');
  mkdirSync(shellsDir, { recursive: true });

  const read = (name) => readFileSync(join(browserDir, name), 'utf8');

  for (const shell of SHELLS) {
    const bodyHtml = readFileSync(shell.body, 'utf8').trim();
    let html = buildShell(indexHtml, {
      bodyHtml,
      title: TITLE,
      description: DESCRIPTION,
    });
    if (shell.preloadRoute) {
      const entry = routeChunk(read(mainScript(html)), shell.preloadRoute);
      html = addModulePreloads(html, chunkClosure(entry, read));
    }
    writeFileSync(join(shellsDir, shell.out), html);
    console.log(`Wrote ${join(shellsDir, shell.out)}`);
  }
}

main();
