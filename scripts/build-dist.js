'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist', 'SwarmSearch');

function copyRecursive(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      if (entry.startsWith('.')) continue;
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
    return;
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

fs.rmSync(DIST_DIR, { recursive: true, force: true });
fs.mkdirSync(DIST_DIR, { recursive: true });

copyRecursive(path.join(ROOT, 'manifest.json'), path.join(DIST_DIR, 'manifest.json'));
copyRecursive(path.join(ROOT, 'assets'), path.join(DIST_DIR, 'assets'));
copyRecursive(path.join(ROOT, 'src'), path.join(DIST_DIR, 'src'));

console.log(`Built clean extension bundle at: ${DIST_DIR}`);
