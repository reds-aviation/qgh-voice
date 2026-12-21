/*
The contents of this file are subject to the Common Public Attribution License Version 1.0 (the "License"); you may not use this file except in compliance with the License. You may obtain a copy of the License at https://opensource.org/license/cpal_1-0. The License is based on the Mozilla Public License Version 1.1 but Sections 14 and 15 have been added to cover use of software over a computer network and provide for limited attribution for the Original Developer. In addition, Exhibit A has been modified to be consistent with Exhibit B.
Software distributed under the License is distributed on an "AS IS" basis, WITHOUT WARRANTY OF ANY KIND, either express or implied. See the License for the specific language governing rights and limitations under the License.
The Original Code is ATS SIM BOX.
The Original Developer is the Initial Developer.
The Initial Developer of the Original Code is Balaram Reddy. All portions of the code written by Balaram Reddy are Copyright (c) 2026 Balaram Reddy. All Rights Reserved.
Contributor(s): None designated in this initial notice.
No alternative licence is designated for this CPAL version. Historical MIT releases retain the permissions described in COPYRIGHT.md.
*/

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';
import { parseHTML } from 'linkedom';
import {headerAssetPaths} from '../../scripts/version-hosted-assets.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');

test('Pages package: guide links, assets, unique IDs and safe offline room routes',async()=>{
  execFileSync(process.execPath,['scripts/build-web.mjs'],{cwd:root,env:{...process.env,QGH_PROCEDURAL_BETA:'1'},stdio:'pipe'});
  const dist=resolve(root,'apps/web/dist');
  const base='https://example.test/qgh-voice/';
  const release=JSON.parse(readFileSync(resolve(root,'packages/procedural-beta/manifest.json'),'utf8')).version;
  const {document:home}=parseHTML(readFileSync(resolve(dist,'index.html'),'utf8'));
  const headerRelease=new URL(home.querySelector('link[href*="suite-appearance.css"]').getAttribute('href'),base).searchParams.get('release');
  assert.ok(headerRelease?.startsWith(release+'-ui-') && /-ui-[0-9a-f]{12}$/.test(headerRelease),'the header uses a content-specific release');
  const {document:proceduralEntry}=parseHTML(readFileSync(resolve(dist,'procedural-beta/index.html'),'utf8'));
  const runtimeRelease=new URL(proceduralEntry.querySelector('script[src*="browser-client.js"]').getAttribute('src'),base).searchParams.get('release');
  assert.ok(runtimeRelease?.startsWith(release+'-web-') && /-web-[0-9a-f]{12}$/.test(runtimeRelease),'installed clients must request the code for this build');
  const assetRelease = path => headerAssetPaths.includes(path) ? headerRelease : runtimeRelease;
  const client=readFileSync(resolve(dist,'procedural-beta/browser-client.js'),'utf8');
  assert.ok(client.includes(`import('./procedural.js?release=${runtimeRelease}')`),'the entry point and lazy-loaded desk use the same build');
  for(const file of ['offline-setup.html','offline-setup.md','offline-guide.css']) assert.equal(existsSync(resolve(dist,file)),false,'private handbook must not be published');
  const pages=['index.html','qgh.html','single.html','tactical.html','training-centre.html','user-guide.html','instructor-led/index.html','instructor-led/instructor.html','instructor-led/student.html','instructor-led/training-guide.html','procedural-beta/index.html','procedural-beta/procedural.html','procedural-beta/procedural-guide.html'];
  const redirects=new Set(['user-guide.html','instructor-led/training-guide.html','procedural-beta/procedural-guide.html']);
  for(const page of pages) {
    const html=readFileSync(resolve(dist,page),'utf8'),{document}=parseHTML(html),ids=[...document.querySelectorAll('[id]')].map(el=>el.id);
    assert.equal(new Set(ids).size,ids.length,`duplicate ID in ${page}`);
    assert.match(document.querySelector('title').textContent,/ATS SIM BOX/,`${page}: common product name`);
    if(page!=='training-centre.html'){
      assert.doesNotMatch(document.querySelector('title').textContent,/\bversion\s*\d|\bbeta\b/i,`${page}: no public app version tag`);
      assert.doesNotMatch(document.body.textContent,/\bversion\s*\d/i,`${page}: version details belong in Training guide`);
    }
    assert.doesNotMatch(document.body.textContent,/\bBETA\b|UNDER DEVELOPMENT|USER TRIALS|ATC TRAINING SUITE|Reds QGH Simulator/i,`${page}: no stale visible branding or release stage`);
    assert.ok(!html.includes('offline-setup'), `private handbook link in ${page}`);
    if (!redirects.has(page)) {
      assert.ok(html.includes('suite-guide-chat.js'), `missing Saarthi in ${page}`);
      const header = document.querySelector('header.ats-masthead');
      assert.ok(header?.querySelector('a.ats-masthead-brand img[alt=""]'), `${page}: brand returns home`);
      const actions = header.querySelector('.ats-masthead-actions');
      assert.equal(actions.children.length, 2, `${page}: two primary navigation actions`);
      assert.ok(actions.querySelector('a.ats-guide-link[href*="training-centre.html"]'), page);
      assert.ok(actions.querySelector('button[data-ats-settings-open][aria-haspopup="dialog"]'), page);
      assert.ok(header.querySelector('[data-ats-help-dock]'), `${page}: contextual help remains available`);
    }
    assert.ok(!html.includes('entry-theme.css'),`deferred theme included in ${page}`);
    if(['qgh.html','single.html','tactical.html'].includes(page))assert.ok(!html.includes('guided-familiarisation.js'),`${page}: legacy tour must not compete with the shared suite tour`);
    if(['single.html','tactical.html'].includes(page))assert.ok(html.includes('suite-tour.js'),`${page}: shared tour is available`);
    const install = document.querySelector('#installWebApp');
    assert.equal(Boolean(install), page === 'index.html', `${page}: install belongs on suite home`);
    if (install) {
      assert.ok(install.closest('.suite-footer'), 'install stays beside the creator credit on Home');
      assert.equal(install.textContent, 'Install app');
      assert.ok(document.querySelector('#pwaInstallSheet'));
      assert.match(html, /src="web-distribution\.js\?/);
    }
    for(const el of document.querySelectorAll('script[src],link[href],img[src],a[href]')) {
      const value=el.getAttribute('src') || el.getAttribute('href');
      if(!value || value.startsWith('#')) continue;
      const url=new URL(value,new URL(page,base));
      if(!url.href.startsWith(base)) continue;
      const path=decodeURIComponent(url.pathname.slice('/qgh-voice/'.length));
      assert.ok(existsSync(resolve(dist,path.endsWith('/')?path+'index.html':path)),`${page}: missing ${value}`);
      if ((el.tagName === 'SCRIPT' || (el.tagName === 'LINK' && el.getAttribute('rel') === 'stylesheet')) && /\.(?:css|m?js)$/.test(path) && !/(?:^|\/)(?:service-worker|browser-worker)\.js$/.test(path) && !/^(?:pilot-voices\/|vendor\/pilot-tts\/)/.test(path)) {
        assert.equal(url.searchParams.get('release'),assetRelease(path),`${page}: runtime ${value} uses this release`);
      }
    }
  }
  for (const page of ['instructor-led/index.html','instructor-led/student.html','procedural-beta/index.html','procedural-beta/procedural.html']) {
    const {document}=parseHTML(readFileSync(resolve(dist,page),'utf8'));
    const styles=[...document.querySelectorAll('link[rel="stylesheet"]')].map(link=>new URL(link.getAttribute('href'),new URL(page,base)).pathname.split('/').at(-1));
    assert.equal(styles.filter(path=>path==='suite-entry.css').length,1,`${page}: shared entry rules loaded once`);
    assert.ok(styles.indexOf('suite-entry.css')>styles.indexOf('flow-theme.css'),`${page}: shared layout follows generated theme`);
    assert.equal(styles.filter(path=>path==='iaf-theme.css').length,1,`${page}: IAF palette loaded once`);
    assert.ok(styles.indexOf('iaf-theme.css')>styles.indexOf('suite-entry.css'),`${page}: IAF palette follows shared entry rules`);
  }
  for (const [page,renderer] of [['single.html','simulator.js'],['tactical.html','tactical-simulator.js'],['instructor-led/instructor.html','suite-display.js'],['procedural-beta/index.html','browser-client.js'],['procedural-beta/procedural.html','browser-client.js']]) {
    const {document}=parseHTML(readFileSync(resolve(dist,page),'utf8'));
    const scripts=[...document.querySelectorAll('script[src]')];
    const names=scripts.map(script=>new URL(script.getAttribute('src'),new URL(page,base)).pathname.split('/').at(-1));
    assert.equal(names.filter(path=>path==='scope-visuals.js').length,1,`${page}: one canonical scope helper`);
    assert.ok(names.indexOf('scope-visuals.js')<names.indexOf(renderer),`${page}: scope helper loads before renderer`);
    const helper=scripts[names.indexOf('scope-visuals.js')];
    assert.ok(helper.hasAttribute('defer')&&!helper.hasAttribute('type'),`${page}: optional helper is a classic deferred script`);
  }
  const helper=readFileSync(resolve(root,'packages/qgh-engine/scope-visuals.js'),'utf8');
  for (const path of ['scope-visuals.js','instructor-led/scope-visuals.js','procedural-beta/scope-visuals.js']) {
    assert.equal(readFileSync(resolve(dist,path),'utf8'),helper,`${path}: identical canonical scope helper`);
  }
  assert.equal(readFileSync(resolve(dist,'instructor-led/suite-entry.css'),'utf8'),readFileSync(resolve(dist,'procedural-beta/suite-entry.css'),'utf8'),'both families receive one shared entry stylesheet');
  const canonicalGuide=readFileSync(resolve(dist,'training-centre.html'),'utf8');
  assert.equal((canonicalGuide.match(/id="current-flow"/g)||[]).length,1);
  assert.ok(canonicalGuide.includes('I am also learning.'),'Training guide explains Saarthi limitations');
  const{document:guideDocument}=parseHTML(canonicalGuide);
  const {document:homeDocument}=parseHTML(readFileSync(resolve(dist,'index.html'),'utf8'));
  assert.equal(homeDocument.querySelector('main').firstElementChild.className, 'suite-hero');
  assert.equal(homeDocument.querySelector('#offline-preparation, #offline-prepare-core, #offline-prepare-voice'),null);
  assert.ok(homeDocument.getElementById('installWebApp'));
  const {document:qghLanding}=parseHTML(readFileSync(resolve(dist,'qgh.html'),'utf8'));
  assert.equal(qghLanding.querySelector('h1#entryTitle')?.textContent, 'QGH');
  assert.ok(qghLanding.querySelector('.entry-header button#entryVoiceToggle[aria-expanded="false"][aria-controls="entryVoicePanel"]'));
  assert.ok(qghLanding.querySelector('.entry-app > #entryVoicePanel[hidden]'));
  assert.ok(guideDocument.querySelector('.section-nav a[href="#offline-preparation"]'));
  assert.ok(guideDocument.querySelector('#offline-preparation #offline-prepare-core'));
  assert.ok(guideDocument.querySelector('#offline-preparation #offline-prepare-voice'));
  assert.ok(guideDocument.querySelector('.offline-guide-inventory dd > #offline-voice-status[role="status"]'));
  assert.ok(guideDocument.querySelector('#offline-preparation a[href="#demonstrations"]'));
  const guideScripts=[...guideDocument.querySelectorAll('script[src]')].map(script=>
    new URL(script.getAttribute('src'),base).pathname.split('/').at(-1));
  assert.equal(guideScripts.filter(path=>path==='suite-landing-register.js').length,1);
  assert.ok(!guideScripts.includes('pwa-register.js'), 'guide runs only one shell registration handler');
  for(const id of ['qgh','instructor','procedural','calls','demonstrations'])assert.ok(guideDocument.getElementById(id),'one guide includes '+id);
  for(const [page,anchor,prefix] of [['user-guide.html','',''],['instructor-led/training-guide.html','instructor','../'],['procedural-beta/procedural-guide.html','procedural','../']]) {
    const {document}=parseHTML(readFileSync(resolve(dist,page),'utf8'));
    const destination=`${prefix}training-centre.html${anchor?'#'+anchor:''}`;
    assert.equal(document.querySelector('meta[name="training-guide-redirect"]').getAttribute('content'),destination);
    assert.equal(document.querySelector('link[rel="canonical"]').getAttribute('href'),`${prefix}training-centre.html`);
    assert.ok(document.querySelector(`a[href="${destination}"]`),`${page}: usable redirect fallback`);
    const common=guideDocument;
    if(anchor)assert.ok(common.getElementById(anchor),`${page}: common guide destination exists`);
    assert.ok([...common.querySelectorAll('script[src]')].some(script => new URL(script.getAttribute('src'),base).pathname === '/qgh-voice/procedural-beta/suite-guide-chat.js'),`${page}: common guide has Saarthi`);
    assert.equal(document.querySelectorAll('#current-flow').length,0,`${page}: no competing handbook`);
  }
  const context=vm.createContext({URL,Request,Response,console,self:{registration:{scope:base},location:{origin:'https://example.test'},addEventListener(){}}});
  const sw=vm.runInContext(readFileSync(resolve(dist,'service-worker.js'),'utf8')+';({APP_SHELL,shellCacheKey})',context);
  assert.equal(new Set(sw.APP_SHELL).size,sw.APP_SHELL.length,'duplicate precache URL');
  for(const path of sw.APP_SHELL) assert.ok(existsSync(resolve(dist,path.endsWith('/')?path+'index.html':path)),`missing precache ${path}`);
  for (const path of ['scope-visuals.js','procedural-beta/scope-visuals.js','procedural-beta/suite-entry.css','iaf-theme.css']) {
    assert.ok(sw.APP_SHELL.includes('./'+path),`${path}: available in suite offline shell`);
    assert.equal(sw.shellCacheKey(new Request(new URL(path+'?release='+assetRelease(path),base))).url,new URL(path,base).href,`${path}: current release uses offline asset`);
  }
  assert.ok(sw.APP_SHELL.includes('./iaf-roundel.png'),'IAF roundel is available in suite offline shell');
  assert.equal(sw.shellCacheKey(new Request(new URL('iaf-roundel.png',base))).url,new URL('iaf-roundel.png',base).href,'IAF roundel uses its canonical offline asset');
  const worker=new URL('procedural-beta/browser-worker.js?room=12345678-1234-1234-1234-123456789abc',base);
  assert.equal(sw.shellCacheKey(new Request(worker)).url,new URL('procedural-beta/browser-worker.js',base).href);
  assert.ok(sw.shellCacheKey(new Request(new URL('procedural-beta/procedural.html?position=student&connection=online',base))));
  assert.equal(sw.shellCacheKey(new Request(new URL('procedural-beta/procedural.html?untrusted=1',base))),null);
  assert.equal(sw.shellCacheKey(new Request('https://example.supabase.co/rest/v1/rpc/atc_session')),null);
  for (const file of ['account.html', 'desk-header.css', 'desk-header.js']) {
    const publicUrl = new URL(file, base);
    assert.equal(sw.shellCacheKey(new Request(publicUrl))?.url, publicUrl.href, file);
  }
  for(const file of ['browser-client.js','procedural.js','traffic-setup.js']) {
    const url=new URL('procedural-beta/'+file,base);
    assert.equal(sw.shellCacheKey(new Request(url+'?release='+release)),null,'retired runtime key must not match the new cache');
    assert.equal(sw.shellCacheKey(new Request(url+'?release='+runtimeRelease)).url,url.href);
  }
  assert.equal(sw.shellCacheKey(new Request(new URL('flow-theme.css?release='+headerRelease,base))).url,new URL('flow-theme.css',base).href);
  assert.equal(sw.shellCacheKey(new Request(new URL('flow-theme.css?release='+release,base))),null);
  assert.equal(sw.shellCacheKey(new Request(new URL('flow-theme.css?release=untrusted',base))),null);
  for(const file of ['service-worker.js','instructor-led/service-worker.js']) {
    const handlers=new Map();let requests,installation;
    const workerScope=new URL(file,base).href.replace('service-worker.js','');
    const installContext=vm.createContext({URL,Request,Response,console,
      caches:{open:async()=>({addAll:async values=>{requests=values;}})},
      self:{registration:{scope:workerScope},location:{origin:'https://example.test'},addEventListener:(name,fn)=>handlers.set(name,fn)}});
    const precache=vm.runInContext(readFileSync(resolve(dist,file),'utf8')+';APP_SHELL',installContext);
    if(file==='instructor-led/service-worker.js') {
      for(const path of ['../iaf-theme.css','../iaf-roundel.png']) assert.ok(precache.includes(path),`${path}: available in instructor offline shell`);
    }
    handlers.get('install')({waitUntil:value=>{installation=value;}});await installation;
    assert.ok(requests.length>10);
    assert.ok(requests.every(request=>request.cache==='reload'),`${file} must not precache stale HTTP responses`);
  }
});
