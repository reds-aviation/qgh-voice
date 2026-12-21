/*
The contents of this file are subject to the Common Public Attribution License Version 1.0 (the "License"); you may not use this file except in compliance with the License. You may obtain a copy of the License at https://opensource.org/license/cpal_1-0. The License is based on the Mozilla Public License Version 1.1 but Sections 14 and 15 have been added to cover use of software over a computer network and provide for limited attribution for the Original Developer. In addition, Exhibit A has been modified to be consistent with Exhibit B.
Software distributed under the License is distributed on an "AS IS" basis, WITHOUT WARRANTY OF ANY KIND, either express or implied. See the License for the specific language governing rights and limitations under the License.
The Original Code is ATS SIM BOX.
The Original Developer is the Initial Developer.
The Initial Developer of the Original Code is Balaram Reddy. All portions of the code written by Balaram Reddy are Copyright (c) 2026 Balaram Reddy. All Rights Reserved.
Contributor(s): None designated in this initial notice.
No alternative licence is designated for this CPAL version. Historical MIT releases retain the permissions described in COPYRIGHT.md.
*/

(function initialiseSimulator() {
  'use strict';

  const Core = window.QGHCore;
  if (!Core) throw new Error('QGH flight core failed to load.');

  const { advanceArc, closestApproachToOverhead, normalize, radians, turnRadiusNm } = Core;
  const PHYSICS_STEP_SECONDS = .25;
  const OVERHEAD_ZONE_NM = .25;
  const DF_WINDOW_MS = 4000;
  const REPLAY_FRAME_MS = PHYSICS_STEP_SECONDS * 1000;
  const ADVANCE_FLIGHT_SECONDS = 60;
  const profiles = {
    fighter: { speed: 240, rate: 3 }, transport: { speed: 200, rate: 2 }, helicopter: { speed: 120, rate: 2.5 },
    tejas: { speed: 250, rate: 3 }, rafale: { speed: 250, rate: 3 }, su30: { speed: 250, rate: 3 }, mirage: { speed: 240, rate: 3 }, jaguar: { speed: 230, rate: 2.8 },
    c17: { speed: 220, rate: 1.8 }, c130: { speed: 180, rate: 2 }, an32: { speed: 160, rate: 2 }, mi17: { speed: 110, rate: 2.5 },
    chinook: { speed: 120, rate: 2.2 }, apache: { speed: 120, rate: 3 }, alh: { speed: 110, rate: 2.5 }
  };

  const state = {
    procedure: 'normal',
    bearingMode: 'qdm',
    cfg: null,
    plane: null,
    phase: 'recovery',
    targetHeading: null,
    forcedTurnSide: null,
    initialTurnSide: null,
    manualTurnSide: null,
    orbit: null,
    manualTurnRecord: null,
    pendingLeg: null,
    flightTimer: null,
    flightClock: null,
    flightSuspended: false,
    suspendedClockRunning: false,
    dfExpiry: null,
    dfLive: false,
    clockTimer: null,
    stopwatchClock: null,
    clockRunning: false,
    clockSeconds: 0,
    terminationPending: null,
    path: [],
    commands: [],
    procedureTurns: { overhead: null, base: null },
    reviewMaxRange: null,
    initialSignatures: new Set(),
    replaySpeed: 1,
    replayIndex: 0,
    replayTimer: null,
    replayLastWall: null,
    replayRemainderSeconds: 0,
    replayGeneration: 0,
    replayPaused: false,
    reviewZoomEnabled: false,
    toastTimer: null,
    speedChangeTimer: null
  };

  const recoveryKey = 'ats-single-qgh-flight-v1';
  const recoveryFields = ['cfg', 'plane', 'procedure', 'bearingMode', 'phase', 'targetHeading', 'forcedTurnSide',
    'initialTurnSide', 'manualTurnSide', 'orbit', 'manualTurnRecord', 'pendingLeg', 'commands', 'procedureTurns'];
  let recoverableFlight = false;
  const $ = id => document.getElementById(id);
  const monotonicNow = () => window.performance?.now?.() ?? Date.now();
  const padHeading = value => String(normalize(Math.round(Number(value)))).padStart(3, '0');
  const signedHeadingDelta = (from, to) => normalize(to - from + 180) - 180;
  const headingError = (a, b) => Math.abs(signedHeadingDelta(b, a));
  const rangeNm = () => Math.hypot(state.plane.x, state.plane.y);
  const qte = () => normalize(Math.atan2(state.plane.x, -state.plane.y) * 180 / Math.PI);
  const qdm = () => normalize(qte() + 180);
  const bearingLabel = () => state.bearingMode === 'qdm' ? 'QDM · HOMING' : 'QTE · TRUE BEARING';
  const receiver = window.QGHRadioSession.createReceiver({ observe: () => radioSnapshot(), onChange: renderDF, setTimer: setTimeout, clearTimer: clearTimeout });

  function radioSnapshot() {
    if (!state.plane || !state.cfg) return null;
    const overhead = rangeNm() <= OVERHEAD_ZONE_NM;
    return { source: 'single', callsign: state.cfg.callsign, procedure: state.procedure,
      heading: state.plane.heading, simulationSeconds: Math.max(0, state.path.length - 1) * PHYSICS_STEP_SECONDS,
      range: rangeNm(), phase: state.phase, inbound: state.cfg.inbound, orbitSide: state.orbit?.side, turnSide: $('continueHeading')?.dataset.turnSide,
      overhead, qdm: overhead ? null : qdm(), qte: overhead ? null : qte() };
  }

  function beginRadioTransmit() {
    clearTimeout(state.dfExpiry);
    state.dfExpiry = null;
    state.dfLive = true;
    const token = receiver.transmit('single');
    renderDF();
    return token;
  }

  function releaseRadioTransmit(token) {
    window.QGHProcedureWorkspace?.endTransmission('single', token, radioSnapshot());
    receiver.release(token);
    renderDF();
    window.QGHRadioWorkspace?.channelAvailable();
  }

  function turnDescriptor(side, from, to) {
    const degrees = side === 'right' ? normalize(to - from) : normalize(from - to);
    return { side, degrees, way: degrees <= 180 ? 'SHORTER WAY' : 'LONGER WAY' };
  }

  function formatTurn(turn) {
    return turn ? `${turn.side.toUpperCase()} · ${Math.round(turn.degrees)}° · ${turn.way}` : '—';
  }

  function formatTime(seconds) {
    const numeric = Number(seconds);
    const total = Number.isFinite(numeric) ? Math.max(0, Math.floor(numeric)) : 0;
    const hours = String(Math.floor(total / 3600)).padStart(2, '0');
    const minutes = String(Math.floor(total % 3600 / 60)).padStart(2, '0');
    const remaining = String(total % 60).padStart(2, '0');
    return `${hours}:${minutes}:${remaining}`;
  }

  function randomInteger() {
    if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
      const values = new Uint32Array(1);
      window.crypto.getRandomValues(values);
      return values[0] % 360;
    }
    return Math.floor(Math.random() * 360);
  }

  function revealSetupInput(input) {
    const options = input.closest?.('details');
    if (options) options.open = true;
    input.focus?.();
  }

  function inputDegrees(id) {
    const input = $(id);
    const raw = String(input.value ?? '').trim();
    const value = Number(raw);
    if (!raw || !Number.isFinite(value) || value < 0 || value > 359) {
      revealSetupInput(input);
      throw new Error(`${id} must be from 000 to 359.`);
    }
    return normalize(value);
  }

  function inputNumber(id, minimum, maximum, label) {
    const input = $(id);
    const value = Number(input.value);
    if (!Number.isFinite(value) || value < minimum || value > maximum) {
      revealSetupInput(input);
      throw new Error(`${label} must be from ${minimum} to ${maximum}.`);
    }
    return value;
  }

  function setPressed(element, selected) {
    element.setAttribute('aria-pressed', String(selected));
  }

  function chooseProcedure(procedure) {
    state.procedure = procedure;
    setPressed($('normal'), procedure === 'normal');
    setPressed($('us'), procedure === 'us');
  }

  function chooseBearingMode(mode) {
    state.bearingMode = mode;
    setPressed($('qdm'), mode === 'qdm');
    setPressed($('qte'), mode === 'qte');
    renderDF();
  }

  function chooseReplaySpeed(speed) {
    if (state.replayTimer) advanceReplayCursor();
    state.replaySpeed = speed;
    document.querySelectorAll('[data-replay-speed]').forEach(button => {
      setPressed(button, Number(button.dataset.replaySpeed) === speed);
    });
    if (state.replayTimer) {
      clearReplay(false);
      scheduleReplay();
      updateReplayButton();
    }
  }

  function updateReplayButton() {
    const button = $('replay');
    if (!button) return;
    const replaying = Boolean(state.replayTimer);
    button.textContent = replaying ? 'PAUSE REPLAY' : (state.replayPaused ? 'RESUME REPLAY' : 'REPLAY TRACK');
    setPressed(button, replaying);
  }

  function setReviewZoom(enabled) {
    state.reviewZoomEnabled = Boolean(enabled);
    const button = $('zoomToggle');
    if (button) {
      button.textContent = state.reviewZoomEnabled ? 'ZOOM ON' : 'ZOOM OFF';
      setPressed(button, state.reviewZoomEnabled);
    }
    if (window.QGHReview && typeof window.QGHReview.setZoomEnabled === 'function') {
      window.QGHReview.setZoomEnabled(state.reviewZoomEnabled);
    }
  }

  function fitReview() {
    if (window.QGHReview && typeof window.QGHReview.fit === 'function') window.QGHReview.fit();
    showToast('TRACK VIEW FIT');
  }

  function showToast(message) {
    const toast = $('toast');
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => toast.classList.remove('show'), 1150);
  }

  function logCommand(type, detail, at = Math.max(0, state.path.length - 1) * PHYSICS_STEP_SECONDS) {
    if (state.procedure === 'us' && /established on \d+°M/.test(detail)) detail = detail.replace(/established on \d+°M/, 'track established');
    state.commands.push({ time: formatTime(Math.floor(at)), clockTime: formatTime(state.clockSeconds), type, detail });
  }

  function updateClock() {
    const time = formatTime(state.clockSeconds);
    $('clock').textContent = time;
    $('clock').setAttribute('aria-label', `Operator stopwatch, ${state.clockRunning ? 'running' : 'stopped'}: ${time}`);
    $('clockStart').textContent = state.flightSuspended ? 'RESUME FLIGHT' : 'START';
    if ($('advanceFlight')) $('advanceFlight').disabled = state.flightSuspended;
    const readout = $('homingClock');
    if (readout) {
      readout.textContent = time;
      readout.setAttribute('aria-label', `Operator stopwatch, ${state.clockRunning ? 'running' : 'stopped'}: ${time}`);
    }
  }

  function startClock() {
    if (state.flightSuspended) {
      const resumeClock = state.suspendedClockRunning;
      if ($('singleRecoveryHint')) $('singleRecoveryHint').hidden = true;
      state.flightSuspended = false;
      state.suspendedClockRunning = false;
      startFlightLoop();
      logCommand('FLIGHT RESUMED', 'Browser suspension cleared; flight continues from the retained position.');
      showToast('FLIGHT RESUMED');
      updateClock();
      if (!resumeClock) return;
    }
    if (state.clockRunning) return;
    state.clockRunning = true;
    if ($('homingClock')) $('homingClock').hidden = false;
    updateClock();
    const clock = Core.createFlightClock(.001);
    clock.reset(monotonicNow());
    state.stopwatchClock = clock;
    state.clockTimer = setInterval(() => {
      if (state.stopwatchClock !== clock || !state.clockRunning) return;
      const timing = clock.consume(monotonicNow());
      if (timing.suspended) { suspendFlight(); return; }
      state.clockSeconds += timing.steps / 1000;
      updateClock();
    }, 1000);
  }

  function stopClock() {
    if (state.clockRunning && state.stopwatchClock) {
      const timing = state.stopwatchClock.consume(monotonicNow());
      if (!timing.suspended) state.clockSeconds += timing.steps / 1000;
    }
    state.clockRunning = false;
    clearInterval(state.clockTimer);
    state.clockTimer = null;
    state.stopwatchClock = null;
    if (state.flightSuspended) state.suspendedClockRunning = false;
    updateClock();
  }

  function resetClock() {
    stopClock();
    state.clockSeconds = 0;
    if ($('homingClock')) $('homingClock').hidden = true;
    updateClock();
  }

  function stopFlightLoop() {
    clearInterval(state.flightTimer);
    state.flightTimer = null;
    state.flightClock = null;
  }

  function suspendFlight() {
    if (state.flightSuspended) return;
    const clockWasRunning = state.clockRunning;
    state.flightSuspended = true;
    stopFlightLoop(); stopClock();
    state.suspendedClockRunning = clockWasRunning;
    logCommand('BROWSER PAUSED', 'Processing gap exceeded two seconds. Flight and stopwatch paused; choose Resume flight in Stopwatch.');
    showToast('BROWSER PAUSED · USE RESUME FLIGHT IN STOPWATCH');
  }

  function startFlightLoop() {
    if (state.flightTimer || state.flightSuspended) return;
    const clock = Core.createFlightClock(PHYSICS_STEP_SECONDS);
    clock.reset(monotonicNow()); state.flightClock = clock;
    state.flightTimer = setInterval(() => {
      if (state.flightClock !== clock) return;
      const timing = clock.consume(monotonicNow());
      if (timing.suspended) { suspendFlight(); return; }
      for (let step = 0; step < timing.steps; step += 1) physicsStep(PHYSICS_STEP_SECONDS);
      if (state.dfLive) renderDF();
    }, PHYSICS_STEP_SECONDS * 1000);
  }

  function clearDF() {
    window.QGHRadioWorkspace?.resetExercise();
    receiver.reset();
    clearTimeout(state.dfExpiry);
    state.dfExpiry = null;
    state.dfLive = false;
    $('bearing').textContent = '---';
    $('bearingType').textContent = bearingLabel();
    $('dfState').textContent = 'NO SIGNAL';
    $('signal').className = 'signal';
    $('signal').innerHTML = '<i></i>NO TRANSMISSION';
  }

  function renderDF() {
    const observation = receiver.read();
    $('bearingType').textContent = bearingLabel();
    if (observation.phase === 'idle') {
      state.dfLive = false;
      $('bearing').textContent = '---';
      $('dfState').textContent = 'NO SIGNAL';
      $('signal').className = 'signal';
      $('signal').innerHTML = '<i></i>NO TRANSMISSION';
      return;
    }
    const holding = observation.phase === 'hold';
    $('signal').className = holding ? 'signal' : 'signal live';
    $('signal').replaceChildren();
    $('signal').append(document.createElement('i'), `${observation.callsign} · ${holding ? 'SIGNAL HELD' : 'SIGNAL LIVE'}`);
    $('dfState').textContent = holding ? 'SIGNAL HELD' : 'SIGNAL LIVE';
    if (observation.overhead) {
      $('bearing').textContent = '---';
      $('bearingType').textContent = 'D/F · OVERHEAD INDICATION';
      $('dfState').textContent = holding ? 'OVERHEAD · HELD' : 'OVERHEAD';
      return;
    }
    const bearing = state.bearingMode === 'qdm' ? observation.qdm : observation.qte;
    $('bearing').textContent = `${padHeading(bearing)}°`;
    $('bearingType').textContent = bearingLabel();
  }

  function transmit() {
    if (!state.plane) return;
    const atOverhead = rangeNm() <= OVERHEAD_ZONE_NM;
    logCommand('TRANSMIT FOR D/F', atOverhead
      ? 'Overhead / no-bearing indication.'
      : `QDM ${padHeading(qdm())}°M · QTE ${padHeading(qte())}°T.`);
    if (!window.QGHVoiceWorkspace?.isDispatchingRadioCommand()) {
      window.QGHRadioWorkspace?.interrupt();
      const token = beginRadioTransmit();
      state.dfExpiry = setTimeout(() => releaseRadioTransmit(token), DF_WINDOW_MS);
    }
    showToast('D/F TRANSMISSION RECEIVED');
  }

  function requestHeading() {
    if (!state.plane) return;
    $('headingReply').textContent = `HEADING ${padHeading(state.plane.heading)}°M`;
    logCommand('REQUEST AIRCRAFT HEADING', `Aircraft reports ${padHeading(state.plane.heading)}°M.`);
    showToast('AIRCRAFT HEADING RECEIVED');
    window.QGHRadioWorkspace?.manualCommand({ intent: 'report-heading' });
  }

  function requestDistance() {
    if (!state.plane) return;
    $('distanceReply').textContent = `RANGE ${rangeNm().toFixed(1)} NM`;
    logCommand('REQUEST DISTANCE', `Aircraft reports ${rangeNm().toFixed(1)} NM from overhead.`);
    showToast('RANGE RECEIVED');
    window.QGHRadioWorkspace?.manualCommand({ intent: 'request-distance' });
  }

  function record() {
    state.path.push({
      x: state.plane.x,
      y: state.plane.y,
      heading: state.plane.heading
    });
  }

  function turnDeltaForStep(duration) {
    const maximum = state.cfg.rate * duration;
    if (state.manualTurnSide) return state.manualTurnSide === 'left' ? -maximum : maximum;
    if (state.initialTurnSide) return state.initialTurnSide === 'left' ? -maximum : maximum;
    if (state.targetHeading === null) return 0;

    if (state.forcedTurnSide) {
      const remaining = state.forcedTurnSide === 'right'
        ? normalize(state.targetHeading - state.plane.heading)
        : normalize(state.plane.heading - state.targetHeading);
      const direction = state.forcedTurnSide === 'right' ? 1 : -1;
      if (remaining < .001) {
        state.forcedTurnSide = null;
        return 0;
      }
      if (remaining <= maximum) {
        state.forcedTurnSide = null;
        return direction * remaining;
      }
      return direction * maximum;
    }

    const shortest = signedHeadingDelta(state.plane.heading, state.targetHeading);
    if (Math.abs(shortest) < .001) return 0;
    return Math.sign(shortest) * Math.min(Math.abs(shortest), maximum);
  }

  function markOverheadIfPassed(previous, next) {
    if (state.phase !== 'recovery') return;
    const closest = closestApproachToOverhead(previous, next);
    if (closest.rangeNm > OVERHEAD_ZONE_NM) return;
    state.phase = 'overhead';
    logCommand('OVERHEAD', `Overhead zone passed at ${closest.rangeNm.toFixed(2)} NM; continuous path retained.`);
  }

  function checkPendingLeg(distanceFlown) {
    const pending = state.pendingLeg;
    if (!pending || state.manualTurnSide || state.forcedTurnSide || headingError(state.plane.heading, pending.target) > .2) return;
    pending.distance += distanceFlown;
    if (pending.distance < .05) return;
    state.phase = pending.phase;
    state.procedureTurns[pending.turnKey] = pending.turn;
    logCommand(pending.label, `${formatTurn(pending.turn)} · established on ${padHeading(pending.target)}°M.`);
    state.pendingLeg = null;
  }

  function physicsStep(duration) {
    if (!state.plane || !state.cfg) return;
    const previous = { x: state.plane.x, y: state.plane.y };
    const deltaHeading = turnDeltaForStep(duration);
    const motion = state.orbit ? Core.advanceOrbitMotion(state.plane, state.cfg.speed, state.cfg.rate, duration, state.orbit)
      : Core.advanceHeadingMotion(state.plane, state.plane.heading, state.cfg.speed, state.cfg.rate, duration, deltaHeading);
    state.plane = { x: motion.x, y: motion.y, heading: motion.heading };
    if (motion.exited) {
      state.orbit = null;
      state.manualTurnSide = state.initialTurnSide = state.forcedTurnSide = null;
      state.targetHeading = motion.heading;
      updateUsTurnControls();
    }
    markOverheadIfPassed(previous, state.plane);
    checkPendingLeg(motion.distanceNm);
    if (state.dfLive) renderDF();
    record();
    window.QGHProcedureWorkspace?.advance(duration);
    window.QGHRadioWorkspace?.observeHeading('single', state.plane.heading);
    if (motion.completedLaps || motion.exited) {
      logCommand(motion.exited ? 'ORBIT RESUMED' : 'ORBIT COMPLETE', motion.exited ? 'Pre-orbit heading resumed.' : '360° completed; continuing orbit.');
      window.QGHRadioWorkspace?.notifyOrbitComplete('single', Boolean(motion.exited));
    }
    updateNormalContinueControl();
  }

  function advanceFlight() {
    if (!state.plane || !state.cfg || state.flightSuspended) return;
    const startingHeading = state.plane.heading;
    const startingRange = rangeNm();
    const steps = ADVANCE_FLIGHT_SECONDS / PHYSICS_STEP_SECONDS;
    for (let step = 0; step < steps; step += 1) physicsStep(PHYSICS_STEP_SECONDS);
    logCommand(
      'ADVANCE FLIGHT · 1 MIN',
      state.procedure === 'us' ? `60 seconds simulated · ${startingRange.toFixed(1)} NM to ${rangeNm().toFixed(1)} NM.`
        : `60 seconds simulated · ${padHeading(startingHeading)}°M / ${startingRange.toFixed(1)} NM to ${padHeading(state.plane.heading)}°M / ${rangeNm().toFixed(1)} NM.`
    );
    showToast('FLIGHT ADVANCED 1 MINUTE');
  }

  function establishLegIfNeeded(side, actualHeading, tolerance = .2, turn = null) {
    if (state.phase === 'overhead' && headingError(actualHeading, state.cfg.outbound) <= tolerance) {
      state.pendingLeg = {
        phase: 'outbound', target: actualHeading, side, distance: 0,
        turnKey: 'overhead', turn,
        label: 'OUTBOUND TRACK'
      };
      return;
    }
    if (state.phase === 'outbound' && headingError(actualHeading, state.cfg.inbound) <= tolerance) {
      state.pendingLeg = {
        phase: 'inbound', target: actualHeading, side, distance: 0,
        turnKey: 'base', turn,
        label: `${side.toUpperCase()} BASE TURN`
      };
    }
  }

  function updateNormalContinueControl() {
    const control = $('continueHeading');
    if (!control) return;
    control.disabled = state.procedure !== 'normal' || !(state.forcedTurnSide || state.orbit);
    control.dataset.turnSide = state.orbit?.side || state.forcedTurnSide || '';
    updateOrbitControls();
  }

  function issueHeading(side, continuation = false) {
    const heading = inputDegrees('headingInput');
    const turn = turnDescriptor(side, state.plane.heading, heading);
    state.orbit = null;
    state.initialTurnSide = null;
    state.manualTurnSide = null;
    state.targetHeading = heading;
    state.forcedTurnSide = side;
    establishLegIfNeeded(side, heading, .2, turn);
    const radius = turnRadiusNm(state.cfg.speed, state.cfg.rate);
    const label = continuation ? `CONTINUE ${side.toUpperCase()}` : `TURN ${side.toUpperCase()}`;
    logCommand(label, `Heading ${padHeading(heading)}°M · ${Math.round(turn.degrees)}° turn · nominal radius ${radius.toFixed(2)} NM.`);
    updateNormalContinueControl();
    startFlightLoop();
    showToast(`${label} ACCEPTED`);
    window.QGHRadioWorkspace?.manualCommand({ intent: 'normal-turn-heading', side, heading });
  }

  function continueHeading() {
    if (!state.plane || state.procedure !== 'normal' || !(state.forcedTurnSide || state.orbit)) {
      showToast('NO HEADING TURN TO CONTINUE');
      return;
    }
    issueHeading(state.orbit?.side || state.forcedTurnSide, true);
  }

  function updateOrbitControls() {
    if ($('resumeNormal')) $('resumeNormal').disabled = !state.orbit || Boolean(state.orbit.exitRequested);
    if ($('continueOrbit')) $('continueOrbit').disabled = !state.orbit;
    for (const side of ['left', 'right']) $('orbit' + (side === 'left' ? 'Left' : 'Right'))?.setAttribute('aria-pressed', String(state.orbit?.side === side));
  }

  function startOrbit(side) {
    if (!state.plane || !state.cfg) return;
    if (state.orbit?.side === side) state.orbit.exitRequested = false;
    else state.orbit = Core.createOrbit(side, state.plane.heading);
    state.manualTurnSide = side;
    state.initialTurnSide = state.forcedTurnSide = state.targetHeading = null;
    state.manualTurnRecord = state.pendingLeg = null;
    updateUsTurnControls(); updateNormalContinueControl();
    logCommand('ORBIT ' + side.toUpperCase(), `Continuous orbit · radius ${turnRadiusNm(state.cfg.speed, state.cfg.rate).toFixed(2)} NM.`);
    startFlightLoop(); showToast('ORBIT ' + side.toUpperCase());
    window.QGHRadioWorkspace?.manualCommand({ intent: 'start-orbit', side });
  }

  function continueOrbit() {
    if (!state.orbit) return;
    state.orbit.exitRequested = false;
    updateOrbitControls();
    logCommand('CONTINUE ORBIT', 'Continue in the current orbit; no heading change.');
    window.QGHRadioWorkspace?.manualCommand({ intent: 'continue-orbit' });
  }

  function resumeNormal() {
    if (!state.orbit) return;
    const atEntry = Core.resumeOrbit(state.orbit);
    if (atEntry) {
      state.targetHeading = state.orbit.entryHeading;
      state.orbit = null;
      state.manualTurnSide = state.initialTurnSide = state.forcedTurnSide = null;
    }
    updateUsTurnControls(); updateNormalContinueControl();
    logCommand('RESUME NORMAL', atEntry ? 'Pre-orbit heading resumed.' : 'Finish this orbit, then resume the pre-orbit heading.');
    window.QGHRadioWorkspace?.manualCommand({ intent: 'resume-normal' });
  }

  function updateUsTurnControls() {
    const turning = Boolean(state.manualTurnSide || state.initialTurnSide);
    const available = state.procedure === 'us' && Boolean(state.plane && state.cfg);
    const orbitActive = Boolean(state.orbit);
    $('turnLeft').disabled = !available || orbitActive;
    $('turnRight').disabled = !available || orbitActive;
    $('turnStop').disabled = !available || !turning;
    for (const side of ['left', 'right']) {
      $('turn' + (side === 'left' ? 'Left' : 'Right'))?.setAttribute(
        'aria-pressed',
        String(!orbitActive && (state.manualTurnSide || state.initialTurnSide) === side)
      );
    }
  }

  function startTurn(side) {
    if (!state.plane || !state.cfg || state.procedure !== 'us' || state.orbit) return;
    const currentSide = state.manualTurnSide || state.initialTurnSide;
    if (currentSide === side) {
      updateUsTurnControls();
      showToast(`TURN ${side.toUpperCase()} CONTINUES`);
      window.QGHRadioWorkspace?.manualCommand({ intent: 'us-turn', side });
      return;
    }
    state.initialTurnSide = null;
    state.targetHeading = null;
    state.forcedTurnSide = null;
    state.manualTurnSide = side;
    const target = state.phase === 'overhead' ? state.cfg.outbound : state.phase === 'outbound' ? state.cfg.inbound : null;
    state.manualTurnRecord = { side, target, startHeading: state.plane.heading };
    updateUsTurnControls();
    logCommand(`TURN ${side.toUpperCase()} NOW`, `Timed turn at ${state.cfg.rate.toFixed(1)}°/sec · nominal radius ${turnRadiusNm(state.cfg.speed, state.cfg.rate).toFixed(2)} NM.`);
    startFlightLoop();
    showToast(`TURN ${side.toUpperCase()} NOW`);
    window.QGHRadioWorkspace?.manualCommand({ intent: 'us-turn', side });
  }

  function stopTurn() {
    if (!state.manualTurnSide && !state.initialTurnSide) return;
    const record = state.manualTurnRecord;
    state.orbit = null;
    state.manualTurnSide = null;
    state.initialTurnSide = null;
    state.targetHeading = state.plane.heading;
    state.forcedTurnSide = null;
    if (record && record.target !== null && headingError(state.plane.heading, record.target) <= 2) {
      establishLegIfNeeded(record.side, state.plane.heading, 2, turnDescriptor(record.side, record.startHeading, state.plane.heading));
    }
    state.manualTurnRecord = null;
    updateUsTurnControls();
    updateNormalContinueControl();
    logCommand('STOP TURN NOW', 'Turn stopped; wings level.');
    startFlightLoop();
    showToast('TURN STOPPED');
    window.QGHRadioWorkspace?.manualCommand({ intent: 'us-turn-stop' });
  }

  function setConsoleProcedure() {
    const usCompass = state.procedure === 'us';
    $('consoleTitle').textContent = usCompass ? 'U/S Compass console' : 'Normal QGH console';
    $('badge').textContent = usCompass ? 'U/S COMPASS' : 'NORMAL QGH';
    $('badge').classList.toggle('us', usCompass);
    $('normalCtl').hidden = usCompass;
    $('usCtl').hidden = !usCompass;
    $('requestHeading').hidden = usCompass;
    $('infoRow').classList.toggle('single', usCompass);
    updateUsTurnControls();
    updateNormalContinueControl();
  }

  function resetConsole() {
    clearDF();
    $('headingReply').textContent = 'HEADING —';
    $('distanceReply').textContent = 'RANGE —';
    $('controls').classList.remove('mobile-collapsed');
    $('mobileControlsToggle').setAttribute('aria-expanded', 'true');
    updateUsTurnControls();
    setConsoleProcedure();
  }

  function clearReplay(reset = true) {
    if (!reset && state.replayTimer) advanceReplayCursor();
    clearTimeout(state.replayTimer);
    state.replayTimer = null;
    state.replayLastWall = null;
    state.replayGeneration += 1;
    if (reset) {
      state.replayPaused = false;
      state.replayIndex = 0;
      state.replayRemainderSeconds = 0;
    }
    updateReplayButton();
  }

  function drawReview(count, replaying = false) {
    const visibleCount = count ?? state.path.length;
    const elapsedSeconds = Math.max(0, (Math.min(visibleCount, state.path.length) - 1) * PHYSICS_STEP_SECONDS);
    $('replayElapsed').textContent = `${replaying ? 'REPLAY' : 'TRACK'} ${formatTime(elapsedSeconds)}`;
    window.QGHReview.draw({ cfg: state.cfg, path: state.path, maxRange: state.reviewMaxRange, turns: state.procedureTurns, count: visibleCount });
  }

  function advanceReplayCursor() {
    const now = monotonicNow();
    if (state.replayLastWall != null) {
      state.replayRemainderSeconds += Math.max(0, (now - state.replayLastWall) / 1000) * state.replaySpeed;
      const samples = Math.floor((state.replayRemainderSeconds + 1e-9) / PHYSICS_STEP_SECONDS);
      state.replayRemainderSeconds = Math.max(0, state.replayRemainderSeconds - samples * PHYSICS_STEP_SECONDS);
      state.replayIndex = Math.min(state.path.length, state.replayIndex + samples);
      drawReview(state.replayIndex, true);
    }
    state.replayLastWall = now;
  }

  function scheduleReplay() {
    if (!state.path.length || state.replayIndex >= state.path.length) {
      state.replayTimer = null;
      state.replayPaused = false;
      updateReplayButton();
      return;
    }
    if (state.replayLastWall == null) state.replayLastWall = monotonicNow();
    const generation = state.replayGeneration;
    state.replayTimer = setTimeout(() => {
      if (generation !== state.replayGeneration) return;
      advanceReplayCursor();
      scheduleReplay();
    }, REPLAY_FRAME_MS);
  }

  function replay() {
    if (!state.path.length) return;
    if (state.replayTimer) {
      clearReplay(false);
      state.replayPaused = true;
      updateReplayButton();
      showToast('REPLAY PAUSED');
      return;
    }
    if (state.replayPaused && state.replayIndex < state.path.length) {
      state.replayPaused = false;
      scheduleReplay();
      updateReplayButton();
      showToast(`REPLAY ${state.replaySpeed}×`);
      return;
    }
    clearReplay(false);
    state.replayIndex = 1;
    state.replayRemainderSeconds = 0;
    state.replayPaused = false;
    drawReview(state.replayIndex, true);
    scheduleReplay();
    updateReplayButton();
    showToast(`REPLAY ${state.replaySpeed}×`);
  }

  function renderCommands() {
    const logs = $('logs');
    logs.replaceChildren();
    state.commands.forEach(command => {
      const item = document.createElement('article');
      item.className = 'log';
      const title = document.createElement('span');
      const detail = document.createElement('small');
      title.textContent = `${command.time} · ${command.type}`;
      detail.textContent = command.detail;
      item.append(title, detail);
      logs.appendChild(item);
    });
  }

  function prepareReview() {
    let furthestRange = state.cfg.distance;
    state.path.forEach(point => {
      furthestRange = Math.max(furthestRange, Math.hypot(point.x, point.y));
    });
    state.reviewMaxRange = furthestRange;
    $('sumRunway').textContent = `${padHeading(state.cfg.runway)}°M`;
    $('sumOutbound').textContent = `${padHeading(state.cfg.outbound)}°M`;
    $('sumInbound').textContent = `${padHeading(state.cfg.inbound)}°M`;
    $('sumProcedure').textContent = state.procedure === 'us' ? 'U/S COMPASS' : 'NORMAL QGH';
    $('sumInitial').textContent = `${state.cfg.distance.toFixed(1)} NM`;
    $('sumTerminal').textContent = `${rangeNm().toFixed(1)} NM`;
    $('sumSpeed').textContent = `${state.cfg.speed} KT`;
    $('sumTx').textContent = String(state.commands.filter(command => command.type === 'TRANSMIT FOR D/F').length);
    $('sumOverheadTurn').textContent = formatTurn(state.procedureTurns.overhead);
    $('sumBaseTurn').textContent = formatTurn(state.procedureTurns.base);
    renderCommands();
    drawReview(state.path.length);
    setReviewZoom(false);
  }

  function showScreen(id) {
    ['setup', 'console', 'analysis'].forEach(screen => $(screen).classList.toggle('active', screen === id));
    const focusTarget = id === 'console' ? $('consoleTitle') : (id === 'analysis' ? $('analysisTitle') : $('setup'));
    if (focusTarget && typeof focusTarget.focus === 'function') focusTarget.focus({ preventScroll: true });
  }

  function terminate() {
    if (!state.plane) return;
    state.terminationPending = null;
    recoverableFlight = false;
    forgetCheckpoint();
    commitLiveSpeedChange();
    stopFlightLoop();
    state.flightSuspended = false;
    clearDF();
    stopClock();
    clearReplay();
    logCommand('TERMINATED', 'Exercise terminated by controller.');
    // The renderer measures the canvas. A hidden review yields the desktop fallback on phones.
    showScreen('analysis');
    prepareReview();
    window.QGHProcedureWorkspace?.renderReview();
    scrollToScreenTop();
    showToast('FLIGHT PATH READY');
  }

  function requestTermination() {
    if (!state.plane) return;
    const dialog = $('terminateDialog');
    if (dialog && typeof dialog.showModal === 'function') {
      if (!dialog.open) {
        state.terminationPending = {
          flightWasRunning: Boolean(state.flightTimer),
          clockWasRunning: state.clockRunning
        };
        stopFlightLoop();
        stopClock();
        dialog.showModal();
      }
      return;
    }
    terminate();
  }

  function closeTerminationDialog(resumeExercise = true) {
    const dialog = $('terminateDialog');
    if (dialog && typeof dialog.close === 'function' && dialog.open) dialog.close();
    const pending = state.terminationPending;
    state.terminationPending = null;
    if (!resumeExercise || !pending || !state.plane) return;
    if (pending.flightWasRunning) startFlightLoop();
    if (pending.clockWasRunning) startClock();
  }

  function confirmTermination() {
    closeTerminationDialog(false);
    terminate();
  }

  function scrollToScreenTop() {
    if (typeof window === 'undefined' || typeof window.scrollTo !== 'function') return;
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }

  function forgetCheckpoint() {
    try { window.sessionStorage?.removeItem(recoveryKey); } catch {}
  }

  function saveCheckpoint() {
    if (!recoverableFlight || !state.plane || !$('console').classList.contains('active')) return;
    try {
      const procedure = window.QGHProcedureWorkspace?.singleCheckpoint();
      if (!procedure) return;
      if (state.clockRunning && state.stopwatchClock) {
        const timing = state.stopwatchClock.consume(monotonicNow());
        if (!timing.suspended) state.clockSeconds += timing.steps / 1000;
      }
      const inputs = Object.fromEntries(Array.from(document.querySelectorAll(
        '#singleSetupFields .fields input[id], #singleSetupFields .fields select[id], #singleSetupFields .procedure-field input[id], #procedureRunway, #headingInput'
      ), el => [el.id, el.value]));
      const saved = { version: 1, flight: Object.fromEntries(recoveryFields.map(key => [key, state[key]])),
        track: state.path.map(point => [point.x, point.y, point.heading]), procedure, inputs,
        clock: state.clockSeconds, stopwatchWasRunning: state.clockRunning || state.suspendedClockRunning || !!state.terminationPending?.clockWasRunning,
        clockVisible: !$('homingClock')?.hidden };
      window.sessionStorage.setItem(recoveryKey, JSON.stringify(saved));
    } catch {
      // Do not offer an older position if the browser cannot store the current flight.
      forgetCheckpoint();
    }
  }

  function readCheckpoint() {
    try {
      const saved = JSON.parse(window.sessionStorage?.getItem(recoveryKey) || 'null');
      if (!saved) return null;
      if (saved.version !== 1 || !saved.flight?.cfg?.callsign || !Number.isFinite(saved.clock)
        || !['normal', 'us'].includes(saved.flight.procedure) || !['qdm', 'qte'].includes(saved.flight.bearingMode)
        || ![saved.flight.plane?.x, saved.flight.plane?.y, saved.flight.plane?.heading, saved.flight.cfg.speed, saved.flight.cfg.rate].every(Number.isFinite)
        || !saved.track?.length || !saved.track.every(point => Array.isArray(point) && point.length === 3 && point.every(Number.isFinite))
        || !Array.isArray(saved.flight.commands) || !saved.procedure?.domain?.aircraft?.single) throw new Error('Invalid checkpoint');
      return saved;
    } catch { forgetCheckpoint(); return null; }
  }

  function showRecovery(visible) {
    $('singleRecovery').hidden = !visible;
    $('singleSetupFields').hidden = visible;
  }

  function offerRecovery() {
    // Intentional navigation starts a new visit. A reload keeps this tab's flight.
    const navigation = window.performance?.getEntriesByType?.('navigation')[0];
    if (navigation && navigation.type !== 'reload') { forgetCheckpoint(); return; }
    const saved = readCheckpoint();
    if (!saved) return;
    $('singleRecoveryDetail').textContent = saved.flight.cfg.callsign + ' · ' + formatTime((saved.track.length - 1) * PHYSICS_STEP_SECONDS)
      + ' elapsed. Your aircraft and stopwatch will stay paused until you resume flight.';
    showRecovery(true);
  }

  function restorePausedFlight() {
    const saved = readCheckpoint();
    if (!saved) { showRecovery(false); return; }
    try {
      for (const el of document.querySelectorAll('#singleSetupFields input[id], #singleSetupFields select[id], #headingInput'))
        if (Object.hasOwn(saved.inputs || {}, el.id)) el.value = saved.inputs[el.id];
      window.QGHProcedureWorkspace.restoreSingle(saved.procedure);
      for (const key of recoveryFields) state[key] = saved.flight[key];
      state.path = saved.track.map(([x, y, heading]) => ({ x, y, heading }));
      state.clockSeconds = saved.clock;
      state.flightSuspended = true;
      state.suspendedClockRunning = saved.stopwatchWasRunning;
      state.clockRunning = false;
      chooseProcedure(state.procedure);
      chooseBearingMode(state.bearingMode);
      $('callsign').value = state.cfg.callsign;
      $('console').dataset.callsign = state.cfg.callsign;
      $('badge').textContent = state.cfg.callsign + ' · ' + (state.procedure === 'us' ? 'U/S COMPASS' : 'NORMAL QGH');
      $('liveSpeed').value = state.cfg.speed;
      $('liveSpeed').dataset.lastLogged = String(state.cfg.speed);
      resetConsole();
      window.QGHProcedureWorkspace.updateReadout();
      updateClock();
      $('homingClock').hidden = !saved.clockVisible;
      $('singleRecoveryHint').hidden = false;
      recoverableFlight = true;
      showRecovery(false);
      showScreen('console');
      $('clockStart').focus();
    } catch {
      $('singleRecoveryDetail').textContent = 'This saved flight could not be restored. Select Discard and open setup to start again.';
      $('singleRecover').disabled = true;
      $('singleDiscard').focus();
    }
  }

  function startExercise() {
    try {
      const callsign = $('callsign').value.trim().replace(/\s+/g, ' ').toUpperCase();
      const isTextCallsign = /^[A-Z][A-Z0-9 ]{0,19}$/.test(callsign);
      const isNumericCallsign = /^(?:[1-9]\d{2})$/.test(callsign);
      if (!isTextCallsign && !isNumericCallsign) {
        $('callsign').focus();
        throw new Error('Enter a text callsign of 1–20 letters, digits or spaces, or a number from 100 to 999.');
      }
      clearReplay();
      clearLiveSpeedChange();
      stopFlightLoop();
      clearDF();
      stopClock();
      state.flightSuspended = false;
      state.cfg = {
        callsign,
        runway: inputDegrees('runway'),
        inbound: inputDegrees('inbound'),
        outbound: inputDegrees('outbound'),
        speed: inputNumber('speed', 60, 600, 'Ground speed'),
        rate: inputNumber('rate', .5, 8, 'Rate of turn'),
        distance: inputNumber('distance', 5, 50, 'Initial distance'),
        type: $('aircraft').value
      };
      let initialBearing;
      let initialHeading;
      let initialTurn;
      let signature;
      do {
        initialBearing = randomInteger();
        initialHeading = randomInteger();
        initialTurn = ['straight', 'left', 'right'][randomInteger() % 3];
        signature = `${initialBearing}|${initialHeading}|${initialTurn}`;
      } while (state.initialSignatures.has(signature));
      state.initialSignatures.add(signature);
      state.plane = {
        x: Math.sin(radians(initialBearing)) * state.cfg.distance,
        y: -Math.cos(radians(initialBearing)) * state.cfg.distance,
        heading: initialHeading
      };
      state.phase = 'recovery';
      state.targetHeading = initialHeading;
      state.forcedTurnSide = null;
      state.initialTurnSide = initialTurn === 'straight' ? null : initialTurn;
      state.manualTurnSide = null;
      state.orbit = null;
      state.manualTurnRecord = null;
      state.pendingLeg = null;
      state.path = [];
      state.commands = [];
      state.procedureTurns = { overhead: null, base: null };
      state.reviewMaxRange = null;
      window.QGHProcedureWorkspace?.initialize([{ id: 'single', callsign }]);
      resetClock();
      record();
      $('headingInput').value = Math.round(state.cfg.inbound);
      $('liveSpeed').value = state.cfg.speed;
      $('liveSpeed').dataset.lastLogged = String(state.cfg.speed);
      resetConsole();
      $('callsign').value = callsign;
      $('console').dataset.callsign = callsign;
      $('badge').textContent = `${callsign} · ${state.procedure === 'us' ? 'U/S COMPASS' : 'NORMAL QGH'}`;
      logCommand('SETUP', `${callsign} · ${state.cfg.type.toUpperCase()} · random QTE ${padHeading(initialBearing)}°T · ${state.cfg.distance.toFixed(1)} NM · ${state.cfg.speed} KT · initial ${initialTurn.toUpperCase()} flight.`);
      showScreen('console');
      scrollToScreenTop();
      recoverableFlight = true;
      forgetCheckpoint();
      if ($('singleRecoveryHint')) $('singleRecoveryHint').hidden = true;
      startFlightLoop();
      showToast('EXERCISE STARTED');
    } catch (error) {
      alert(error.message);
    }
  }

  function newExercise() {
    clearReplay();
    showScreen('setup');
    scrollToScreenTop();
  }

  function returnToConsole() {
    clearReplay();
    showScreen('console');
    scrollToScreenTop();
  }

  function updateProfile() {
    const profile = profiles[$('aircraft').value];
    $('speed').value = profile.speed;
    $('rate').value = profile.rate;
  }

  function clearLiveSpeedChange() {
    clearTimeout(state.speedChangeTimer);
    state.speedChangeTimer = null;
  }

  function commitLiveSpeedChange() {
    clearLiveSpeedChange();
    if (!state.cfg || !state.plane) return;
    const speed = state.cfg.speed;
    if (Number($('liveSpeed').dataset.lastLogged) === speed) return;
    logCommand('GROUND SPEED', `Set to ${speed} KT; subsequent turn radius updates continuously.`);
    $('liveSpeed').dataset.lastLogged = String(speed);
    showToast(`GROUND SPEED ${speed} KT`);
  }

  function updateLiveSpeed() {
    if (!state.cfg || !state.plane) return;
    const speed = Number($('liveSpeed').value);
    if (!Number.isFinite(speed) || speed < 60 || speed > 600) return;
    const changed = state.cfg.speed !== speed;
    state.cfg.speed = speed;
    if (changed) window.QGHRadioWorkspace?.manualCommand({ intent: 'set-field', field: 'speed', value: speed });
    clearLiveSpeedChange();
    state.speedChangeTimer = setTimeout(commitLiveSpeedChange, 450);
  }

  function toggleMobileControls() {
    const collapsed = $('controls').classList.toggle('mobile-collapsed');
    $('mobileControlsToggle').setAttribute('aria-expanded', String(!collapsed));
    showToast(collapsed ? 'CONTROLS COLLAPSED' : 'CONTROLS EXPANDED');
  }

  function bindEvents() {
    $('normal').addEventListener('click', () => chooseProcedure('normal'));
    $('us').addEventListener('click', () => chooseProcedure('us'));
    $('qdm').addEventListener('click', () => chooseBearingMode('qdm'));
    $('qte').addEventListener('click', () => chooseBearingMode('qte'));
    $('aircraft').addEventListener('change', updateProfile);
    $('startExercise').addEventListener('click', startExercise);
    $('singleRecover')?.addEventListener('click', restorePausedFlight);
    $('singleDiscard')?.addEventListener('click', () => {
      forgetCheckpoint();
      showRecovery(false);
      $('callsign').focus();
    });
    window.addEventListener?.('pagehide', saveCheckpoint);
    document.addEventListener?.('visibilitychange', () => { if (document.hidden) saveCheckpoint(); });
    $('transmit').addEventListener('click', transmit);
    $('terminate').addEventListener('click', requestTermination);
    $('advanceFlight').addEventListener('click', advanceFlight);
    $('requestHeading').addEventListener('click', requestHeading);
    $('requestDistance').addEventListener('click', requestDistance);
    $('turnHeadingLeft').addEventListener('click', () => issueHeading('left'));
    $('turnHeadingRight').addEventListener('click', () => issueHeading('right'));
    $('continueHeading').addEventListener('click', continueHeading);
    $('turnLeft').addEventListener('click', () => startTurn('left'));
    $('turnRight').addEventListener('click', () => startTurn('right'));
    $('turnStop').addEventListener('click', stopTurn);
    $('orbitLeft')?.addEventListener('click', () => startOrbit('left'));
    $('orbitRight')?.addEventListener('click', () => startOrbit('right'));
    $('continueOrbit')?.addEventListener('click', continueOrbit);
    $('resumeNormal')?.addEventListener('click', resumeNormal);
    $('liveSpeed').addEventListener('input', updateLiveSpeed);
    $('liveSpeed').addEventListener('change', () => {
      updateLiveSpeed();
      commitLiveSpeedChange();
    });
    $('mobileControlsToggle').addEventListener('click', toggleMobileControls);
    $('clockStart').addEventListener('click', startClock);
    $('clockStop').addEventListener('click', stopClock);
    $('clockReset').addEventListener('click', resetClock);
    $('restartExercise').addEventListener('click', startExercise);
    $('returnConsole').addEventListener('click', returnToConsole);
    $('replay').addEventListener('click', replay);
    $('newExercise').addEventListener('click', newExercise);
    const confirmTerminate = $('confirmTerminate');
    const cancelTerminate = $('cancelTerminate');
    if (confirmTerminate) confirmTerminate.addEventListener('click', confirmTermination);
    if (cancelTerminate) cancelTerminate.addEventListener('click', closeTerminationDialog);
    const terminateDialog = $('terminateDialog');
    if (terminateDialog) terminateDialog.addEventListener('cancel', event => {
      event.preventDefault();
      closeTerminationDialog();
    });
    const zoomToggle = $('zoomToggle');
    const fitReviewButton = $('fitReview');
    if (zoomToggle) zoomToggle.addEventListener('click', () => setReviewZoom(!state.reviewZoomEnabled));
    if (fitReviewButton) fitReviewButton.addEventListener('click', fitReview);
    document.querySelectorAll('[data-replay-speed]').forEach(button => {
      button.addEventListener('click', () => chooseReplaySpeed(Number(button.dataset.replaySpeed)));
    });
  }

  window.QGHRadioAdapter = Object.freeze({
    snapshot: radioSnapshot,
    active: () => $('console').classList.contains('active'),
    beginTransmit: beginRadioTransmit,
    endTransmit: releaseRadioTransmit,
    observation: () => receiver.read(),
    procedureContext: () => ({ geometry: radioSnapshot() }),
    reportEvent: (source, text, at) => logCommand(/^HEADING PASSED /.test(text) ? 'HEADING PASSING REPORT' : 'RADIO EVENT', text, at),
    controllerStart: () => { clearTimeout(state.dfExpiry); receiver.controllerStart(); renderDF(); }
  });

  bindEvents();
  chooseProcedure('normal');
  chooseBearingMode('qdm');
  chooseReplaySpeed(1);
  setReviewZoom(false);
  updateReplayButton();
  updateClock();
  offerRecovery();
  $('setup').setAttribute('data-setup-ready', '');
})();
