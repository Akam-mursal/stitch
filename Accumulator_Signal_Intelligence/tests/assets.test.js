const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const projectDir = path.join(__dirname, '..');

test('all local HTML assets exist with exact case', () => {
  const html = fs.readFileSync(path.join(projectDir, 'index.html'), 'utf8');
  const references = [...html.matchAll(/(?:src|href)=["']([^"']+)["']/g)]
    .map(([, reference]) => reference)
    .filter(reference => !/^(?:[a-z]+:|\/\/|#)/i.test(reference));

  for (const reference of references) {
    const assetPath = path.join(projectDir, decodeURIComponent(reference.split(/[?#]/)[0]));
    assert.ok(assetPath.startsWith(projectDir + path.sep), `${reference} must stay in the project directory`);
    assert.ok(fs.existsSync(assetPath), `${reference} must exist with matching case`);
  }
});
