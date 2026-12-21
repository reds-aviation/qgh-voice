/*
The contents of this file are subject to the Common Public Attribution License Version 1.0 (the "License"); you may not use this file except in compliance with the License. You may obtain a copy of the License at https://opensource.org/license/cpal_1-0. The License is based on the Mozilla Public License Version 1.1 but Sections 14 and 15 have been added to cover use of software over a computer network and provide for limited attribution for the Original Developer. In addition, Exhibit A has been modified to be consistent with Exhibit B.
Software distributed under the License is distributed on an "AS IS" basis, WITHOUT WARRANTY OF ANY KIND, either express or implied. See the License for the specific language governing rights and limitations under the License.
The Original Code is ATS SIM BOX.
The Original Developer is the Initial Developer.
The Initial Developer of the Original Code is Balaram Reddy. All portions of the code written by Balaram Reddy are Copyright (c) 2026 Balaram Reddy. All Rights Reserved.
Contributor(s): None designated in this initial notice.
No alternative licence is designated for this CPAL version. Historical MIT releases retain the permissions described in COPYRIGHT.md.
*/

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { runInContext } from 'node:vm';
import test from 'node:test';
import { domHarness } from '../../../packages/procedural-beta/testing/dom-harness.mjs';

const repositoryRoot = resolve(import.meta.dirname, '..', '..', '..');
const outputRoot = resolve(repositoryRoot, 'apps', 'web', 'dist');
const staticProbe = resolve(repositoryRoot, 'apps', 'web', 'static', '__qgh-web-build-probe__.txt');

function installHarness(navigator) {
  const {context, document, window, Event} = domHarness(readFileSync(resolve(repositoryRoot, 'packages/site-landing/index.html'), 'utf8'));
  const events = new EventTarget();
  window.addEventListener = events.addEventListener.bind(events);
  window.QGH_WEB_ENVIRONMENT = {isHostedBrowser: () => true};
  context.navigator = navigator;
  const button = document.getElementById('installWebApp');
  const sheet = document.getElementById('pwaInstallSheet');
  sheet.showModal = () => { sheet.open = true; };
  sheet.close = () => { sheet.open = false; sheet.dispatchEvent(new Event('close')); };
  runInContext(readFileSync(resolve(repositoryRoot,'apps/web/static/web-distribution.js'),'utf8'), context);
  return {button, sheet, events, click: () => button.dispatchEvent(new Event('click'))};
}

test('home install requests the browser prompt on the first click without waiting for the legacy event', async () => {
  let calls = 0;
  let finish;
  const {button, sheet, click} = installHarness({install: () => {
    calls++;
    return new Promise(resolve => { finish = resolve; });
  }});
  assert.equal(button.textContent, 'Install app');
  assert.ok(button.querySelector('svg[aria-hidden="true"]'));
  click();
  click();
  assert.equal(calls, 1);
  assert.equal(sheet.open, undefined);
  finish();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(button.hidden, true);
});

test('legacy install help gives way to the direct install action once its event arrives', async () => {
  const {button, sheet, events, click} = installHarness({userAgent:''});
  assert.equal(button.textContent, 'Install help');
  click();
  assert.equal(sheet.open, true);
  const prompt = new Event('beforeinstallprompt', {cancelable:true});
  let calls = 0;
  prompt.prompt = async () => { calls++; };
  prompt.userChoice = Promise.resolve({outcome:'accepted'});
  assert.equal(events.dispatchEvent(prompt), false);
  assert.equal(sheet.open, false);
  assert.equal(button.textContent, 'Install app');
  click();
  assert.equal(calls, 1);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(button.hidden, true);
});

const absoluteFiles = directory => readdirSync(directory, { withFileTypes: true })
  .flatMap(entry => {
    const entryPath = join(directory, entry.name);
    return entry.isDirectory() ? absoluteFiles(entryPath) : [entryPath];
  });

const outputFiles = directory => absoluteFiles(directory)
  .map(file => relative(outputRoot, file).replaceAll('\\', '/'))
  .sort();

const instructorLedFiles = [
  'ats-simbox-logo.png',
  'LICENSE.txt',
  'COPYRIGHT.txt',
  'MIT-legacy.txt',
  'THIRD_PARTY_NOTICES.txt',
  'license-footer.css',
  'meeting-room.js',
  'index.html',
  'instructor.html',
  'student.html',
  'training-guide.html',
  'suite-command-reference.js',
  'suite.css',
  'suite-entry.js',
  'suite-entry.css',
  'suite-core.js',
  'suite-display.js',
  'suite-instructor.js',
  'suite-review.js',
  'suite-sensors.js',
  'suite-session.js',
  'suite-cloud.js',
  'remote-service.js',
  'remote-config.js',
  'suite-student.js',
  'suite-controller-voice.js',
  'suite-controller-voice.css',
  'vendor/Apache-2.0.txt',
  'student-plotting.js',
  'student-plotting.css',
  'workspace-shell.js',
  'workspace-shell.css',
  'simulator-core.js',
  'setup-loading.js',
  'setup-loading.css',
  'suryakiran-formation.webp',
  'scope-visuals.js',
  'published-boundaries.js',
  'published-airspace.js',
  'published-airspace.css',
  'india-airbase-lfa-catalogue.json',
  'india-airspace.json',
  'india-aip-enroute.json',
  'procedure-core.js',
  'fonts/ibm-plex-mono-500.ttf',
  'fonts/ibm-plex-sans-400.ttf',
  'fonts/ibm-plex-sans-600.ttf',
  'fonts/OFL-1.1.txt',
  'manifest.webmanifest',
  'service-worker.js',
  'pwa-register.js',
  'pwa.css',
  'app-version.json',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
  'icons/favicon-32.png',
].sort();

test('web build creates an allowlisted PWA package', () => {
  const expectedFiles = [
    'ats-simbox-logo.png',
    'LICENSE.txt',
    'COPYRIGHT.txt',
    'MIT-legacy.txt',
    'THIRD_PARTY_NOTICES.txt',
    'license-footer.css',
    'index.html',
    'entry.css',
    'user-guide.html',
    'training-centre.html',
    'training-centre.js',
    'training-centre.css',
    'rt-catalogue.js',
    'training-videos.json',
    'tutorial-player.js',
    'tutorial-video.json',
    'rt-reference.md',
    'radio-session.js',
    'radio-workspace.js',
    'headphone-consent.js',
    'pilot-voice-engine.js',
    'pilot-voice-worker.js',
    'pilot-voices/manifest.json',
    'single.html',
    'setup-loading.js',
    'setup-loading.css',
    'suryakiran-formation.webp',
    'scope-visuals.js',
  'simulator-core.js',
  'procedure-core.js',
  'procedure-intent.js',
  'procedure-workspace.js',
  'procedure.css',
    'simulator.js',
    'voice-control.js',
    'rt-intent-model.js',
    'offline-voice-engine.js',
    'voice-workspace.js',
    'voice.css',
    'guided-familiarisation.js',
    'guided-familiarisation.css',
    'workspace.css',
    'workspace.js',
    'tactical.html',
    'tactical.css',
    'tactical-core.js',
    'tactical-workspace.js',
    'tactical-simulator.js',
    'fonts/ibm-plex-mono-500.ttf',
    'fonts/ibm-plex-sans-400.ttf',
    'fonts/ibm-plex-sans-600.ttf',
    'fonts/OFL-1.1.txt',
    'vendor/vosk-browser-0.0.8.js',
    'vendor/Apache-2.0.txt',
    'voice-models/qgh-vosk-en-us-small-0.15.tar.gz',
    'voice-models/NOTICE.txt',
    'manifest.webmanifest',
    'service-worker.js',
    'pwa-register.js',
    'web-environment.js',
    'web-distribution.js',
    'release-links.js',
    'pwa.css',
    'app-version.json',
    '_headers',
    'icons/icon-192.png',
    'icons/icon-512.png',
    'icons/icon-maskable-512.png',
    'icons/apple-touch-icon.png',
    'icons/favicon-32.png',
    ...JSON.parse(readFileSync(resolve(repositoryRoot, 'packages/qgh-engine/pilot-voices/manifest.json'), 'utf8')).assets.map(asset => asset.path),
    ...JSON.parse(readFileSync(resolve(repositoryRoot, 'packages/qgh-engine/training-videos.json'), 'utf8')).videos.flatMap(clip => ['src','captions','transcript','poster','chaptersFile'].map(field => clip[field]).filter(Boolean)),
  ].sort();

  if (existsSync(staticProbe)) rmSync(staticProbe, { force: true });
  writeFileSync(staticProbe, 'This file must never be copied into the public PWA package.');
  try {
    execFileSync(process.execPath, [resolve(repositoryRoot, 'scripts', 'build-web.mjs')], {
      cwd: repositoryRoot,
      // This fixture verifies the default individual package. The Pages output
      // test separately verifies the complete suite with its compatibility flag.
      env: { ...process.env, QGH_PROCEDURAL_BETA: '0' },
      stdio: 'pipe',
    });
  } finally {
    unlinkSync(staticProbe);
  }

  for (const relativePath of expectedFiles) {
    assert.equal(existsSync(resolve(outputRoot, relativePath)), true, `${relativePath} is present`);
  }

  const allOutput = outputFiles(outputRoot);
  const qghOutput = allOutput.filter(path => !path.startsWith('instructor-led/'));
  const instructorOutput = allOutput
    .filter(path => path.startsWith('instructor-led/'))
    .map(path => path.slice('instructor-led/'.length));
  assert.deepEqual(qghOutput, expectedFiles, 'root output contains only the approved individual-practice PWA files');
  assert.deepEqual(instructorOutput, instructorLedFiles, 'instructor-led output is the isolated allowlisted instructor package');
  assert.equal(existsSync(resolve(outputRoot, '__qgh-web-build-probe__.txt')), false, 'unlisted static content is excluded');

  assert.equal(existsSync(resolve(outputRoot, 'screens')), false, 'stale duplicate screens are excluded');
  assert.equal(existsSync(resolve(outputRoot, 'state')), false, 'local state is excluded');

  const entry = readFileSync(resolve(outputRoot, 'index.html'), 'utf8');
  const guide = readFileSync(resolve(outputRoot, 'user-guide.html'), 'utf8');
  const single = readFileSync(resolve(outputRoot, 'single.html'), 'utf8');
  const tactical = readFileSync(resolve(outputRoot, 'tactical.html'), 'utf8');
  const serviceWorker = readFileSync(resolve(outputRoot, 'service-worker.js'), 'utf8');
  const registration = readFileSync(resolve(outputRoot, 'pwa-register.js'), 'utf8');
  const environment = readFileSync(resolve(outputRoot, 'web-environment.js'), 'utf8');
  const distribution = readFileSync(resolve(outputRoot, 'web-distribution.js'), 'utf8');
  const headers = readFileSync(resolve(outputRoot, '_headers'), 'utf8');
  const centre = readFileSync(resolve(outputRoot, 'training-centre.html'), 'utf8');
  assert.match(centre,/src="tutorial-player\.js\?v=[^"]+"/);
  assert.match(centre,/frame-src https:\/\/www\.youtube-nocookie\.com/);
  assert.match(centre,/id="suiteTutorial"[^>]*hidden/);
  assert.deepEqual(JSON.parse(readFileSync(resolve(outputRoot,'tutorial-video.json'),'utf8')),JSON.parse(readFileSync(resolve(repositoryRoot,'packages/qgh-engine/tutorial-video.json'),'utf8')),'built tutorial configuration preserves the supplied identity and measured chapters');
  const instructorEntry = readFileSync(resolve(outputRoot, 'instructor-led', 'index.html'), 'utf8');
  const instructorWorker = readFileSync(resolve(outputRoot, 'instructor-led', 'service-worker.js'), 'utf8');
  for (const [source, destination] of [['LICENSE','LICENSE.txt'],['COPYRIGHT.md','COPYRIGHT.txt'],['LICENSES/MIT-legacy.txt','MIT-legacy.txt'],['THIRD_PARTY_NOTICES.md','THIRD_PARTY_NOTICES.txt']]) {
    const expected = readFileSync(resolve(repositoryRoot, source), 'utf8');
    for (const branch of ['', 'instructor-led/']) {
      assert.equal(readFileSync(resolve(outputRoot, branch, destination), 'utf8'), expected, `${branch}${destination} preserves the original notice`);
    }
    assert.ok(serviceWorker.includes(`'./${destination}'`), `${destination} remains readable offline`);
    assert.ok(instructorWorker.includes(`'./${destination}'`), `instructor ${destination} remains readable offline`);
  }
  for (const html of [entry, guide, centre, single, tactical, instructorEntry]) {
    assert.equal((html.match(/class="license-footer"/g) || []).length, 1, 'exactly one normal-flow copyright footer per page');
    assert.ok(html.includes('© 2026 Balaram Reddy'));
  }
  const { version } = JSON.parse(readFileSync(resolve(outputRoot, 'app-version.json'), 'utf8'));
  for (const html of [entry, guide, single, tactical]) {
    const versionedAssets = [...html.matchAll(/(?:src|href)="([^"]+\?v=[^"]+)"/g)];
    assert.ok(versionedAssets.length > 0);
    for (const [, asset] of versionedAssets) {
      assert.ok(asset.endsWith(`?v=${version}&amp;release=${version}`), `release-qualified asset: ${asset}`);
    }
  }
  assert.match(entry, /manifest\.webmanifest/);
  assert.match(entry, /QGH_WEB_DISTRIBUTION/);
  assert.match(entry, /INDIVIDUAL PRACTICE/);
  assert.match(entry, /href="instructor-led\/index\.html">Switch to instructor-led training<\/a>/);
  assert.match(entry, /class="entry-training-note">Practise on your own,/);
  assert.match(guide, /manifest\.webmanifest/);
  assert.match(guide, /pwa-register\.js/);
  assert.match(single, /worker-src 'self'/);
  assert.match(single, /offline-voice-engine\.js/);
  assert.match(single, /guided-familiarisation\.js/);
  assert.match(single, /pwa-register\.js/);
  assert.ok(single.indexOf('scope-visuals.js?') < single.indexOf('simulator.js?'), 'single scope helper loads before renderer');
  assert.ok(tactical.indexOf('scope-visuals.js?') < tactical.indexOf('tactical-simulator.js?'), 'tactical scope helper loads before renderer');
  assert.equal(readFileSync(resolve(outputRoot,'scope-visuals.js'),'utf8'),readFileSync(resolve(repositoryRoot,'packages/qgh-engine/scope-visuals.js'),'utf8'), 'individual scope helper is copied from the canonical source');
  assert.match(single, new RegExp(`voice-workspace\\.js\\?v=${version.replaceAll('.', '\\.')}`));
  assert.match(single, new RegExp(`voice\\.css\\?v=${version.replaceAll('.', '\\.')}`));
  assert.match(tactical, /manifest\.webmanifest/);
  assert.match(tactical, /worker-src 'self'/);
  assert.match(tactical, /web-environment\.js/);
  assert.match(tactical, /pwa-register\.js/);
  assert.match(tactical, new RegExp(`voice-workspace\\.js\\?v=${version.replaceAll('.', '\\.')}`));
  assert.match(serviceWorker, /const APP_SHELL_PATHS = new Set/);
  assert.match(serviceWorker, /function shellCacheKey\(request\)/);
  assert.match(serviceWorker, /VOICE_MODEL_URL/);
  assert.match(serviceWorker, /isVoicePackRequest/);
  for (const page of [entry, single, tactical, readFileSync(resolve(outputRoot, 'instructor-led/student.html'), 'utf8')]) {
    assert.doesNotMatch(page, /<script[^>]+vosk-browser-/, 'manual entry does not load the optional recognizer');
  }
  assert.doesNotMatch(serviceWorker.split('const APP_SHELL = [')[1].split('];')[0], /vosk-browser|\.tar\.gz/,
    'installing the core web app never downloads the optional voice pack');
  assert.match(serviceWorker, /if \(!cacheKey\) return;/);
  assert.match(serviceWorker, /return \(await openCache\(\)\)\.match\(cacheKey\);/);
  // Pack writes are integrity-checked and allowlisted; behavior is exercised in
  // pilot-pack-cache.test.mjs rather than banning all Cache API writes.
  assert.doesNotMatch(serviceWorker, /caches\.match\(/);
  assert.match(serviceWorker, /event\.data\?\.type === 'SKIP_WAITING'/);
  assert.doesNotMatch(serviceWorker.split("self.addEventListener('activate'")[0], /skipWaiting/);
  assert.match(registration, /#console\.active, #tConsole\.active/);
  assert.match(registration, /QGH_WEB_ENVIRONMENT/);
  assert.match(environment, /appassets\.androidplatform\.net/);
  assert.match(distribution, /url\.protocol === 'https:'/);
  assert.equal(headers, readFileSync(resolve(repositoryRoot,'apps/web/static/_headers'),'utf8'), 'The built Netlify response policies match the independently checked source policies');
  assert.match(headers, /\/service-worker\.js\s+Content-Security-Policy: default-src 'self'; script-src 'self'; connect-src 'self'/);
  assert.match(headers, /\/instructor-led\/\*\s+Content-Security-Policy:[^\n]+connect-src 'self';/);
  assert.match(headers, /\/procedural-beta\/\*\s+Content-Security-Policy:[^\n]+connect-src 'self';/);
  assert.match(instructorEntry, /ATS SIM BOX/);
  assert.doesNotMatch(instructorEntry.replace(/<[^>]+>/g, ' '), /Version 1/);
  assert.doesNotMatch(instructorEntry.replace(/<[^>]+>/g,' '), /BETA PROJECT|UNDER DEVELOPMENT|USER TRIALS/);
  assert.match(instructorEntry, /href="\.\.\/index\.html"/);
  assert.match(instructorWorker, /reds-atc-suite-/);
});
