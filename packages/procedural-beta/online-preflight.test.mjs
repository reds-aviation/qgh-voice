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
import { parseHTML } from 'linkedom';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import Meeting from './static/meeting-room.js';
import { domHarness } from './testing/dom-harness.mjs';

const firstUrl = 'https://meet.google.com/abc-defg-hij';
const secondUrl = 'https://meet.google.com/xyz-abcd-efg';
const flush = () => new Promise(resolve => setImmediate(resolve));
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return {promise, resolve, reject};
};

function panelHarness(onSave = () => {}) {
  const {document, window} = parseHTML('<main id="session"></main><header id="head"></header>');
  const changes = [];
  const panel = Meeting.createPanel({container: document.getElementById('session'), onSave,
    onReadinessChange: change => changes.push(change)});
  panel.addShortcut(document.getElementById('head'));
  const input = panel.element.querySelector('input[type="url"]');
  const audio = panel.element.querySelector('.ats-meeting-audio-check');
  const save = panel.element.querySelector('.ats-meeting-actions button');
  const checkAudio = () => { audio.checked = true; audio.dispatchEvent(new window.Event('change')); };
  const update = (options = {}) => panel.update({roomKey: 'room-a', online: true, role: 'instructor', meetingUrl: firstUrl, ...options});
  const edit = url => { input.value = url; input.dispatchEvent(new window.Event('input')); };
  return {document, window, panel, input, audio, save, changes, update, edit, checkAudio};
}

test('preflight preserves connection/admission/Ready gates while Meet and its audio confirmation remain optional', () => {
  assert.equal(Meeting.startupReadiness({online: false, admitted: true, ready: true}).allowed, true);
  assert.equal(Meeting.startupReadiness({online: false, admitted: true, ready: false}).allowed, false);
  assert.equal(Meeting.startupReadiness({online: false, admitted: false, ready: true}).allowed, false);
  const online = {online: true, admitted: true, ready: true, connected: true, meetingUrl: firstUrl, voiceReady: true};
  assert.equal(Meeting.startupReadiness(online).allowed, true);
  for (const invalid of [{connected: false}, {admitted: false}, {ready: false}, {disconnected: true}]) {
    const result = Meeting.startupReadiness({...online, ...invalid});
    assert.equal(result.allowed, false, JSON.stringify(invalid)); assert.ok(result.reason.length > 0);
  }
  for (const optional of [{meetingUrl: '', voiceReady: false}, {meetingUrl: firstUrl, voiceReady: false}, {meetingUrl: 'javascript:alert(1)', voiceReady: false}]) {
    const result = Meeting.startupReadiness({...online, ...optional});
    assert.equal(result.allowed, true, JSON.stringify(optional)); assert.equal(result.reason, '');
    assert.equal(result.shared, optional.meetingUrl === firstUrl, 'Optional unsafe links are never treated as shared Meet rooms');
  }
});

test('online checklist separates admission/Ready/Start from optional Meet setup', () => {
  const {document} = parseHTML('<main></main>');
  const checklist = Meeting.createStartupChecklist({container: document.querySelector('main')});
  const pending = checklist.update({online: true, admitted: true, ready: false, meetingUrl: firstUrl});
  assert.equal(pending.allowed, false);
  const steps = [...checklist.element.querySelectorAll('li')].map(item => item.textContent);
  assert.equal(steps.length, 3);
  assert.match(steps[0], /PIN.*Admit/); assert.match(steps[1], /Ready.*display/);
  assert.match(steps[2], /Start begins aircraft movement/);
  assert.doesNotMatch(steps.join(' '), /Meet|audio/);
  assert.match(checklist.element.querySelector('p').textContent, /Google Meet is optional.*same room.*another voice connection/);
  assert.equal(checklist.update({online: true, admitted: true, ready: true, meetingUrl: '', voiceReady: false}).allowed, true);
});

test('local solo guidance never marks admission or Ready complete and cannot relax online or QGH startup', () => {
  const {document} = parseHTML('<main></main>');
  const checklist = Meeting.createStartupChecklist({container: document.querySelector('main')});
  const solo = checklist.update({online: false, localSolo: true, admitted: true, ready: true});
  assert.equal(solo.allowed, true);
  assert.match(checklist.element.textContent, /without a controller.*Run/);
  assert.match(checklist.element.textContent, /To work with a controller.*Admit.*Ready/);
  assert.doesNotMatch(checklist.element.textContent, /Done/);
  assert.equal(checklist.update({online: false, admitted: false, ready: false}).allowed, false);
  assert.doesNotMatch(checklist.element.textContent, /without a controller/);
  assert.equal(checklist.update({online: true, localSolo: true, meetingUrl:firstUrl, voiceReady:true, admitted:false, ready:false}).allowed, false);
  assert.doesNotMatch(checklist.element.textContent, /without a controller/);
});

test('audio acknowledgement belongs to the current canonical room/link and resets after reconnect or offline transition', () => {
  const h = panelHarness(); h.update({meetingUrl: ''});
  assert.equal(h.audio.disabled, true); h.checkAudio(); assert.equal(h.panel.isVoiceReady(), false);
  h.update(); h.checkAudio(); assert.equal(h.panel.isVoiceReady(), true);
  h.update({meetingUrl: firstUrl + '?authuser=1'}); assert.equal(h.panel.isVoiceReady(), true, 'Equivalent canonical link keeps acknowledgement');
  h.update({meetingUrl: secondUrl}); assert.equal(h.panel.isVoiceReady(), false);
  h.checkAudio(); h.panel.resetVoice(); assert.equal(h.panel.isVoiceReady(), false);
  h.checkAudio(); h.update({roomKey: 'room-b', meetingUrl: secondUrl}); assert.equal(h.panel.isVoiceReady(), false);
  assert.equal(h.input.value, secondUrl, 'New room repopulates the saved URL even when it matches the previous room');
  h.checkAudio(); h.update({roomKey: 'room-b', online: false, meetingUrl: secondUrl});
  assert.equal(h.panel.isVoiceReady(), false); assert.equal(h.panel.element.hidden, true);
  h.update({roomKey: 'room-c', meetingUrl: 'javascript:alert(1)'});
  assert.equal(h.audio.disabled, true);
  for (const link of h.document.querySelectorAll('.ats-meeting-join')) assert.equal(link.getAttribute('href'), null);
});

test('changing rooms discards only the old meeting draft and an obsolete Save cannot restore its Join link', async () => {
  const pending = deferred(), h = panelHarness(() => pending.promise);
  h.update(); h.edit(secondUrl); h.save.click();
  h.update({roomKey: 'room-b', meetingUrl: ''});
  assert.equal(h.input.value, ''); assert.equal(h.panel.isVoiceReady(), false);
  pending.resolve(); await flush();
  assert.equal(h.input.value, '');
  for (const link of h.document.querySelectorAll('.ats-meeting-join')) {
    assert.equal(link.hidden, true); assert.equal(link.getAttribute('href'), null);
  }
  assert.match(h.panel.element.querySelector('.ats-meeting-status').textContent, /No meeting link/);
});

test('obsolete Save failures cannot overwrite current status or unlock a newer pending Save', async () => {
  const first = deferred(), second = deferred(), calls = [];
  const h = panelHarness(url => { calls.push(url); return calls.length === 1 ? first.promise : second.promise; });
  h.update({meetingUrl: ''}); h.edit(firstUrl); h.save.click();
  h.update({roomKey: 'room-b', meetingUrl: ''}); h.edit(secondUrl); h.save.click();
  assert.equal(calls.length, 2); assert.equal(h.save.disabled, true);
  first.reject(new Error('Obsolete room failure')); await flush();
  assert.equal(h.panel.element.querySelector('.ats-meeting-status').textContent.includes('Obsolete'), false);
  assert.equal(h.save.disabled, true);
  h.save.click(); assert.equal(calls.length, 2, 'A newer pending write keeps its duplicate-submit lock');
  second.resolve(); await flush();
  assert.equal(h.save.disabled, false); assert.equal(h.input.value, secondUrl);
  assert.equal(h.document.querySelector('.ats-meeting-join').getAttribute('href'), secondUrl);
});

const source = name => readFileSync(new URL('./static/' + name, import.meta.url), 'utf8');
const gestures = await import('data:text/javascript;base64,' + Buffer.from(source('scope-interaction.js')).toString('base64'));
function proceduralHarness(paired = false, role = 'instructor', invitationPin = '') {
  const h = domHarness(source('procedural.html'));
  if (invitationPin) {
    h.context.location.search = '?position=student&connection=online';
    h.context.location.hash = '#pin=' + invitationPin;
    h.window.history={replaceState(){h.context.location.hash='';}};
  }
  Object.assign(h.context, {
    ATCSuiteMeeting: Meeting,
    ATCSuiteWorkspace: {bindShell(){},enter(){},createFocusMode:()=>({setExpanded(){},setPhase(){}})},
    createAircraftGestures: gestures.createAircraftGestures, nearestAircraft: gestures.nearestAircraft, bindMiddleMouseStop: gestures.bindMiddleMouseStop,
    createRadarSweep:()=>({update(){}}),recordTrail(){},trailDots:()=>[],trailSpacing:()=>1,
    createTrafficReview:()=>({record(){},open(){},close(){},clear(){}}),createTrafficSetup:()=>({open(){},close(){},resetFromScenario(){}}),
    createStudentPlotting:()=>({mount(){},setEnabled(){},draw(){},onPointerDown(){},onPointerMove(){},onPointerUp(){},onPointerCancel(){}}),
    createMapWorkshop:()=>({}),alignmentBriefing:()=>'',createChartWorkshop:()=>({}),drawAreas(){},routeWindowOpen:()=>true,
    createExerciseSetupArchive:()=>({capture:async()=>{},downloadBundle:async()=>({})}),
    visibleSegment:()=>true,reserveLabel:()=>null,fitNavigation(){},approachReference:()=>[],resolveRouteFixIds:()=>[],
    pairedFixture:paired, roleFixture:role,
  });
  vm.runInContext(source('procedural.js').replace(/^import .*;\r?\n/gm, '') + `
    globalThis.commands=[];globalThis.requests=[];
    command=async(type,payload)=>{commands.push({type,payload});if(type==='clock'&&payload.action==='resume')view.running=true;if(type==='clock'&&payload.action==='pause')view.running=false;};
    request=async(path,payload)=>{requests.push({path,payload});return {};};refresh=async()=>{};
    session={role:roleFixture};stage='desk';exerciseConnectionAvailable=true;
    room=roleFixture==='instructor'?{pin:'012345',students:pairedFixture?[{id:'controller',status:'ready'}]:[]}:{status:'admitted'};
    view={exerciseId:'preflight-test',available:true,running:false,terminated:false,elapsed:0,environment:{rangeNm:60},roster:[],aircraft:[],routes:[],fixes:[],areas:[]};
    globalThis.fixture={startExercise,advanceMinute,renderClockControls,renderRoom,
      lifecycleProbe({approve=true,fail=false}={}){
        render=()=>renderClockControls();confirm=()=>approve;
        command=async(type,payload)=>{commands.push({type,payload});if(fail)throw new Error('Replacement refused');if(type==='import')view={...view,...payload.scenario};if(type==='preset')view={...view,exerciseId:'sample-traffic',elapsed:0};if(type==='clock'&&payload.action==='resume')view.running=true;};
        request=async(path)=>({version:1,scenario:JSON.parse(JSON.stringify(view))});
      },
      state:()=>({startingTrafficRequired:session.startingTrafficRequired,exerciseId:view.exerciseId,elapsed:view.elapsed}),
      setStartingTrafficRequired(value){session.startingTrafficRequired=value;renderClockControls();},
      setRunning(value){view.running=value;renderClockControls();},
      setStudentStatus(value){room.students[0].status=value;renderStartupChecklist();renderClockControls();}
    };renderStartupChecklist();renderClockControls();
  `, h.context);
  const get = id => h.document.getElementById(id);
  return {...h, ...h.context.fixture, get};
}

test('fresh Procedural traffic drafts block Run and step, while applied starting traffic enables the existing offline startup', async () => {
  const h = proceduralHarness(); h.setStartingTrafficRequired(true);
  assert.equal(h.get('resume').disabled, true); assert.equal(h.get('step').disabled, true);
  assert.match(h.get('start-setup-status').textContent, /Create your starting traffic/);
  await assert.rejects(h.startExercise(), /starting traffic/);
  await assert.rejects(h.advanceMinute(), /starting traffic/);
  assert.equal(h.context.commands.length, 0, 'a draft roster cannot accidentally run the default traffic');
  assert.equal(h.document.getElementById('setup').hidden, false, 'blocked startup returns to the traffic form');
  h.setStartingTrafficRequired(false); await h.startExercise();
  assert.deepEqual(JSON.parse(JSON.stringify(h.context.commands)), [{type:'clock',payload:{action:'resume'}}]);
});

test('restoring progress into a fresh instructor room clears the starting-traffic gate and enables continuing the saved exercise', async () => {
  const h=proceduralHarness();h.setStartingTrafficRequired(true);h.lifecycleProbe();
  const input=h.get('import');input.files=[{size:100,text:async()=>JSON.stringify({version:1,scenario:{exerciseId:'saved-progress',elapsed:75}})}];
  input.dispatchEvent(new h.Event('change'));await flush();await flush();
  assert.equal(h.state().startingTrafficRequired,false);
  assert.equal(h.state().elapsed,75);
  assert.equal(h.get('resume').disabled,false);
  assert.equal(JSON.parse(h.context.sessionStorage.getItem('qgh-procedural-browser-session-v1')).startingTrafficRequired,false);
  await h.startExercise();assert.equal(h.context.commands.at(-1).payload.action,'resume');
});

test('loading optional sample traffic completes fresh-room traffic setup, while cancelled or failed replacements leave its gate intact', async () => {
  for (const action of ['preset','import']) for (const result of ['success','cancel','fail']) {
    const h=proceduralHarness();h.setStartingTrafficRequired(true);h.lifecycleProbe({approve:result!=='cancel',fail:result==='fail'});
    if(action==='preset')h.get('preset-form').dispatchEvent(new h.Event('submit',{cancelable:true}));
    else {const input=h.get('import');input.files=[{size:100,text:async()=>JSON.stringify({version:1,scenario:{exerciseId:'restored-start',elapsed:0}})}];input.dispatchEvent(new h.Event('change'));}
    await flush();await flush();
    assert.equal(h.state().startingTrafficRequired,result!=='success',`${action} ${result}`);
    assert.equal(h.get('resume').disabled,result!=='success',`${action} ${result} Run availability`);
    if(result==='success')assert.equal(JSON.parse(h.context.sessionStorage.getItem('qgh-procedural-browser-session-v1')).startingTrafficRequired,false);
    else assert.equal(h.context.sessionStorage.getItem('qgh-procedural-browser-session-v1'),null,'unsuccessful replacement must not persist completed traffic');
  }
});

test('controller shortcut opens one independent window and prefills only a valid local PIN', () => {
  const host = proceduralHarness(), opens = [];
  host.window.open = (...args) => { opens.push(args); return null; };
  host.renderRoom();
  const link = host.get('open-student');
  assert.match(link.textContent,/Open controller window/);
  for (let click=0;click<2;click++) {
    const event = new host.Event('click',{cancelable:true});
    link.dispatchEvent(event);
    assert.ok(event.defaultPrevented);
  }
  assert.equal(opens.length,1);
  assert.equal(opens[0][0],'procedural.html?position=student#pin=012345');
  assert.match(opens[0][2],/noopener/);
  for (const pin of ['012345','123','1234567','badpin']) {
    const guest = proceduralHarness(false,'student',pin);
    assert.equal(guest.get('student-pin').value,pin==='012345'?pin:'');
    assert.equal(guest.get('student-name').value,'');
    assert.equal(guest.get('student-name').required || guest.get('student-name').hasAttribute('required'),true);
    assert.equal(guest.get('connection-help').parentElement.id,'controller-entry');
    assert.equal(guest.get('session-mode'),null);
    assert.equal(guest.context.requests.length,0);
    if(pin==='012345')assert.equal(guest.context.location.hash,'');
  }
});

test('Procedural supports solo Run and local pairing with separate admission and Ready', async () => {
  const solo = proceduralHarness(); assert.equal(solo.get('resume').disabled, false);
  assert.match(solo.document.querySelector('.ats-startup-checklist').textContent, /without a controller.*Run/);
  assert.doesNotMatch(solo.document.querySelector('.ats-startup-checklist').textContent, /Done/);
  await solo.startExercise(); assert.equal(solo.context.commands[0].payload.action, 'resume');
  const h = proceduralHarness(true); h.setStudentStatus('admitted');
  assert.equal(h.get('resume').disabled, true);
  await assert.rejects(h.startExercise(),/Ready/);
  assert.equal(h.context.commands.length,0);
  h.setStudentStatus('ready');assert.equal(h.get('resume').disabled, false);
  await h.startExercise(); assert.equal(h.context.commands[0].payload.action, 'resume');
  h.setRunning(true); assert.equal(h.get('pause').disabled, false); await h.get('pause').onclick();
  assert.equal(h.context.commands.at(-1).payload.action, 'pause');
  h.setRunning(false); await h.advanceMinute();
  assert.equal(h.context.commands.at(-1).payload.action, 'step'); assert.equal(h.context.commands.at(-1).payload.seconds, 60);
});

test('Procedural student Ready stays available and hides instructor startup tools', async () => {
  const h = proceduralHarness(true, 'student');
  assert.equal(h.document.querySelector('.ats-startup-checklist').hidden, true);
  assert.equal(h.get('start-setup-status').hidden, true); assert.equal(h.get('open-start-setup').hidden, true);
  assert.equal(h.document.querySelector('.ats-meeting-panel'), null);
  await h.get('student-ready').onclick();
  assert.equal(h.context.requests.length, 1); assert.equal(h.context.requests[0].path, '/api/procedural/room');
  assert.equal(h.context.requests[0].payload.action, 'ready'); assert.equal(h.context.commands.length, 0);
});
