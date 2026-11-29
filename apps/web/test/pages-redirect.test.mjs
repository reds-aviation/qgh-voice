import assert from 'node:assert/strict';
import {mkdtemp, readFile, readdir, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import {buildRedirectSite} from '../../../scripts/build-pages-redirect.mjs';

const home = 'https://voice-qgh-reds.netlify.app/';
const legacy = 'https://reds-aviation.github.io/qgh-voice/';

function visit(markup, url) {
  const link = {};
  let redirectedTo;
  const script = markup.match(/<script>([\s\S]*?)<\/script>/)[1];
  vm.runInNewContext(script, {
    URL,
    location: {href: url, replace: value => { redirectedTo = value; }},
    document: {getElementById: id => { assert.equal(id, 'continue'); return link; }},
  });
  assert.equal(link.href, redirectedTo || url);
  return redirectedTo;
}

test('Pages serves only redirects and preserves links to exercises and guide sections', async t => {
  const output = await mkdtemp(join(tmpdir(), 'ats-pages-'));
  t.after(() => rm(output, {recursive: true, force: true}));
  await buildRedirectSite(output);
  const files = (await readdir(output, {recursive: true})).map(path => path.replaceAll('\\', '/'));
  assert.ok(files.every(path => !path.includes('.') || path.endsWith('.html') || path.endsWith('/service-worker.js') || path === 'service-worker.js'));
  for (const name of ['index.html', 'qgh.html', 'single.html', 'tactical.html', 'training-centre.html', 'user-guide.html', 'instructor-led/index.html', 'instructor-led/instructor.html', 'instructor-led/student.html', 'instructor-led/training-guide.html', 'procedural-beta/index.html', 'procedural-beta/procedural.html', 'procedural-beta/procedural-guide.html', '404.html']) {
    const markup = await readFile(join(output, name), 'utf8');
    const path = name === '404.html' ? 'unknown/legacy/view' : name.replace(/(^|\/)index\.html$/, '$1');
    assert.equal(visit(markup, legacy + path + '?connection=online#session'), home + path + '?connection=online#session');
    const noScriptHome = name === '404.html' ? home : home + path;
    assert.ok(markup.includes('<noscript><meta http-equiv="refresh" content="0;url=' + noScriptHome + '">'));
    assert.ok(markup.includes('<a id="continue" href="' + noScriptHome + '"'));
  }

  const page = await readFile(join(output, '404.html'), 'utf8');
  assert.equal(visit(page, 'https://sportsofficer-sys.github.io/qgh-voice?q=1#start'), home + '?q=1#start');
  assert.equal(visit(page, legacy + 'some%20path/?return=%2F#%C3%A9'), home + 'some%20path/?return=%2F#%C3%A9');
  assert.equal(visit(page, 'https://reds-aviation.github.io/qgh-voice-other/'), home + 'qgh-voice-other/');
  for (const path of ['//other.example/path', '/%2f%2fother.example/path', '/qgh.html?next=https://other.example']) {
    assert.equal(new URL(visit(page, legacy + path)).origin, new URL(home).origin);
  }
  assert.equal(visit(page, home), undefined);
});

test('both old installed app workers migrate the next navigation without touching saved data', async t => {
  const output = await mkdtemp(join(tmpdir(), 'ats-workers-'));
  t.after(() => rm(output, {recursive: true, force: true}));
  await buildRedirectSite(output);
  for (const folder of ['', 'instructor-led/']) {
    const scope = legacy + folder;
    const listeners = new Map();
    const actions = [];
    const cachedAsset = new Response('already installed');
    const worker = await readFile(join(output, folder, 'service-worker.js'), 'utf8');
    const cachesRead = [];
    const legacyAsset = legacy + 'simulator.js';
    const installedCaches = {
      keys: async () => ['qgh-simulator-qgh-voice-v1.0.16', 'another-application'],
      open: async name => {
        cachesRead.push(name);
        return {match: async key => key === legacyAsset ? cachedAsset : undefined};
      },
    };
    vm.runInNewContext(worker, {URL, Response, caches: installedCaches, self: {
      registration: {scope}, clients: {claim: () => actions.push('claim')},
      skipWaiting: () => actions.push('skip'),
      addEventListener: (type, listener) => listeners.set(type, listener),
    }});
    for (const type of ['install', 'activate']) listeners.get(type)({waitUntil: () => {}});
    assert.deepEqual(actions, ['skip', 'claim']);
    function request(url, mode, method = 'GET', clientId = '') {
      let response;
      listeners.get('fetch')({clientId, request: {url, mode, method}, respondWith: value => { response = value; }});
      return response;
    }
    const url = scope + '?connection=online';
    const response = request(url, 'navigate');
    assert.equal(response.status, 200);
    assert.equal(visit(await response.text(), url + '#start'), home + folder + '?connection=online#start');
    assert.equal(request(url, 'same-origin'), undefined);
    assert.equal(await request(legacyAsset + '?v=1.0.16&release=1.0.16', 'same-origin', 'GET', 'active-session'), cachedAsset);
    assert.equal(request(legacyAsset + '?pin=123456', 'same-origin', 'GET', 'active-session'), undefined);
    assert.equal(request(legacy + 'api/session.json', 'same-origin', 'GET', 'active-session'), undefined);
    assert.deepEqual(cachesRead, ['qgh-simulator-qgh-voice-v1.0.16']);
    assert.equal(request(url, 'navigate', 'POST'), undefined);
    assert.equal(request('https://another.example/', 'navigate'), undefined);
    assert.equal(request('https://reds-aviation.github.io/other-project/', 'navigate'), undefined);
  }
});
