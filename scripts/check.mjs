#!/usr/bin/env node
// QuantScout static check. Verifies JavaScript syntax, prohibited characters
// in tracked files (em dashes, en dashes, absolute user home paths), external
// runtime URL loads, and DOM ID parity between the scripts and index.html.
// Run with: npm run check
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const failures = [];
const passes = [];

function fail(message) {
  failures.push(message);
}

function pass(message) {
  passes.push(message);
}

function listDir(dir, extension) {
  return readdirSync(join(root, dir))
    .filter((name) => name.endsWith(extension))
    .map((name) => join(dir, name));
}

// 1. Syntax check on every JavaScript file.
const jsFiles = [
  ...listDir('src', '.js'),
  'sw.js',
  ...listDir('tests', '.mjs'),
  ...listDir('scripts', '.mjs'),
];
for (const file of jsFiles) {
  try {
    execFileSync(process.execPath, ['--check', join(root, file)], { stdio: 'pipe' });
  } catch (error) {
    const detail = error.stderr ? error.stderr.toString().trim() : error.message;
    fail(`syntax error in ${file}: ${detail}`);
  }
}
pass(`syntax verified for ${jsFiles.length} JavaScript files`);

// 2. Tracked and untracked (not ignored) files carry no em dashes, no en
// dashes, and no absolute user home paths. The needles are assembled from
// escape sequences and parts so this script does not match itself.
const tracked = execFileSync(
  'git',
  ['ls-files', '--cached', '--others', '--exclude-standard'],
  { cwd: root, encoding: 'utf8' },
)
  .trim()
  .split('\n')
  .filter(Boolean);
const dashPattern = new RegExp('[' + '\\u2013' + '\\u2014' + ']');
const homePathNeedle = ['/', 'Users', '/'].join('');
for (const file of tracked) {
  const text = readFileSync(join(root, file), 'utf8');
  if (dashPattern.test(text)) {
    fail(`${file} contains an em dash or en dash`);
  }
  if (text.includes(homePathNeedle)) {
    fail(`${file} contains an absolute user home path`);
  }
}
pass(`scanned ${tracked.length} project files for prohibited dashes and home paths`);

// 3. No external runtime URL is loaded by the app. Citation hyperlinks in
// anchors and data strings are not runtime loads and are allowed.
const runtimeFiles = [
  'index.html',
  'styles.css',
  'sw.js',
  'manifest.webmanifest',
  ...listDir('src', '.js'),
];
const externalLoadPatterns = [
  /<script[^>]*\ssrc\s*=\s*["']https?:/i,
  /<link[^>]*\shref\s*=\s*["']https?:/i,
  /<img[^>]*\ssrc\s*=\s*["']https?:/i,
  /@import\s+(?:url\()?\s*["']?https?:/i,
  /url\(\s*["']?https?:/i,
  /\bfetch\(\s*["'`]https?:/,
  /\bimport\(\s*["'`]https?:/,
  /\bXMLHttpRequest\b/,
  /\bWebSocket\b/,
  /\bsendBeacon\b/,
  /\bsrc\s*=\s*["']https?:/,
];
for (const file of runtimeFiles) {
  const text = readFileSync(join(root, file), 'utf8');
  for (const pattern of externalLoadPatterns) {
    if (pattern.test(text)) {
      fail(`${file} loads an external runtime URL (pattern ${pattern})`);
    }
  }
}
pass(`scanned ${runtimeFiles.length} runtime files for external URL loads`);

// 4. DOM ID parity: every element ID looked up by the scripts exists in
// index.html.
const markup = readFileSync(join(root, 'index.html'), 'utf8');
const markupIds = new Set([...markup.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]));
let lookupCount = 0;
for (const file of listDir('src', '.js')) {
  const text = readFileSync(join(root, file), 'utf8');
  const patterns = [
    /querySelector\(\s*['"]#([\w-]+)['"]\s*\)/g,
    /getElementById\(\s*['"]([\w-]+)['"]\s*\)/g,
  ];
  for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) {
      lookupCount += 1;
      if (!markupIds.has(match[1])) {
        fail(`${file} looks up #${match[1]} but index.html has no such id`);
      }
    }
  }
}
pass(`DOM ID parity verified for ${lookupCount} script lookups against ${markupIds.size} markup ids`);

if (failures.length > 0) {
  console.error('check failed:');
  for (const message of failures) {
    console.error(`  - ${message}`);
  }
  process.exit(1);
}
for (const message of passes) {
  console.log(`ok - ${message}`);
}
console.log('check passed');
