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
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const repositoryRoot = resolve(import.meta.dirname, '..', '..', '..');
const staticRoot = resolve(repositoryRoot, 'apps', 'suite-web', 'static');
const workerTemplate = readFileSync(resolve(staticRoot, 'service-worker.js'), 'utf8');
const registrationSource = readFileSync(resolve(staticRoot, 'pwa-register.js'), 'utf8');
const scope = 'https://training.example/atc-suite/';

function createWorkerHarness({ cachedResponse = null, cacheNames = [], networkFails = false, networkStatus = 200 } = {}) {
  const handlers = new Map();
  const calls = { addAll: [], deleted: [], match: [], skipWaiting: 0, fetchOptions: [] };
  const cache = {
    addAll: async paths => { calls.addAll.push([...paths]); },
    match: async request => {
      calls.match.push(request.url);
      return cachedResponse?.clone() || null;
    },
  };
  const self = {
    location: new URL(`${scope}service-worker.js`),
    registration: { scope },
    clients: { claim: async () => {} },
    addEventListener: (type, handler) => handlers.set(type, handler),
    skipWaiting: () => { calls.skipWaiting += 1; },
  };

  runInNewContext(workerTemplate.replaceAll('__ATC_SUITE_VERSION__', '0.1.0'), {
    URL,
    Request,
    Response,
    Set,
    Promise,
    caches: {
      open: async () => cache,
      keys: async () => cacheNames,
      delete: async name => {
        calls.deleted.push(name);
        return true;
      },
    },
    fetch: async (_request, options) => {
      calls.fetchOptions.push(options);
      if (networkFails) throw new TypeError('offline');
      return new Response('network', {status: networkStatus});
    },
    self,
  }, { filename: 'service-worker.js' });

  return { calls, handlers };
}

test('install precaches the complete local two-position shell', async () => {
  const harness = createWorkerHarness();
  let installation;
  harness.handlers.get('install')({ waitUntil: value => { installation = value; } });
  await installation;

  assert.equal(harness.calls.addAll.length, 1);
  const shell = harness.calls.addAll[0];
  const expectedShell = [
    './ats-simbox-logo.png',
    './icons/icon-maskable-512.png',
    './icons/apple-touch-icon.png',
    './icons/favicon-32.png',
    './LICENSE.txt',
    './COPYRIGHT.txt',
    './MIT-legacy.txt',
    './THIRD_PARTY_NOTICES.txt',
    './license-footer.css',
    './meeting-room.js',
    './',
    './index.html',
    './instructor.html',
    './student.html',
    './training-guide.html',
    './suite-command-reference.js',
    './suite.css',
    './suite-entry.js',
    './suite-entry.css',
    './suite-core.js',
    './suite-display.js',
    './suite-instructor.js',
    './suite-review.js',
    './suite-sensors.js',
    './suite-session.js',
    './suite-cloud.js',
    './remote-service.js',
    './remote-config.js',
    './suite-student.js',
    './suite-controller-voice.js',
    './suite-controller-voice.css',
    './rt-intent-model.js',
    './voice-control.js',
    './offline-voice-engine.js',
    './student-plotting.js',
    './student-plotting.css',
    './workspace-shell.js',
    './workspace-shell.css',
    './setup-loading.js',
    './setup-loading.css',
    './suryakiran-formation.webp',
    './simulator-core.js',
    './scope-visuals.js',
    './published-boundaries.js',
    './published-airspace.js',
    './published-airspace.css',
    './india-airbase-lfa-catalogue.json',
    './india-airspace.json',
    './india-aip-enroute.json',
    './procedure-core.js',
    './fonts/ibm-plex-mono-500.ttf',
    './fonts/ibm-plex-sans-400.ttf',
    './fonts/ibm-plex-sans-600.ttf',
    './fonts/OFL-1.1.txt',
    './manifest.webmanifest',
    './app-version.json',
    './pwa-register.js',
    './pwa.css',
    './icons/icon-192.png',
    './icons/icon-512.png',
  ];
  assert.deepEqual(shell, expectedShell);
  assert.equal(harness.calls.skipWaiting, 0, 'install never replaces an active session automatically');
});

test('offline preparation checks and repairs only the current shell assets', async () => {
  const harness = createWorkerHarness();
  for (const repair of [false, true]) {
    let preparation, status;
    harness.handlers.get('message')({
      source: { url: new URL('../training-centre.html', scope).href },
      data: { type: 'OFFLINE_SHELL_STATUS', repair },
      ports: [{ postMessage: payload => { status = payload; } }],
      waitUntil: value => { preparation = value; },
    });
    await preparation;
    assert.equal(status.ready, repair);
  }
  for (const url of [new URL('../single.html', scope).href, 'https://unrelated.test/training-centre.html']) {
    harness.handlers.get('message')({
      source: { url },
      data: { type: 'OFFLINE_SHELL_STATUS', repair: true },
      ports: [{ postMessage: () => assert.fail('Only the guide and suite entry may prepare this shell') }],
      waitUntil: () => assert.fail('Unexpected offline shell request'),
    });
  }
  assert.equal(harness.calls.addAll.length, 1);
  const paths = harness.calls.addAll[0].map(request => request.url);
  assert.ok(paths.includes(scope + 'student.html'));
  assert.ok(paths.includes(scope + 'instructor.html'));
  assert.ok(paths.every(path => !path.includes('vosk-browser') && !path.endsWith('.tar.gz')));
});

test('offline navigation and versioned assets use only the approved shell cache', async () => {
  const cached = new Response('offline shell');
  const harness = createWorkerHarness({ cachedResponse: cached, networkFails: true });

  let navigation;
  harness.handlers.get('fetch')({
    request: new Request(`${scope}instructor.html`, { headers: { accept: 'text/html' } }),
    respondWith: value => { navigation = value; },
  });
  assert.equal(await (await navigation).text(), 'offline shell');

  let asset;
  harness.handlers.get('fetch')({
    request: new Request(`${scope}suite-session.js?v=0.1.0`),
    respondWith: value => { asset = value; },
  });
  assert.equal(await (await asset).text(), 'offline shell');
  assert.deepEqual(harness.calls.match, [
    `${scope}instructor.html`,
    `${scope}suite-session.js`,
  ]);

  let privateResponse;
  harness.handlers.get('fetch')({
    request: new Request(`${scope}private-session.json`),
    respondWith: value => { privateResponse = value; },
  });
  assert.equal(privateResponse, undefined, 'non-shell session data is never intercepted or cached');
});

test('query-tainted, wrong-version, cross-origin and non-GET requests bypass the worker', () => {
  const harness = createWorkerHarness();
  const requests = [
    new Request(`${scope}instructor.html?session=123456`),
    new Request(`${scope}suite-session.js?v=0.0.9`),
    new Request('https://other.example/atc-suite/suite.css?v=0.1.0'),
    new Request(`${scope}student.html`, { method: 'POST' }),
  ];
  for (const request of requests) {
    let response;
    harness.handlers.get('fetch')({ request, respondWith: value => { response = value; } });
    assert.equal(response, undefined, `${request.method} ${request.url} is not intercepted`);
  }
  assert.deepEqual(harness.calls.match, []);
});

test('the local desk and PIN join links reopen only their unpersonalised page shell offline', async () => {
  const harness = createWorkerHarness({networkFails: true, cachedResponse: new Response('offline desk')});
  async function navigation(path, mode = 'navigate') {
    let result;
    harness.handlers.get('fetch')({request: {url: scope + path, method: 'GET', mode}, respondWith: reply => { result = reply; }});
    return result ? (await result).text() : null;
  }
  assert.equal(await navigation('index.html#pin=012345'), 'offline desk');
  assert.equal(await navigation('instructor.html?connection=local'), 'offline desk');
  assert.equal(await navigation('student.html?pin=012345&join=1&connection=local'), 'offline desk');
  for (const path of [
    'instructor.html?connection=local&pin=123456', 'student.html?pin=012345&join=1&connection=online',
    'student.html?connection=local&pin=12345&join=1', 'student.html?connection=local&pin=123456&join=0',
    'student.html?connection=local&connection=local&pin=123456&join=1', 'student.html?connection=local&pin=123456&join=1&extra=1'
  ]) assert.equal(await navigation(path), null, path);
  assert.equal(await navigation('instructor.html?connection=local', 'cors'), null);
  assert.deepEqual(harness.calls.match, [scope + 'index.html', scope + 'instructor.html', scope + 'student.html']);
});

test('installed instructor manifest revalidates online while normal assets stay cached', async () => {
  const harness = createWorkerHarness({cachedResponse: new Response('old manifest')});
  let reply;
  harness.handlers.get('fetch')({request: new Request(`${scope}manifest.webmanifest`), respondWith: value => {reply = value;}});
  assert.equal(await (await reply).text(), 'network');
  assert.equal(harness.calls.fetchOptions[0].cache, 'no-cache');
  assert.deepEqual(harness.calls.match, []);
});

test('installed instructor manifest remains available offline or after an HTTP error', async () => {
  for (const failure of [{networkFails: true}, {networkStatus: 503}]) {
    const harness = createWorkerHarness({...failure, cachedResponse: new Response('offline manifest')});
    let reply;
    harness.handlers.get('fetch')({request: new Request(`${scope}manifest.webmanifest`), respondWith: value => {reply = value;}});
    assert.equal(await (await reply).text(), 'offline manifest');
    assert.deepEqual(harness.calls.match, [`${scope}manifest.webmanifest`]);
  }
});

test('entry navigation, shared entry layout and scope graphics survive offline use', async () => {
  const harness = createWorkerHarness({cachedResponse:new Response('bundled asset'),networkFails:true});
  for (const path of ['suite-entry.js','suite-entry.css','scope-visuals.js']) {
    let response;
    harness.handlers.get('fetch')({request:new Request(`${scope}${path}?v=0.1.0`),respondWith:value=>{response=value;}});
    assert.equal(await (await response).text(),'bundled asset',path);
  }
  assert.deepEqual(harness.calls.match,['suite-entry.js','suite-entry.css','scope-visuals.js'].map(path=>`${scope}${path}`));
});

test('activation removes only earlier ATC suite generations', async () => {
  const harness = createWorkerHarness({
    cacheNames: [
      'reds-atc-suite-atc-suite-v0.0.9',
      'reds-atc-suite-atc-suite-v0.1.0',
      'qgh-simulator-atc-suite-v5.0.4',
      'another-app-v1',
    ],
  });
  let activation;
  harness.handlers.get('activate')({ waitUntil: value => { activation = value; } });
  await activation;
  assert.deepEqual(harness.calls.deleted, ['reds-atc-suite-atc-suite-v0.0.9']);
});

test('waiting updates remain invisible across instructor, student, admission and review phases', async () => {
  const serviceWorkerListeners = new Map();
  const windowListeners = new Map();
  let activeSession = '#activeWorkspace';
  let observeVisibility;
  let observerOptions;
  let clickUpdate;
  let postCount = 0;
  let reloadCount = 0;
  const copy = { textContent: '' };
  const button = { addEventListener: (_type, listener) => { clickUpdate = listener; } };
  const notice = {
    className: '',
    setAttribute: () => {},
    set innerHTML(_value) {},
    querySelector: selector => selector === 'button' ? button : copy,
  };
  const waiting = { postMessage: () => { postCount += 1; } };
  const registration = {
    waiting,
    installing: null,
    addEventListener: () => {},
    update: async () => {},
  };
  const document = {
    body: { append: () => {} },
    visibilityState: 'visible',
    createElement: () => notice,
    addEventListener: () => {},
    querySelector: selector => activeSession && selector.includes(activeSession) ? {} : null,
  };
  const window = {
    addEventListener: (type, listener) => windowListeners.set(type, listener),
    location: { reload: () => { reloadCount += 1; } },
  };
  const navigator = {
    serviceWorker: {
      controller: {},
      ready: Promise.resolve(registration),
      register: async () => registration,
      addEventListener: (type, listener) => serviceWorkerListeners.set(type, listener),
    },
  };

  runInNewContext(registrationSource, {
    document,
    location: { protocol: 'https:' },
    navigator,
    window,
    MutationObserver: class { constructor(callback) { observeVisibility = callback; } observe(_body, options) { observerOptions = options; } },
  }, { filename: 'pwa-register.js' });

  await windowListeners.get('load')();
  assert.equal(typeof clickUpdate, 'function');
  assert.equal(notice.hidden, true, 'a waiting update must not cover the active mobile console');
  assert.equal(button.disabled, true);
  assert.equal(observerOptions.subtree, true);
  assert.deepEqual([...observerOptions.attributeFilter], ['hidden']);
  clickUpdate();
  assert.equal(postCount, 0, 'active instructor or student sessions are not interrupted');
  assert.match(copy.textContent, /active local session/i);

  activeSession = false; observeVisibility();
  assert.equal(notice.hidden, false, 'update remains available on a safe entry page');
  assert.equal(button.disabled, false);
  for (const panel of ['#waitingPanel', '#readyPanel', '#studentWorkspace', '#reviewScreen', '#activeWorkspace']) {
    activeSession = panel; observeVisibility();
    assert.equal(notice.hidden, true, `${panel} cannot be obstructed by an update offer`);
    assert.equal(button.disabled, true);
    assert.equal(postCount, 0);
    activeSession = false; observeVisibility();
    assert.equal(notice.hidden, false);
  }
  clickUpdate();
  assert.equal(postCount, 1);
  serviceWorkerListeners.get('controllerchange')();
  assert.equal(reloadCount, 1, 'reload occurs only after the user accepts a safe update');
});

test('hidden update notices cannot be resurrected by their fixed-position flex styling', () => {
  const css = readFileSync(resolve(staticRoot, 'pwa.css'), 'utf8');
  assert.match(css, /\.pwa-update-notice\[hidden\]\s*\{\s*display:\s*none\s*!important/);
});

test('skip-waiting messages are accepted only from this suite scope', () => {
  const harness = createWorkerHarness();
  const message = harness.handlers.get('message');
  message({ data: { type: 'SKIP_WAITING' }, source: { url: 'https://training.example/other/' } });
  assert.equal(harness.calls.skipWaiting, 0);
  message({ data: { type: 'SKIP_WAITING' }, source: { url: `${scope}instructor.html` } });
  assert.equal(harness.calls.skipWaiting, 1);
});

test('suite cache and manifest identities cannot collide with the QGH PWA', () => {
  const manifest = JSON.parse(readFileSync(resolve(staticRoot, 'manifest.webmanifest'), 'utf8'));
  assert.equal(manifest.name, 'ATS SIM BOX');
  assert.equal(manifest.short_name, 'ATS SIM BOX');
  assert.equal(manifest.id, './reds-atc-training-suite');
  assert.match(workerTemplate, /reds-atc-suite-/);
  assert.doesNotMatch(workerTemplate, /qgh-simulator-/);
});
