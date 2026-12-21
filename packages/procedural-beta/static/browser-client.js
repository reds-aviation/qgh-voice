/*
The contents of this file are subject to the Common Public Attribution License Version 1.0 (the "License"); you may not use this file except in compliance with the License. You may obtain a copy of the License at https://opensource.org/license/cpal_1-0. The License is based on the Mozilla Public License Version 1.1 but Sections 14 and 15 have been added to cover use of software over a computer network and provide for limited attribution for the Original Developer. In addition, Exhibit A has been modified to be consistent with Exhibit B.
Software distributed under the License is distributed on an "AS IS" basis, WITHOUT WARRANTY OF ANY KIND, either express or implied. See the License for the specific language governing rights and limitations under the License.
The Original Code is ATS SIM BOX.
The Original Developer is the Initial Developer.
The Initial Developer of the Original Code is Balaram Reddy. All portions of the code written by Balaram Reddy are Copyright (c) 2026 Balaram Reddy. All Rights Reserved.
Contributor(s): None designated in this initial notice.
No alternative licence is designated for this CPAL version. Historical MIT releases retain the permissions described in COPYRIGHT.md.
*/

import './browser-room-registry.js';
const nativeFetch = window.fetch.bind(window);
const pending = new Map();
const sessionKey = 'qgh-procedural-browser-session-v1';
const lastRoomKey = 'qgh-procedural-last-instructor-room';
let worker, connectionGeneration = 0;
const parsed = key => { try { return JSON.parse(sessionStorage.getItem(key) || 'null'); } catch { return null; } };
// Earlier versions associated a local instructor worker with a remote room.
function localSession() {
  const saved = parsed(sessionKey);
  const lastRoom = sessionStorage.getItem(lastRoomKey);
  const legacyKey = id => 'atc-cloud-room:' + id;
  const stale = saved?.cloud || (saved?.connection && saved.connection !== 'local')
    || (saved?.roomId && sessionStorage.getItem(legacyKey(saved.roomId)));
  if (lastRoom && (sessionStorage.getItem(legacyKey(lastRoom)) || (stale && saved.roomId === lastRoom))) {
    sessionStorage.removeItem(legacyKey(lastRoom));
    sessionStorage.removeItem(lastRoomKey);
  }
  if (stale && saved.roomId) sessionStorage.removeItem(legacyKey(saved.roomId));
  if (stale || (new URLSearchParams(location.search).get('position') === 'student' && saved?.role === 'instructor')) {
    sessionStorage.removeItem(sessionKey);
    return null;
  }
  return saved;
}
const response = result => new Response(result.body instanceof Blob ? result.body : JSON.stringify(result.body), {status: result.status, headers: {'Content-Type': result.body instanceof Blob ? result.body.type : 'application/json'}});
function rpc(message, signal, port = worker?.port) {
  return new Promise((resolve, reject) => {
    const id = crypto.randomUUID(); let timer;
    const cleanup = () => { clearTimeout(timer); pending.delete(id); signal?.removeEventListener('abort', abort); };
    const abort = () => { cleanup(); reject(signal?.reason || new Error('Request timed out')); };
    if (signal?.aborted) return abort();
    timer = setTimeout(abort, 30000);
    signal?.addEventListener('abort', abort, {once: true});
    pending.set(id, Object.assign(result => { cleanup(); resolve(result); }, {cancel() { cleanup(); reject(new Error('Session closed. Reopen your desk.')); }}));
    port.postMessage({...message, id});
  });
}
function detach() { worker?.port.postMessage({kind: 'detach'}); }
function logout() {
  ++connectionGeneration;
  detach(); worker?.port.close(); worker = undefined;
  for (const request of [...pending.values()]) request.cancel?.();
  sessionStorage.removeItem(sessionKey); sessionStorage.removeItem(lastRoomKey);
  const restore = document.getElementById('resume-local-exercise'); if (restore) restore.hidden = true;
}
globalThis.ProceduralBrowserSession = Object.freeze({logout});
function createConnection(roomId) {
  if (!window.SharedWorker || !window.WebAssembly || !window.indexedDB) throw new Error('Use a current browser with SharedWorker, WebAssembly and browser storage on this PC.');
  if (roomId !== 'legacy' && !/^[a-f0-9-]{36}$/.test(roomId)) throw new Error('Invalid room identifier. Open a new instructor setup.');
  const url = new URL('browser-worker.js', import.meta.url);
  if (roomId !== 'legacy') url.searchParams.set('room', roomId);
  const connection = new SharedWorker(url, {name: roomId === 'legacy' ? 'qgh-procedural-v1' : `qgh-procedural-${roomId}`});
  connection.port.onmessage = event => pending.get(event.data.id)?.(event.data);
  connection.port.start();
  return connection;
}
function activate(connection) {
  detach(); worker?.port.close();
  worker = connection;
}

try {
  const saved = localSession();
  const restore = document.getElementById('resume-local-exercise');
  if (saved?.token) {
    try {
      activate(createConnection(saved.roomId || 'legacy'));
    } catch (error) {
      sessionStorage.removeItem(sessionKey);
      document.getElementById('message').textContent = 'Reconnect from the entry form. ' + error.message;
    }
  }
  restore.hidden = !sessionStorage.getItem(lastRoomKey) && !(worker && saved?.role === 'instructor');
  window.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url, location.href);
    if (url.origin !== location.origin || !url.pathname.startsWith('/api/procedural/')) return nativeFetch(input, init);
    const path = url.pathname.slice('/api/procedural/'.length);
    const headers = Object.fromEntries(new Headers(init.headers).entries());
    const message = {path, method: init.method || 'GET', headers, body: init.body};
    if (path.startsWith('cloud-') || path === 'meeting') return response({status:404,body:{error:'Unavailable on this PC.'}});
    if (path !== 'session' || message.method !== 'POST') {
      if (!worker) return response({status:401,body:{error:'Open a session first.'}});
      return response(await rpc(message, init.signal));
    }
    const stamp = ++connectionGeneration;
    const login = JSON.parse(init.body);
    if (login.connection && login.connection !== 'local') return response({status:400,body:{error:'Open both positions on the same PC and browser profile.'}});
    let candidate;
    try {
      const instructor = login.role === 'instructor';
      const roomId = instructor
        ? login.resumeRoom ? sessionStorage.getItem(lastRoomKey) || (worker && saved?.roomId) : crypto.randomUUID()
        : await ProceduralRooms.find(String(login.pin || ''));
      if (stamp !== connectionGeneration) throw new Error('Session closed. Reopen your desk.');
      if (!roomId) return response({status:403,body:{error:instructor ? 'No saved exercise in this tab. Open a new instructor setup.' : 'Incorrect or expired PIN. Keep the instructor window open on the same PC and browser profile.'}});
      candidate = createConnection(roomId);
      const result = await rpc(message, init.signal, candidate.port);
      if (stamp !== connectionGeneration) throw new Error('Session closed. Reopen your desk.');
      if (result.status !== 200) return response(result);
      if (instructor) {
        sessionStorage.setItem(lastRoomKey, roomId);
        restore.hidden = false;
      }
      activate(candidate);
      return response(result);
    } catch (error) {
      return response({status:error.status || 503,body:{error:error.message}});
    } finally {
      if (candidate && candidate !== worker) {
        candidate.port.postMessage({kind:'detach'}); candidate.port.close();
      }
    }
  };
  window.addEventListener('pagehide', detach);
  document.addEventListener('click', event => { if (event.target.closest('#signout, #waiting-leave')) detach(); }, true);
  setInterval(() => worker?.port.postMessage({kind: 'heartbeat'}), 1000);
  await import('./procedural.js');
} catch (error) {
  const message = document.getElementById('message');
  message.textContent = error.message;
  message.setAttribute('role', 'alert');
}
