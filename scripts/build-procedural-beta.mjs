/*
The contents of this file are subject to the Common Public Attribution License Version 1.0 (the "License"); you may not use this file except in compliance with the License. You may obtain a copy of the License at https://opensource.org/license/cpal_1-0. The License is based on the Mozilla Public License Version 1.1 but Sections 14 and 15 have been added to cover use of software over a computer network and provide for limited attribution for the Original Developer. In addition, Exhibit A has been modified to be consistent with Exhibit B.
Software distributed under the License is distributed on an "AS IS" basis, WITHOUT WARRANTY OF ANY KIND, either express or implied. See the License for the specific language governing rights and limitations under the License.
The Original Code is ATS SIM BOX.
The Original Developer is the Initial Developer.
The Initial Developer of the Original Code is Balaram Reddy. All portions of the code written by Balaram Reddy are Copyright (c) 2026 Balaram Reddy. All Rights Reserved.
Contributor(s): None designated in this initial notice.
No alternative licence is designated for this CPAL version. Historical MIT releases retain the permissions described in COPYRIGHT.md.
*/

import {buildSuiteGuides} from './build-suite-guides.mjs';
import {buildEntryTheme} from './build-entry-theme.mjs';
import {buildInstalledBrand} from './build-installed-brand.mjs';
import {addLicenseFooter} from './build-license-notice.mjs';
import {verifyProceduralScopeVisuals} from './sync-procedural-scope-visuals.mjs';
import {createHostedHeaderRevision, releaseQueryGuard, versionHostedAssets} from './version-hosted-assets.mjs';
import {readFile, writeFile, mkdir, copyFile} from 'node:fs/promises';
import {resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export async function buildProceduralBeta(outputRoot) {
  if (resolve(outputRoot) !== resolve(root,'apps/web/dist')) throw new Error('Unexpected suite output');
  const source = resolve(root,'packages/procedural-beta');
  await verifyProceduralScopeVisuals(root);
  const manifest = JSON.parse(await readFile(resolve(source,'manifest.json'),'utf8'));
  const seen = new Set();
  for (const file of manifest.files) {
    if (!/^(static|engine)\/[a-zA-Z0-9_./-]+$/.test(file.path) || file.path.split('/').includes('..') || seen.has(file.path)) throw new Error('Unsafe procedural asset');
    seen.add(file.path);
    const data = await readFile(resolve(source,file.path));
    if (data.length !== file.bytes || createHash('sha256').update(data).digest('hex') !== file.sha256) throw new Error(`Procedural asset mismatch: ${file.path}`);
    if (!file.path.startsWith('static/')) continue;
    const target = resolve(outputRoot,'procedural-beta',file.path.slice(7));
    await mkdir(dirname(target),{recursive:true});
    await writeFile(target,data);
  }
  for (const asset of ['static/scope-visuals.js','static/suite-entry.css']) {
    if (!seen.has(asset)) throw new Error(`Missing Procedural manifest asset: ${asset}`);
  }
  await copyFile(resolve(outputRoot,'procedural-beta/procedural.html'),resolve(outputRoot,'procedural-beta/index.html'));
  const landingRoot = resolve(root,'packages/site-landing');
  await copyFile(resolve(source,'static/remote-config.js'), resolve(outputRoot,'instructor-led/remote-config.js'));
  const landingAssets = ['suite-landing.css','suite-landing-register.js','hero-radar.js','hero-airspace.webp','hero-airspace-760.webp','qgh-towers.webp','procedural-airspace.webp','aircraft-icon.webp','instructor-icon.webp','iaf-roundel.png','account.html'];
  for (const asset of landingAssets) await copyFile(resolve(landingRoot,asset),resolve(outputRoot,asset));

  // Keep the already-built QGH exercise picker at a stable hosted-suite URL.
  // The shared QGH source and native apps are untouched.
  const homePath = resolve(outputRoot,'index.html');
  let qgh = await readFile(homePath,'utf8');
  const individualTab = '<a class="entry-program-tab entry-program-tab--active" href="index.html" aria-current="page">INDIVIDUAL PRACTICE</a>';
  if (!qgh.includes(individualTab)) throw new Error('Missing QGH navigation tab');
  qgh = qgh.replace(individualTab,'<a class="entry-program-tab" href="index.html">SUITE HOME</a>');
  qgh = qgh.replaceAll('Reds QGH Simulator','ATS SIM BOX').replaceAll('Reds QGH','ATS SIM BOX');
  await writeFile(resolve(outputRoot,'qgh.html'),qgh);
  const landingHTML = await readFile(resolve(landingRoot,'index.html'),'utf8');
  await writeFile(homePath, landingHTML.replace('src="suite-landing-register.js"',`src="suite-landing-register.js?release=${manifest.version}"`));

  for (const page of ['single.html','tactical.html','training-centre.html','user-guide.html']) {
    const path = resolve(outputRoot,page);
    let html = await readFile(path,'utf8');
    html = html.replaceAll('href="index.html"','href="qgh.html"').replaceAll('Reds QGH Simulator','ATS SIM BOX')
      .replaceAll('Reds QGH','ATS SIM BOX');
    const suiteLink = '<a class="mode-home-link" href="./">ATC SUITE</a>';
    if (page === 'single.html') {
      const marker = '<div class="brand"><h1>ATS SIM BOX</h1>';
      if (!html.includes(marker)) throw new Error('Missing Single QGH header for suite link');
      html = html.replace(marker, marker + suiteLink);
    } else if (page === 'tactical.html') {
      const marker = '<div class="tactical-brand"><h1>ATS SIM BOX</h1>';
      if (!html.includes(marker)) throw new Error('Missing Tactical QGH header for suite link');
      html = html.replace(marker, marker + '<a class="tactical-mode-home" href="./">ATC SUITE</a>');
    } else if (page === 'training-centre.html') {
      const marker = '<div class="header-links">';
      if (!html.includes(marker)) throw new Error('Missing Training Centre header for suite link');
      html = html.replace(marker, marker + '<a class="back-link" href="./">ATC Suite</a>')
        .replace(/src="pwa-register\.js[^"]*"/, `src="suite-landing-register.js?release=${manifest.version}"`);
    }
    await writeFile(path,html);
  }
  for (const page of ['index.html','instructor.html','student.html','training-guide.html']) {
    const path = resolve(outputRoot,'instructor-led',page);
    let html = await readFile(path,'utf8');
    html = html.replace("connect-src 'self';", "connect-src 'self' https://yigmtmdrqpufdwvzswjd.supabase.co;");
    html = html.replaceAll('<span>REDS</span> ATC TRAINING SUITE','ATS SIM BOX')
      .replaceAll('REDS ATC TRAINING SUITE','ATS SIM BOX')
      .replaceAll('Reds ATC Training Suite','ATS SIM BOX')
      .replaceAll('Reds ATC Suite','ATC Suite')
      .replaceAll('>INDIVIDUAL PRACTICE</a>','>SUITE HOME</a>');
    await writeFile(path,html);
  }
  for (const page of ['procedural.html','index.html','procedural-guide.html']) {
    const path = resolve(outputRoot,'procedural-beta',page);
    let html = await readFile(path,'utf8');
    html = html.replace('<span class="brand-mark">R</span>','<span class="brand-mark">⌖</span>')
      .replace('REDS · PROCEDURAL TRAINING','ATS SIM BOX · PROCEDURAL TRAINING')
      .replace('</head>',`<script defer src="../suite-landing-register.js?release=${manifest.version}"></script></head>`);
    await writeFile(path,html);
  }
  await buildSuiteGuides(outputRoot, root, manifest.version);
  // One guide/assistant source serves every hosted suite branch.
  for (const [page, prefix] of [
    ...['index.html','qgh.html','single.html','tactical.html','training-centre.html','user-guide.html'].map(page => [page, 'procedural-beta/']),
    ...['index.html','instructor.html','student.html','training-guide.html'].map(page => ['instructor-led/' + page, '../procedural-beta/']),
  ]) {
    const path = resolve(outputRoot,page); let html = await readFile(path,'utf8');
    if (!html.includes('suite-guide-chat.js')) html = html.replace('</head>', `<link rel="stylesheet" href="${prefix}suite-guide-chat.css"><script defer src="${prefix}guide-knowledge.js"></script><script defer src="${prefix}guide-search.js"></script><script defer src="${prefix}guide-context.js"></script><script defer src="${prefix}suite-guide-chat.js"></script></head>`);
    await writeFile(path,html);
  }
  for (const page of ['single.html','tactical.html','training-centre.html','instructor-led/index.html','instructor-led/instructor.html','instructor-led/student.html','procedural-beta/index.html','procedural-beta/procedural.html']) {
    const prefix = page.startsWith('procedural-beta/') ? '' : page.includes('/') ? '../procedural-beta/' : 'procedural-beta/';
    const path = resolve(outputRoot,page);
    const html = await readFile(path,'utf8');
    await writeFile(path,html.replace('</head>',`<link rel="stylesheet" href="${prefix}suite-tour.css"><script defer src="${prefix}suite-tour.js"></script></head>`));
  }
  const manifestPath = resolve(outputRoot,'manifest.webmanifest');
  await buildEntryTheme(outputRoot, root, manifest.version);
  const qghManifest = JSON.parse(await readFile(manifestPath,'utf8'));
  qghManifest.name = 'ATS SIM BOX';
  qghManifest.short_name = 'ATS SIM BOX';
  qghManifest.start_url = './index.html';
  await writeFile(manifestPath,JSON.stringify(qghManifest,null,2)+'\n');
  const swPath = resolve(outputRoot,'service-worker.js');
  let sw = await readFile(swPath,'utf8');
  // A new cache version must revalidate its files instead of copying the
  // previous deployment out of the browser's HTTP cache.
  const freshPrecache = source => {
    if (!source.includes('cache.addAll(APP_SHELL)')) throw new Error('Missing app-shell installation');
    return source.replace('cache.addAll(APP_SHELL)', "cache.addAll(APP_SHELL.map(asset => new Request(new URL(asset, self.registration.scope), {cache: 'reload'})))");
  };
  sw = freshPrecache(sw);
  // Refresh installed web apps when the shared interface changes between native releases.
  const headerRevision = await createHostedHeaderRevision(outputRoot, manifest.version);
  const shellHash = createHash('sha256').update(JSON.stringify(manifest.files)).update(headerRevision);
  for (const asset of ['account.html', 'instructor-led/suite-cloud.js']) {
    shellHash.update(await readFile(resolve(outputRoot, asset)));
  }
  const roomCacheRevision = shellHash.digest('hex').slice(0, 12);
  sw = sw.replace(/(const CACHE_NAME = `[^`]+)(`;)/, `$1-suite-${manifest.version}-${roomCacheRevision}$2`);
  sw = sw.replace("  './index.html',","  './index.html',\n  './qgh.html',\n  './suite-landing.css',\n  './suite-landing-register.js',\n  './hero-airspace.webp',\n  './hero-airspace-760.webp',\n  './hero-radar.js',\n  './qgh-towers.webp',\n  './procedural-airspace.webp',\n  './aircraft-icon.webp',\n  './instructor-icon.webp',\n  './iaf-roundel.png',");
  sw = sw.replace("['./', './index.html', './user-guide.html'","['./', './index.html', './qgh.html', './user-guide.html'");
  if (!sw.includes("'./qgh.html'") || !sw.includes("'./suite-landing.css'")) throw new Error('QGH offline suite shell was not updated');
  // The assistant assets are shared, cacheable and never fetch an AI service.
  sw = sw.replace("  './qgh.html',", "  './qgh.html',\n  './procedural-beta/guide-knowledge.js',\n  './procedural-beta/suite-guide-chat.js',\n  './procedural-beta/suite-guide-chat.css',\n  './procedural-beta/gyani-instructor.png',");
  const proceduralShell = [...manifest.files.filter(file => file.path.startsWith('static/')).map(file => './procedural-beta/' + file.path.slice(7)), './procedural-beta/index.html', './procedural-beta/'];
  const publicShell = [...proceduralShell, './account.html'];
  const uncached = publicShell.filter(path => !sw.includes(`'${path}'`));
  sw = sw.replace('const APP_SHELL = [', 'const APP_SHELL = [\n' + uncached.map(path => `  '${path}',`).join('\n'));
  sw = sw.replace('const APP_SHELL = [', "const APP_SHELL = [\n  './flow-theme.css',\n  './iaf-theme.css',\n  './exercise-motion.js',\n  './desk-header.js',\n  './desk-header.css',\n  './suite-appearance.js',\n  './suite-appearance.css',\n  './appearance-dark.css',\n  './qgh-cloudbreak.webp',");
  if (uncached.length && !sw.includes(`'${uncached[0]}'`)) throw new Error('Procedural offline shell was not updated');
  sw = sw.replace("['./', './index.html', './qgh.html'", "['./account.html', './procedural-beta/', './procedural-beta/index.html', './procedural-beta/procedural.html', './procedural-beta/procedural-guide.html', './', './index.html', './qgh.html'");
  sw = sw.replace('  if (requestUrl.search) {', `  const proceduralRoot = new URL('./procedural-beta/', self.registration.scope).pathname;
  const isRoomWorker = requestUrl.pathname === proceduralRoot + 'browser-worker.js'
    && [...requestUrl.searchParams.keys()].every(key => key === 'room')
    && /^[a-f0-9-]{36}$/.test(requestUrl.searchParams.get('room') || '');
  const isControllerPage = [proceduralRoot, proceduralRoot + 'index.html', proceduralRoot + 'procedural.html'].includes(requestUrl.pathname)
    && [...requestUrl.searchParams.keys()].every(key => ['position','connection'].includes(key))
    && requestUrl.searchParams.get('position') === 'student'
    && ['online','local',null].includes(requestUrl.searchParams.get('connection'));
  ${releaseQueryGuard(manifest.version, headerRevision)}
  if (requestUrl.search && !isRoomWorker && !isControllerPage && !isSuiteAsset) {`);
  await writeFile(swPath,sw);
  const instructorSWPath = resolve(outputRoot,'instructor-led/service-worker.js');
  let instructorSW = await readFile(instructorSWPath,'utf8');
  instructorSW = instructorSW.replace('const APP_SHELL = [', "const APP_SHELL = [\n  '../flow-theme.css',\n  '../iaf-theme.css',\n  '../exercise-motion.js',\n  '../desk-header.js',\n  '../desk-header.css',\n  '../suite-appearance.js',\n  '../suite-appearance.css',\n  '../appearance-dark.css',\n  '../iaf-roundel.png',\n  '../qgh-cloudbreak.webp',\n  '../qgh-towers.webp',\n  '../hero-airspace.webp',\n  '../fonts/ibm-plex-sans-400.ttf',\n  '../fonts/ibm-plex-sans-600.ttf',\n  '../fonts/ibm-plex-mono-500.ttf',\n  '../suite-landing-register.js',");
  instructorSW = instructorSW.replace('  if (requestUrl.search) {', `  ${releaseQueryGuard(manifest.version, headerRevision, '../')}
  if (requestUrl.search && !isSuiteAsset) {`);
  instructorSW = freshPrecache(instructorSW);
  instructorSW = instructorSW.replace(/(const CACHE_NAME = `[^`]+)(`;)/, `$1-guide-${manifest.version}-${roomCacheRevision}$2`)
    .replace("  './suite.css',", "  './suite.css',\n  '../procedural-beta/guide-knowledge.js',\n  '../procedural-beta/guide-search.js',\n  '../procedural-beta/guide-context.js',\n  '../procedural-beta/current-flow-guide.css',\n  '../procedural-beta/suite-guide-chat.js',\n  '../procedural-beta/suite-guide-chat.css',\n  '../procedural-beta/gyani-instructor.png',\n  '../procedural-beta/suite-tour.js',\n  '../procedural-beta/suite-tour.css',");
  await writeFile(instructorSWPath,instructorSW);
  await buildInstalledBrand(outputRoot, root);
  // The hosted suite replaces its entry and generated guides after the
  // individual build. Restore the same launch-page credit on those outputs.
  for (const page of ['index.html','qgh.html','single.html','tactical.html','training-centre.html','user-guide.html',
    'instructor-led/index.html','instructor-led/instructor.html','instructor-led/student.html','instructor-led/training-guide.html',
    'procedural-beta/index.html','procedural-beta/procedural.html','procedural-beta/procedural-guide.html']) {
    const path = resolve(outputRoot, page);
    const html = await readFile(path, 'utf8');
    await writeFile(path, addLicenseFooter(html, page.startsWith('procedural-beta/') ? '../' : ''), 'utf8');
  }
  await versionHostedAssets(outputRoot, manifest.version, headerRevision);
  console.log(`Built ATS SIM BOX Version 1 with Procedural (${manifest.version})`);
}
