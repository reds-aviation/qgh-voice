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
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import Core from '../suite-core.js';
import Sensors from '../suite-sensors.js';
import Display from '../suite-display.js';
import Session from '../suite-session.js';
import CommandReference from '../suite-command-reference.js';
import Meeting from '../../procedural-beta/static/meeting-room.js';
import {domHarness} from '../../procedural-beta/testing/dom-harness.mjs';

function instructorHarness(exerciseFamily = 'qgh') {
  const h = domHarness(readFileSync(new URL('../instructor.html', import.meta.url), 'utf8'), '/instructor.html', 1280);
  Object.assign(h.context, {structuredClone, confirm:()=>true, ATCSuiteCore: Core, ATCSuiteSensors: Sensors,
    ATCSuiteDisplay: Display, ATCSuiteSession: Session, ATCSuiteCommandReference: CommandReference, ATCSuiteMeeting: Meeting});
  let source = readFileSync(new URL('../suite-instructor.js', import.meta.url), 'utf8');
  source = source.slice(0, source.indexOf("  family.addEventListener('change'"))
    + '\n globalThis.fixture={state,updateAll,startExercise,pauseExercise,advanceBy,advanceWallElapsed,performInstructorAction,onSessionEvent,createSession,restoreAttempt,checkpoint,setScenarioInput(input){scenarioInput=()=>input;}};})();';
  vm.runInContext(source, h.context);
  const f = h.context.fixture, state = f.state;
  state.simulation = Core.setLifecycle(Core.createState({exerciseFamily, runwayOrientationDeg: 230, finalTrackDeg: 230,
    aircraft: [{aircraftId: 'AC1', callsign: '101', initialQteDeg: 30, initialRangeNm: 20,
      initialHeadingDeg: 210, altitudeFt: 10000, speedKt: 240, rateDegPerSecond: 3}]}), 'ready');
  state.sensor = exerciseFamily === 'qgh' ? Sensors.createDfSensor() : Sensors.createSurveillanceSensor({rpm:15}); state.review = Sensors.createReviewTimeline(); state.trainingTimeRate = 1;
  const hub = Session.createFakeTransportHub(), transportFactory = name => hub.createTransport(name);
  const host = Session.createInstructorSession({pin: '123456', storage: h.context.localStorage, transportFactory,
    publicMetadata: {mode: 'qgh'}, onEvent: f.onSessionEvent});
  // The VM is a separate JavaScript realm. Clone shared envelopes at the
  // controlled transport boundary before the real session's shape checks.
  state.session = {...host,
    publishObservation: (value, time) => host.publishObservation(JSON.parse(JSON.stringify(value)), time),
    updatePublicMetadata: (value, time, options) => host.updatePublicMetadata(JSON.parse(JSON.stringify(value)), time, options)};
  const student = Session.createStudentSession({pin: '123456', storage: h.context.localStorage, transportFactory});
  const get = id => h.document.getElementById(id);
  const ready = () => {student.requestJoin(); state.session.admit(student.clientId); student.ready(); f.updateAll();};
  const close = () => {student.close(); state.session.close();};
  f.updateAll();
  return {...h, ...f, get, student, ready, close};
}

test('the local session checklist and saved attempts have no remote controls or meeting state', () => {
  const h = instructorHarness();
  assert.equal(h.get('exerciseConnection'), null);
  assert.equal(h.document.querySelector('.ats-meeting-panel'), null);
  assert.equal(h.document.querySelector('.ats-meeting-audio-check'), null);
  h.checkpoint();
  const saved = JSON.parse(h.context.sessionStorage.getItem('atc-suite.instructor-attempt.v1'));
  assert.ok(saved.protocol);
  assert.equal(saved.cloud, undefined);
  assert.equal(saved.meetingUrl, undefined);
  h.close();
});

test('offline instructor Start and Resume still follow admission/Ready without a Meet prerequisite', () => {
  const h = instructorHarness();
  assert.equal(h.get('startExercise').disabled, true); assert.equal(h.startExercise(), false);
  h.ready();
  assert.equal(h.get('startExercise').disabled, false);
  assert.match(h.get('startSetupStatus').textContent, /Controller Ready/);
  assert.equal(h.startExercise(), true); assert.equal(h.state.running, true);
  assert.equal(h.pauseExercise(), true); assert.equal(h.state.simulation.lifecycle, 'paused');
  assert.match(h.get('startSetupStatus').textContent, /Select Resume to continue/);
  assert.doesNotMatch(h.get('startSetupStatus').textContent, /Select Start/);
  assert.equal(h.pauseExercise(), true); assert.equal(h.state.simulation.lifecycle, 'running');
  h.close();
});

for (const exerciseFamily of ['qgh', 'surveillance', 'sra']) test(`local ${exerciseFamily} Start and Resume do not require a Meet link or audio acknowledgement`, () => {
  const h = instructorHarness(exerciseFamily);
  assert.equal(h.startExercise(), false); assert.equal(h.get('startExercise').disabled, true, 'Admission/Ready are still required');
  h.ready(); assert.equal(h.get('startExercise').disabled, false);
  assert.match(h.get('startSetupStatus').textContent, /Controller Ready.*Select Start/);
  assert.equal(h.startExercise(), true);
  assert.equal(h.pauseExercise(), true);
  assert.match(h.get('startSetupStatus').textContent, /Select Resume to continue/);
  assert.equal(h.get('pauseExercise').disabled, false);
  const before = h.state.simulation.simulationSeconds;
  const manual = h.performInstructorAction({action: 'advance'});
  assert.equal(manual.accepted, true); assert.equal(h.state.simulation.simulationSeconds, before + 60);
  assert.equal(h.pauseExercise(), true);
  h.close();
});

test('a local instructor advances traffic and can pause and resume', () => {
  const h = instructorHarness(); h.ready(); assert.equal(h.startExercise(), true);
  const before = h.state.simulation.simulationSeconds;
  h.advanceWallElapsed(.25);
  assert.equal(h.state.simulation.simulationSeconds, before + .25);
  assert.equal(h.state.simulation.lifecycle, 'running'); assert.equal(h.state.running, true);
  assert.equal(h.pauseExercise(), true); assert.equal(h.pauseExercise(), true);
  h.close();
});

test('admission alone keeps Start disabled and a local controller can rejoin before Resume', () => {
  const h = instructorHarness();
  h.student.requestJoin(); h.state.session.admit(h.student.clientId); h.updateAll();
  assert.equal(h.get('startExercise').disabled, true); assert.equal(h.startExercise(), false);
  h.student.ready(); h.updateAll();
  assert.equal(h.startExercise(), true);
  h.pauseExercise(); h.student.rejoin(); h.updateAll();
  assert.equal(h.pauseExercise(), true);
  h.close();
});
