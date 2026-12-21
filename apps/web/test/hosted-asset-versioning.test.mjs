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
import {mkdtemp, mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import {createHostedHeaderRevision, createHostedRuntimeRevision, headerAssetPaths, releaseQueryGuard, versionHostedAssets} from '../../../scripts/version-hosted-assets.mjs';

const root = resolve(import.meta.dirname, '../../..');
const revision = '2026.10.03.5';
const base = 'https://training.example/qgh-voice/';

test('hosted pages and nested runtime dependencies load one release while room identity and verified packs stay stable', async () => {
  const output = await mkdtemp(join(tmpdir(), 'qgh-hosted-assets-'));
  const fixture = {
    'index.html': '<link rel="stylesheet" href="flow-theme.css?release=2026.10.03.4"><script src="app.js?v=5.0.5&amp;release=5.0.5"></script><script src="https://cdn.example/app.js"></script><a href="user-guide.html#instructor">Guide</a>',
    'flow-theme.css': 'body{color:white}',
    'app.js': "const appVersion = fetch('app-version.json', {cache:'no-cache'}); const missing = './missing.js'; const api = '/api/procedural/state'; const pack = 'pilot-voices/manifest.json'; const model = './vendor/pilot-tts/model.wasm'; const vosk = './vendor/vosk.js'; const dependency = require('./core.js');",
    'core.js': 'globalThis.Core = {};',
    'app-version.json': '{"version":"5.0.5"}',
    'user-guide.html': '<p>Guide</p>',
    'service-worker.js': "const APP_SHELL = ['./app.js', './flow-theme.css'];",
    'vendor/vosk.js': 'globalThis.Vosk = {};',
    'vendor/pilot-tts/runtime.mjs': "const binary = 'model.wasm';",
    'vendor/pilot-tts/model.wasm': 'verified-model',
    'pilot-voices/manifest.json': '{"version":"verified-pack"}',
    'instructor-led/student.html': '<link href="../flow-theme.css?release=old" rel="stylesheet"><link href="scope-workspace.css?v=0.2.9-beta.1" rel="stylesheet"><script src="suite-student.js?v=0.2.9-beta.1"></script>',
    'instructor-led/suite-student.js': "import './student-plotting.js'; import('./student-plotting.js').then(ready); const stylesheet = '../procedural-beta/student-plotting.css';",
    'instructor-led/scope-workspace.css': 'canvas{min-height:200px}',
    'instructor-led/student-plotting.js': 'export const ready = true;',
    'instructor-led/service-worker.js': "const APP_SHELL = ['./suite-student.js'];",
    'procedural-beta/procedural.html': '<script type="module" src="browser-client.js"></script><link href="scope-workspace.css" rel="stylesheet">',
    'procedural-beta/browser-client.js': "import './remote-service.js'; const url = new URL('browser-worker.js', import.meta.url); url.searchParams.set('room', roomId); const worker = new SharedWorker(url, {name:`qgh-procedural-${roomId}`}); await import('./procedural.js');",
    'procedural-beta/browser-worker.js': "importScripts('wasm_exec.js', 'browser-room-registry.js'); const engine = await fetch('procedural-engine.wasm');",
    'procedural-beta/remote-service.js': 'export const service = true;',
    'procedural-beta/procedural.js': "import {ready} from './chart-workshop.js?v=1#module';",
    'procedural-beta/chart-workshop.js': "import './chart-geometry.js'; for (const href of ['airspace-preparation.css','student-plotting.css']) addStylesheet(href); const catalogues = ['india-airspace.json','india-aip-enroute.json'].map(path=>fetch(path));",
    'procedural-beta/chart-geometry.js': 'export const geometry = true;',
    'procedural-beta/airspace-preparation.css': 'button{color:teal}',
    'procedural-beta/student-plotting.css': '.estimate{color:violet}',
    'procedural-beta/scope-workspace.css': 'canvas{min-height:200px}',
    'procedural-beta/india-airspace.json': '{"bases":[]}',
    'procedural-beta/india-aip-enroute.json': '{"routes":[]}',
    'procedural-beta/wasm_exec.js': 'globalThis.Go = class {};',
    'procedural-beta/browser-room-registry.js': 'globalThis.Registry = {};',
    'procedural-beta/procedural-engine.wasm': 'engine',
  };
  try {
    for (const [path, value] of Object.entries(fixture)) {
      await mkdir(dirname(join(output,path)), {recursive:true});
      await writeFile(join(output,path), value);
    }
    await versionHostedAssets(output, revision);
    const read = path => readFile(join(output,path),'utf8');
    const home = await read('index.html');
    assert.ok(home.includes(`href="flow-theme.css?release=${revision}"`));
    assert.ok(home.includes(`src="app.js?v=5.0.5&amp;release=${revision}"`));
    assert.ok(home.includes('src="https://cdn.example/app.js"'));
    assert.ok(home.includes('href="user-guide.html#instructor"'));
    const student = await read('instructor-led/student.html');
    assert.ok(student.includes(`href="scope-workspace.css?v=0.2.9-beta.1&amp;release=${revision}"`));
    assert.ok(student.includes(`href="../flow-theme.css?release=${revision}"`));
    assert.ok(student.includes(`src="suite-student.js?v=0.2.9-beta.1&amp;release=${revision}"`));
    const instructorScript = await read('instructor-led/suite-student.js');
    assert.ok(instructorScript.includes(`import './student-plotting.js?release=${revision}'`));
    assert.ok(instructorScript.includes(`import('./student-plotting.js?release=${revision}')`));
    assert.ok(instructorScript.includes(`'../procedural-beta/student-plotting.css?release=${revision}'`));
    const client = await read('procedural-beta/browser-client.js');
    assert.ok(client.includes(`import './remote-service.js?release=${revision}'`));
    assert.ok(client.includes(`await import('./procedural.js?release=${revision}')`));
    assert.ok(client.includes("new URL('browser-worker.js', import.meta.url)"), 'entry URL remains stable for active rooms');
    assert.ok(client.includes('name:`qgh-procedural-${roomId}`'), 'named room identity is unchanged');
    const worker = await read('procedural-beta/browser-worker.js');
    assert.ok(worker.includes(`importScripts('wasm_exec.js?release=${revision}', 'browser-room-registry.js?release=${revision}')`));
    assert.ok(worker.includes(`fetch('procedural-engine.wasm?release=${revision}')`));
    assert.ok((await read('procedural-beta/procedural.js')).includes(`'./chart-workshop.js?v=1&release=${revision}#module'`));
    const catalogue = await read('procedural-beta/chart-workshop.js');
    for (const path of ['chart-geometry.js','airspace-preparation.css','student-plotting.css','india-airspace.json','india-aip-enroute.json']) assert.ok(catalogue.includes(`${path}?release=${revision}`), path);
    const app = await read('app.js');
    assert.ok(app.includes(`fetch('app-version.json?release=${revision}'`));
    assert.ok(app.includes(`'./vendor/vosk.js?release=${revision}'`));
    for (const reference of ["'./missing.js'", "'/api/procedural/state'", "'pilot-voices/manifest.json'", "'./vendor/pilot-tts/model.wasm'", "require('./core.js')"]) assert.ok(app.includes(reference), reference);
    for (const path of ['service-worker.js','instructor-led/service-worker.js','vendor/pilot-tts/runtime.mjs','vendor/pilot-tts/model.wasm','pilot-voices/manifest.json','procedural-beta/procedural-engine.wasm']) assert.equal(await read(path), fixture[path], path+' retains its bytes');
    const firstPass = await Promise.all(Object.keys(fixture).map(read));
    await versionHostedAssets(output,revision);
    assert.deepEqual(await Promise.all(Object.keys(fixture).map(read)), firstPass, 'repeat builds do not duplicate queries');
  } finally {
    await rm(output,{recursive:true,force:true});
  }
});

async function shellHarness(kind, currentRevision = revision, headerRevision) {
  const isRoot = kind === 'root';
  const scope = isRoot ? base : base+'instructor-led/';
  const version = isRoot ? '5.0.5' : '0.2.9-beta.1';
  const template = await readFile(resolve(root,isRoot?'apps/web/static/service-worker.js':'apps/suite-web/static/service-worker.js'),'utf8');
  const proc = isRoot ? './procedural-beta/' : '../procedural-beta/';
  const paths = ['browser-client.js','scope-workspace.css','chart-workshop.js','procedural-engine.wasm','india-airspace.json','browser-worker.js','service-worker.js'].map(path=>proc+path);
  const suiteRoot = isRoot ? './' : '../';
  paths.push(...['suite-appearance.css','suite-appearance.js','desk-header.css','desk-header.js'].map(name => suiteRoot + name));
  paths.push('../flow-theme.css','./pilot-voices/manifest.json','./vendor/pilot-tts/model.wasm');
  let source = template.replaceAll(isRoot?'__QGH_VERSION__':'__ATC_SUITE_VERSION__',version)
    .replace('const APP_SHELL = [', 'const APP_SHELL = [\n'+paths.map(path=>`  '${path}',`).join('\n'));
  source = source.replace('  if (requestUrl.search) {', `  ${releaseQueryGuard(currentRevision, headerRevision, suiteRoot)}\n  if (requestUrl.search && !isSuiteAsset) {`);
  const handlers = new Map(), matches = [], cache = {match:async request=>{matches.push(request.url);return new Response('cached current shell');}};
  const context = vm.createContext({URL,Request,Response,Set,Promise,
    caches:{open:async()=>cache},
    self:{location:{origin:'https://training.example'},registration:{scope},addEventListener:(name,fn)=>handlers.set(name,fn)}});
  const key = vm.runInContext(source+'; shellCacheKey',context);
  return {key,fetch:handlers.get('fetch'),matches,scope,version,proc};
}

test('editing the header changes its URLs without changing the simulator release or unrelated assets', async t => {
  const output = await mkdtemp(join(tmpdir(), 'qgh-header-update-'));
  t.after(() => rm(output, {recursive:true,force:true}));
  const home = '<link rel="stylesheet" href="suite-appearance.css"><script src="suite-appearance.js"></script><script src="simulator.js"></script>';
  await writeFile(join(output, 'index.html'), home);
  const setupPages = ['single.html', 'tactical.html'];
  for (const page of setupPages) {
    await writeFile(join(output, page), await readFile(join(root, 'packages/qgh-engine', page)));
  }
  for (const name of [...headerAssetPaths, 'simulator.js']) await writeFile(join(output, name), '/* original bytes */');
  const first = await createHostedHeaderRevision(output, revision);
  await writeFile(join(output, 'simulator.js'),'/* unrelated change */');
  assert.equal(await createHostedHeaderRevision(output, revision), first);
  for (const changed of ['suite-appearance.css', 'suite-appearance.js', 'voice.css', 'index.html']) {
    const file = join(output, changed), original = await readFile(file);
    await writeFile(file, Buffer.concat([original, Buffer.from('\n ')]));
    assert.notEqual(await createHostedHeaderRevision(output, revision), first, changed);
    await writeFile(file, original);
  }
  await versionHostedAssets(output, revision, first);
  const page = await readFile(join(output,'index.html'),'utf8');
  for (const asset of ['suite-appearance.css','suite-appearance.js']) assert.ok(page.includes(`${asset}?release=${first}"`), asset);
  assert.ok(page.includes(`simulator.js?release=${revision}"`));
  for (const name of setupPages) {
    const setup = await readFile(join(output, name), 'utf8');
    const voiceUrl = setup.match(/href="(voice\.css[^"]*)"/)?.[1];
    assert.ok(voiceUrl, name);
    const query = new URL(voiceUrl.replaceAll('&amp;', '&'), base).searchParams;
    assert.ok(query.get('v'), name);
    assert.equal(query.get('release'), first, name);
  }
});

for (const kind of ['root','instructor']) {
  test(`${kind} worker yields a newer header to the network and serves matching assets offline`, async () => {
    const previous = await shellHarness(kind);
    const firstHeader = `${revision}-ui-111111111111`, nextHeader = `${revision}-ui-222222222222`;
    const first = await shellHarness(kind, revision, firstHeader);
    const latest = await shellHarness(kind, revision, nextHeader);
    for (const name of ['suite-appearance.css','suite-appearance.js','desk-header.css','desk-header.js']) {
      const canonical = new URL(name, base).href;
      const request = new Request(`${canonical}?release=${nextHeader}`);
      assert.equal(previous.key(new Request(`${canonical}?release=${revision}`)).url, canonical, 'old worker has the header in its shell');
      for (const older of [previous, first]) {
        older.fetch({request, respondWith(){assert.fail('an older worker intercepted new header content');}});
        assert.equal(older.matches.length, 0, 'older worker never consulted its stale cache');
      }
      let response;
      latest.fetch({request, respondWith(value){response=value;}});
      assert.equal(await (await response).text(), 'cached current shell');
      assert.equal(latest.matches.at(-1), canonical);
      assert.equal(latest.key(new Request(`${canonical}?release=${firstHeader}`)), null);
      assert.equal(latest.key(new Request(`${canonical}?release=${revision}`)), null);
    }
    const other = new URL(latest.proc+'chart-workshop.js',latest.scope).href;
    assert.equal(latest.key(new Request(other+'?release='+nextHeader)),null);
    assert.equal(latest.key(new Request(other+'?release='+revision)).url,other);
  });

  test(`${kind} worker serves only the current release-qualified runtime from canonical offline keys`, async () => {
    const harness = await shellHarness(kind);
    for (const filename of ['scope-workspace.css','chart-workshop.js','procedural-engine.wasm','india-airspace.json']) {
      const canonical = new URL(harness.proc+filename,harness.scope).href;
      for (const query of [`release=${revision}`,`v=${harness.version}&release=${revision}`,`release=${revision}&v=${harness.version}`]) {
        assert.equal(harness.key(new Request(canonical+'?'+query)).url, canonical);
      }
      let response;
      harness.fetch({request:new Request(canonical+'?release='+revision),respondWith:promise=>{response=promise;}});
      assert.equal(await (await response).text(),'cached current shell');
      assert.equal(harness.matches.at(-1),canonical);
    }
    const canonical = new URL(harness.proc+'scope-workspace.css',harness.scope).href;
    for (const query of ['release=2026.10.03.4','release=2026.10.03.6',`release=${revision}&token=hidden`,`release=${revision}&release=${revision}`,`release=${revision}&v=wrong`,`release=${revision}&v=${harness.version}&v=${harness.version}`]) assert.equal(harness.key(new Request(canonical+'?'+query)),null,query);
    for (const path of [harness.proc+'browser-worker.js',harness.proc+'service-worker.js','./pilot-voices/manifest.json','./vendor/pilot-tts/model.wasm','./instructor.html','./index.html']) assert.equal(harness.key(new Request(new URL(path+'?release='+revision,harness.scope))),null,path);
    assert.equal(harness.key(new Request(new URL('./api/session?release='+revision,harness.scope))),null);
    assert.equal(harness.key(new Request('https://backend.example/session?release='+revision)),null);
    assert.equal(harness.key(new Request(canonical+'?release='+revision,{method:'POST'})),null);
    const previous = await shellHarness(kind,'2026.10.03.4');
    assert.equal(previous.key(new Request(canonical+'?release='+revision)),null,'an older worker yields the new release to the network');
  });
}

test('a waiting update cannot mix new entry pages with cached code for the previous connection form', async t => {
  const output = await mkdtemp(join(tmpdir(), 'qgh-runtime-update-'));
  t.after(() => rm(output, {recursive:true,force:true}));
  const release = '1.0.16';
  const files = {
    'procedural-beta/index.html': '<select id="session-mode"></select><script src="browser-client.js"></script>',
    'procedural-beta/browser-client.js': "document.getElementById('session-mode').querySelector('option');",
    'procedural-beta/procedural.js': "import './chart-workshop.js';",
    'procedural-beta/chart-workshop.js': 'export const chart = true;',
    'instructor-led/index.html': '<script src="suite-entry.js"></script>',
    'instructor-led/suite-entry.js': 'const mode = "online";'
  };
  for (const [file, value] of Object.entries(files)) {
    await mkdir(dirname(join(output,file)), {recursive:true});
    await writeFile(join(output,file), value);
  }
  const key = () => createHostedRuntimeRevision(output, release);
  const original = await key();
  assert.equal(await key(), original, 'identical inputs must reuse the installed cache');
  for (const [file, value] of Object.entries(files)) {
    await writeFile(join(output,file), value + '\n');
    assert.notEqual(await key(), original, file);
    await writeFile(join(output,file), value);
  }
  await writeFile(join(output,'procedural-beta/index.html'), '<script src="browser-client.js"></script>');
  await writeFile(join(output,'procedural-beta/browser-client.js'), "await import('./procedural.js');");
  const current = await key();
  await versionHostedAssets(output,current);
  for (const [kind, path] of [['root','procedural-beta/browser-client.js'],['instructor','instructor-led/suite-entry.js']]) {
    const page = await readFile(join(output,dirname(path),'index.html'),'utf8');
    const request = new Request(new URL(page.match(/src="([^"]+)"/)[1],new URL(path,base)));
    const canonical = new URL(path,base).href;
    assert.equal(request.url,canonical+'?release='+current);
    for (const stale of [release,original]) {
      const old = await shellHarness(kind,stale);
      assert.equal(old.key(new Request(canonical+'?release='+stale)).url,canonical);
      old.fetch({request,respondWith(){assert.fail('a stale worker intercepted the new entry script');}});
      assert.equal(old.matches.length,0);
    }
    const fresh = await shellHarness(kind,current);
    assert.equal(fresh.key(request).url,canonical);
  }
});

test('hosted qualification runs after the final generated content and both worker guards use it', async () => {
  const build = await readFile(resolve(root,'scripts/build-procedural-beta.mjs'),'utf8');
  assert.ok(build.indexOf('await versionHostedAssets(outputRoot, runtimeRevision, headerRevision)')>build.indexOf('await buildInstalledBrand(outputRoot, root)'));
  assert.throws(()=>releaseQueryGuard("x';attack()//"),/Invalid hosted asset revision/);
});
