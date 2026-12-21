/*
The contents of this file are subject to the Common Public Attribution License Version 1.0 (the "License"); you may not use this file except in compliance with the License. You may obtain a copy of the License at https://opensource.org/license/cpal_1-0. The License is based on the Mozilla Public License Version 1.1 but Sections 14 and 15 have been added to cover use of software over a computer network and provide for limited attribution for the Original Developer. In addition, Exhibit A has been modified to be consistent with Exhibit B.
Software distributed under the License is distributed on an "AS IS" basis, WITHOUT WARRANTY OF ANY KIND, either express or implied. See the License for the specific language governing rights and limitations under the License.
The Original Code is ATS SIM BOX.
The Original Developer is the Initial Developer.
The Initial Developer of the Original Code is Balaram Reddy. All portions of the code written by Balaram Reddy are Copyright (c) 2026 Balaram Reddy. All Rights Reserved.
Contributor(s): None designated in this initial notice.
No alternative licence is designated for this CPAL version. Historical MIT releases retain the permissions described in COPYRIGHT.md.
*/

import { access, copyFile, cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import {addLicenseFooter, copyLicenseNotices} from './build-license-notice.mjs';
const require = createRequire(import.meta.url);
const tutorialPlayer = require('../packages/qgh-engine/tutorial-player.js');

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const engineRoot = resolve(repositoryRoot, 'packages', 'qgh-engine');
const webRoot = resolve(repositoryRoot, 'apps', 'web');
const staticRoot = resolve(webRoot, 'static');
const outputRoot = resolve(webRoot, 'dist');
const suiteWebOutputRoot = resolve(repositoryRoot, 'apps', 'suite-web', 'dist');
const instructorLedOutputRoot = resolve(outputRoot, 'instructor-led');

const engineFiles = [
  'ats-simbox-logo.png',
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
  'single.html',
  'setup-loading.js',
  'simulator-core.js',
  'scope-visuals.js',
  'procedure-core.js',
  'procedure-intent.js',
  'procedure-workspace.js',
  'procedure.css',
  'radio-session.js',
  'radio-workspace.js',
  'headphone-consent.js',
  'pilot-voice-engine.js',
  'pilot-voice-worker.js',
  'pilot-voices/manifest.json',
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
];

const sharedProceduralFiles = [
  'setup-loading.css',
  'suryakiran-formation.webp',
];

const pageFiles = ['index.html', 'user-guide.html', 'training-centre.html', 'single.html', 'tactical.html'];
const pwaFiles = [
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
];

const webHead = version => `
  <!-- QGH_WEB_HEAD -->
  <link rel="manifest" href="manifest.webmanifest">
  <link rel="icon" type="image/png" sizes="32x32" href="icons/favicon-32.png">
  <link rel="apple-touch-icon" sizes="180x180" href="icons/apple-touch-icon.png">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="default">
  <meta name="apple-mobile-web-app-title" content="ATS SIM BOX">
  <meta property="og:title" content="ATS SIM BOX">
  <meta property="og:description" content="Offline single-aircraft and tactical QGH training simulator.">
  <link rel="stylesheet" href="pwa.css?v=${version}">
`;

const webDistribution = `
        <!-- QGH_WEB_DISTRIBUTION -->
        <section class="entry-web-distribution" id="webDistribution" aria-label="Install and downloads" hidden>
          <div class="entry-web-distribution-head">
            <span>ATS SIM BOX · WEB APP</span>
          </div>
          <div class="entry-web-grid">
            <button class="entry-web-install" id="installWebApp" type="button">INSTALL ATS SIM BOX ON THIS DEVICE</button>
            <div class="entry-native-downloads" id="nativeDownloads" hidden>
              <a id="downloadWindows" href="#" target="_blank" rel="noopener noreferrer" hidden>WINDOWS INSTALLER</a>
              <a id="downloadAndroid" href="#" target="_blank" rel="noopener noreferrer" hidden>ANDROID APK</a>
            </div>
          </div>
          <p class="entry-release-availability" id="releaseAvailability">Native downloads are added with the public release.</p>
        </section>
        <dialog class="pwa-install-sheet" id="pwaInstallSheet" aria-labelledby="pwaInstallTitle">
          <div class="pwa-install-sheet-card">
            <button class="pwa-install-close" id="closeInstallSheet" type="button" aria-label="Close install instructions">×</button>
            <span>ATS SIM BOX</span>
            <h2 id="pwaInstallTitle">Install ATS SIM BOX</h2>
            <div id="pwaInstallContent"></div>
          </div>
        </dialog>
`;

const webInstructorGateway = `
        <!-- QGH_WEB_INSTRUCTOR_GATEWAY -->
        <nav class="entry-program-tabs" aria-label="Training route">
          <a class="entry-program-tab entry-program-tab--active" href="index.html" aria-current="page">INDIVIDUAL PRACTICE</a>
          <a class="entry-program-tab" href="instructor-led/index.html">Switch to instructor-led training</a>
        </nav>
`;

const webInstructorGatewayNote = `
        <p class="entry-training-note">Practise on your own, then review the flight paths and command log.</p>
`;

function assertReplaced(html, target, replacement, pageName) {
  if (!html.includes(target)) {
    throw new Error(`Could not locate the expected ${pageName} insertion point.`);
  }
  return html.replace(target, replacement);
}

function addPwaMarkup(pageName, source, version, includeSuite) {
  // The simulator's shared pages intentionally use versioned asset URLs. Rewrite
  // their query strings for each PWA build so a browser cannot retain a previous
  // voice or simulator script after the service worker has updated.
  let html = addLicenseFooter(source).replace(/\?v=[0-9][a-zA-Z0-9.+-]*/g, `?v=${version}`);
  html = html.replace(/((?:src|href)="[a-zA-Z0-9_./-]+\.(?:js|css))"/g, `$1?v=${version}"`);

  if (!html.includes("worker-src 'self'")) {
    const framePolicy = pageName === 'training-centre.html'
      ? 'frame-src https://www.youtube-nocookie.com'
      : "frame-src 'none'";
    html = assertReplaced(
      html,
      framePolicy,
      `${framePolicy}; worker-src 'self'`,
      pageName
    );
  }

  if (!html.includes('QGH_WEB_HEAD')) {
    html = assertReplaced(html, '</head>', `${webHead(version)}</head>`, pageName);
  }

  if (pageName === 'index.html') {
    if (!html.includes('QGH_WEB_INSTRUCTOR_GATEWAY')) {
      const intro = '        <header class="entry-intro">';
      html = assertReplaced(html, intro, `${webInstructorGateway}${intro}`, pageName);
    }
    const quote = '        <p class="entry-quote">“Order in the air begins with clarity on the ground.”</p>';
    html = assertReplaced(html, quote, `${quote}${webInstructorGatewayNote}${includeSuite ? '' : webDistribution}`, pageName);
  }

  if (!html.includes('pwa-register.js')) {
    const scripts = pageName === 'index.html' && !includeSuite
      ? `  <script defer src="web-environment.js?v=${version}"></script>\n  <script defer src="release-links.js?v=${version}"></script>\n  <script defer src="web-distribution.js?v=${version}"></script>\n  <script defer src="pwa-register.js?v=${version}"></script>\n`
      : `  <script defer src="web-environment.js?v=${version}"></script>\n  <script defer src="pwa-register.js?v=${version}"></script>\n`;
    html = assertReplaced(html, '</body>', `${scripts}</body>`, pageName);
  }
  if (pageName === 'training-centre.html') html = html.replace('</head>', `  <script defer src="tutorial-player.js?v=${version}"></script>\n</head>`);

  // Older deployed workers normalize any lone ?v= query to their old cache.
  // A second release key keeps new HTML and its scripts coherent even before
  // the user activates the waiting update. The new worker caches this exact
  // current-release shape, so the same URLs remain usable offline.
  return html.replace(/\?v=[0-9][a-zA-Z0-9.+-]*(?=["'])/g, `?v=${version}&amp;release=${version}`);
}

async function copyEngineFile(relativePath) {
  const source = resolve(engineRoot, relativePath);
  const destination = resolve(outputRoot, relativePath);
  await mkdir(dirname(destination), { recursive: true });
  await copyFile(source, destination);
}

async function copyStaticFile(relativePath) {
  const source = resolve(staticRoot, relativePath);
  const destination = resolve(outputRoot, relativePath);
  await mkdir(dirname(destination), { recursive: true });
  await copyFile(source, destination);
}

async function readWebVersion() {
  const versionFile = resolve(staticRoot, 'app-version.json');
  const { version } = JSON.parse(await readFile(versionFile, 'utf8'));
  if (typeof version !== 'string' || !/^\d+\.\d+\.\d+(?:[-+][a-zA-Z0-9.-]+)?$/.test(version)) {
    throw new Error('apps/web/static/app-version.json must contain a safe semantic version string.');
  }
  return version;
}

async function applyVersionToServiceWorker(version) {
  const workerPath = resolve(outputRoot, 'service-worker.js');
  const worker = await readFile(workerPath, 'utf8');
  if (!worker.includes('__QGH_VERSION__')) {
    throw new Error('The service worker is missing its version token.');
  }
  await writeFile(workerPath, worker.replaceAll('__QGH_VERSION__', version), 'utf8');
}

async function buildInstructorLedSuite() {
  // The instructor-led package is built as its own PWA first. Copying that
  // allowlisted package into a subdirectory gives it a separate service-worker
  // scope, cache namespace and install identity without widening the existing
  // QGH application's offline cache boundary.
  await import('./build-suite-web.mjs');
  const sharedVoiceAssets = [
    'voice-control.js', 'rt-intent-model.js', 'offline-voice-engine.js',
    'vendor/vosk-browser-0.0.8.js', 'voice-models/qgh-vosk-en-us-small-0.15.tar.gz',
  ];
  const sharedSources = new Set(sharedVoiceAssets.map(asset => resolve(suiteWebOutputRoot, asset)));
  await cp(suiteWebOutputRoot, instructorLedOutputRoot, {
    recursive: true,
    force: true,
    filter: source => !sharedSources.has(resolve(source)),
  });
  for (const page of ['instructor.html', 'student.html', 'service-worker.js']) {
    const path = resolve(instructorLedOutputRoot, page);
    let contents = await readFile(path, 'utf8');
    for (const asset of sharedVoiceAssets) {
      contents = contents.replaceAll('src="' + asset, 'src="../' + asset)
        .replaceAll("'./" + asset + "'", "'../" + asset + "'");
    }
    await writeFile(path, contents);
  }

  for (const page of ['index.html', 'instructor.html', 'student.html', 'service-worker.js']) {
    try {
      await access(resolve(instructorLedOutputRoot, page));
    } catch {
      throw new Error(`Instructor-led build is missing required output: ${page}`);
    }
  }
}

async function build() {
  const version = await readWebVersion();
  const includeSuite = process.env.QGH_PROCEDURAL_BETA === '1';
  const pilotPack = JSON.parse(await readFile(resolve(engineRoot, 'pilot-voices/manifest.json'), 'utf8'));
  if (!Array.isArray(pilotPack.assets) || !pilotPack.assets.length) throw new Error('Pilot voice pack manifest is empty.');
  const filesToCopy = [...engineFiles];
  const seen = new Set(filesToCopy);
  for (const asset of pilotPack.assets) {
    if (typeof asset.path !== 'string' || !/^(?:pilot-voices|vendor\/pilot-tts)\/[a-zA-Z0-9_./-]+$/.test(asset.path)
      || asset.path.split('/').some(part => !part || part === '.' || part === '..') || seen.has(asset.path)
      || !/^[a-f0-9]{64}$/.test(asset.sha256) || !Number.isSafeInteger(asset.bytes) || asset.bytes < 1) {
      throw new Error('Invalid or duplicate pilot voice asset in manifest.');
    }
    const data = await readFile(resolve(engineRoot, asset.path));
    if (data.length !== asset.bytes || createHash('sha256').update(data).digest('hex') !== asset.sha256) {
      throw new Error(`Pilot voice asset checksum mismatch: ${asset.path}`);
    }
    seen.add(asset.path);
    filesToCopy.push(asset.path);
  }
  const training = JSON.parse(await readFile(resolve(engineRoot, 'training-videos.json'), 'utf8'));
  const tutorial = JSON.parse(await readFile(resolve(engineRoot, 'tutorial-video.json'), 'utf8'));
  if (tutorial.version !== version || !['pending','ready'].includes(tutorial.status)) throw new Error('Tutorial configuration version/status is invalid.');
  if (tutorial.status === 'ready' && !tutorialPlayer.configuration(tutorial, version)) {
    throw new Error('Published tutorial needs its real YouTube ID, duration and measured chapter starts.');
  }
  if (!Array.isArray(training.videos)) throw new Error('Training video manifest must contain a videos array.');
  for (const clip of training.videos) {
    if (clip.version !== version || !Number.isSafeInteger(clip.bytes) || clip.bytes < 1 || clip.bytes > 192 * 1048576) throw new Error('Training clip version/size is invalid.');
    for (const field of ['src', 'captions', 'transcript', ...(clip.poster ? ['poster'] : []), ...(clip.chaptersFile ? ['chaptersFile'] : [])]) {
      const path = clip[field];
      const allowed = { src: /\.mp4$/, captions: /\.vtt$/, transcript: /\.(txt|md)$/, poster: /\.(png|jpg|webp)$/, chaptersFile: /\.json$/ };
      if (typeof path !== 'string' || !/^training-media\/[a-zA-Z0-9_/-]+\.[a-zA-Z0-9]+$/.test(path) || path.split('/').some(part => !part || part === '..') || !allowed[field].test(path) || seen.has(path)) throw new Error('Invalid or duplicate training resource.');
      const data = await readFile(resolve(engineRoot, path));
      const limit = {src:clip.bytes,captions:512*1024,transcript:2*1048576,poster:4*1048576,chaptersFile:512*1024}[field];
      if (!data.length || data.length > limit || field === 'src' && data.length !== clip.bytes) throw new Error(`Training resource size mismatch: ${path}`);
      seen.add(path); filesToCopy.push(path);
    }
  }
  await rm(outputRoot, { recursive: true, force: true });
  await mkdir(outputRoot, { recursive: true });

  await Promise.all(filesToCopy.map(copyEngineFile));

  await Promise.all(pwaFiles.map(copyStaticFile));
  await Promise.all(sharedProceduralFiles.map(file => copyFile(
    resolve(repositoryRoot, 'packages/procedural-beta/static', file), resolve(outputRoot, file)
  )));
  await copyLicenseNotices(outputRoot, repositoryRoot);
  await applyVersionToServiceWorker(version);

  await Promise.all(pageFiles.map(async pageName => {
    const pagePath = resolve(outputRoot, pageName);
    const source = await readFile(pagePath, 'utf8');
    await writeFile(pagePath, addPwaMarkup(pageName, source, version, includeSuite), 'utf8');
  }));

  await Promise.all([...filesToCopy, ...pwaFiles, ...sharedProceduralFiles].map(async relativePath => {
    try {
      await access(resolve(outputRoot, relativePath));
    } catch {
      throw new Error(`Web build is missing required output: ${relativePath}`);
    }
  }));

  await buildInstructorLedSuite();

  // Hosted suite builds opt in; Netlify and GitHub Pages now use the same flow.
  if (includeSuite) {
    const { buildProceduralBeta } = await import('./build-procedural-beta.mjs');
    await buildProceduralBeta(outputRoot);
  }

  console.log(`Built ATS SIM BOX Version 1 (${version}) web package at ${outputRoot}`);
}

await build();
