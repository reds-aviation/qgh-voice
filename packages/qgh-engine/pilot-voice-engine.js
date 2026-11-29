/*
The contents of this file are subject to the Common Public Attribution License Version 1.0 (the "License"); you may not use this file except in compliance with the License. You may obtain a copy of the License at https://opensource.org/license/cpal_1-0. The License is based on the Mozilla Public License Version 1.1 but Sections 14 and 15 have been added to cover use of software over a computer network and provide for limited attribution for the Original Developer. In addition, Exhibit A has been modified to be consistent with Exhibit B.
Software distributed under the License is distributed on an "AS IS" basis, WITHOUT WARRANTY OF ANY KIND, either express or implied. See the License for the specific language governing rights and limitations under the License.
The Original Code is ATS SIM BOX.
The Original Developer is the Initial Developer.
The Initial Developer of the Original Code is Balaram Reddy. All portions of the code written by Balaram Reddy are Copyright (c) 2026 Balaram Reddy. All Rights Reserved.
Contributor(s): None designated in this initial notice.
No alternative licence is designated for this CPAL version. Historical MIT releases retain the permissions described in COPYRIGHT.md.
*/

(function exposeQghPilotVoiceEngine(root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.QGHPilotVoiceEngine = api;
})(typeof globalThis === 'undefined' ? this : globalThis, function createQghPilotVoiceEngine(root) {
  'use strict';

  // Voice clip assembly belongs to a worker. This adapter only owns the user-gesture
  // audio context, the current radio transmission and cancellation boundaries.
  const baseUrl = root.document?.currentScript?.src || root.location?.href || '';
  const voices = Object.freeze([
    Object.freeze({ id: 'am_michael', name: 'Michael' }),
    Object.freeze({ id: 'am_fenrir', name: 'Fenrir' }),
    Object.freeze({ id: 'am_puck', name: 'Puck' }),
    Object.freeze({ id: 'bm_george', name: 'George' })
  ]);
  const PREPARE_TIMEOUT_MS = 120000;
  const GENERATION_TIMEOUT_MS = 5000;
  const AUDIO_RECOVERY_TIMEOUT_MS = 8000;
  // The pre-rendered bank contains reusable phrases and individual number clips.
  // A short readback can therefore contain more natural clip duration than its
  // nominal word count allows.  Correct its *actual* duration at playback so
  // Pilot replies use one of three selected operational training paces.
  const PILOT_DEFAULT_WPM = 100;
  const PILOT_SUPPORTED_WPM = Object.freeze([100, 130, 170]);
  const MAX_PACE_CORRECTION = 6.75;
  // Closing a phone's microphone can switch its wired-headphone output route
  // after the input AudioContext has closed. Key the output with a short silent
  // lead so the first spoken sample is not sent during that route change.
  const OUTPUT_ROUTE_LEAD_SECONDS = 0.24;
  const OUTPUT_FADE_SECONDS = 0.01;
  let state = 'unprepared';
  let worker = null;
  let context = null;
  let audio = null;
  let preparation = null;
  let active = null;
  let serial = 0;
  let generationTimer = null;
  let recoveryTimer = null;

  function available() {
    return typeof root.Worker === 'function'
      && typeof (root.AudioContext || root.webkitAudioContext) === 'function';
  }

  function capability() { return available() ? state : 'unavailable'; }

  function profile(source) {
    const value = String(source?.id ?? source ?? 'single').trim();
    const explicit = voices.find(voice => voice.id === value);
    if (explicit) return explicit;
    if (/^(single|single-aircraft|default|A)$/i.test(value)) return voices[0];
    const slot = value.match(/^(?:aircraft[-:]?)?([A-D])$/i);
    if (slot) return voices[slot[1].toUpperCase().charCodeAt(0) - 65];
    const numbered = value.match(/^(?:aircraft[-:]?)?([1-4])$/);
    if (numbered) return voices[Number(numbered[1]) - 1];
    let hash = 0;
    for (const letter of value.toLowerCase()) hash = (Math.imul(hash, 31) + letter.charCodeAt(0)) >>> 0;
    return voices[hash % voices.length];
  }

  function notify(callback, value) {
    if (typeof callback === 'function') {
      try { callback(value); } catch (error) { root.console?.error?.('Pilot voice callback failed', error); }
    }
  }

  function clearGenerationTimer() {
    if (generationTimer !== null) root.clearTimeout(generationTimer);
    generationTimer = null;
  }

  function clearRecoveryTimer() {
    if (recoveryTimer !== null) root.clearTimeout(recoveryTimer);
    recoveryTimer = null;
  }

  function playbackError(pending, error) {
    if (active !== pending) return;
    active = null;
    clearRecoveryTimer();
    stopAudio();
    notify(pending.onerror, error);
  }

  function boundRecovery(pending) {
    clearRecoveryTimer();
    recoveryTimer = root.setTimeout(() => playbackError(pending,
      new Error('Pilot audio was interrupted. Test your headphones again.')), AUDIO_RECOVERY_TIMEOUT_MS);
  }

  function recovered(pending) {
    if (active !== pending || !pending.recovering || context.state !== 'running') return;
    pending.recovering = false;
    clearRecoveryTimer();
    notify(pending.onresume, { remainingSeconds: Math.max(0, pending.endAt - context.currentTime) });
  }

  function contextChanged() {
    const pending = active;
    if (!pending || !audio) return;
    if (context.state === 'running') { recovered(pending); return; }
    if (context.state === 'closed') {
      playbackError(pending, new Error('Pilot audio was closed. Test your headphones again.'));
      return;
    }
    if (pending.recovering || root.document?.visibilityState === 'hidden') return;
    // A phone may interrupt the output context as its microphone route closes.
    // Resume this source at its existing audio-clock position, not from word one.
    pending.recovering = true;
    boundRecovery(pending);
    notify(pending.onpause);
    try {
      Promise.resolve(context.resume()).then(() => recovered(pending), error => playbackError(pending, error));
    } catch (error) { playbackError(pending, error); }
  }

  function spokenWordCount(text) {
    // Keep numeric expansion aligned with the packaged runtime, where headings
    // are spoken digit by digit rather than as one number word.
    const digits = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
    return String(text || '')
      .normalize('NFKC')
      .replace(/(\d)\.(?=\d)/g, '$1 decimal ')
      .replace(/\d/g, digit => ` ${digits[Number(digit)]} `)
      .replace(/[^a-zA-Z ]/g, ' ')
      .trim().split(/\s+/).filter(Boolean).length;
  }

  function paceFor(text, sampleCount, sampleRate, targetWpm) {
    const words = spokenWordCount(text);
    const duration = sampleCount / sampleRate;
    if (!words || !Number.isFinite(duration) || duration <= 0) return 1;
    const wpm = PILOT_SUPPORTED_WPM.includes(Number(targetWpm)) ? Number(targetWpm) : PILOT_DEFAULT_WPM;
    const targetDuration = words * 60 / wpm;
    return Math.max(1, Math.min(MAX_PACE_CORRECTION, duration / targetDuration));
  }

  function stopAudio() {
    if (!audio) return;
    audio.onended = null;
    try { audio.stop(); } catch (_) { /* Already ended. */ }
    try { audio.disconnect(); } catch (_) { /* Already disconnected. */ }
    audio = null;
  }

  function cancel() {
    serial += 1;
    active = null;
    clearGenerationTimer();
    clearRecoveryTimer();
    stopAudio();
    try { worker?.postMessage({ type: 'cancel', token: serial }); } catch (_) { /* Failed worker is reset on its error. */ }
  }

  function fail(error) {
    const pending = active;
    cancel();
    worker?.terminate();
    worker = null;
    state = 'unprepared';
    if (preparation) {
      const failed = preparation;
      preparation = null;
      root.clearTimeout(failed.timer);
      failed.reject(error);
    }
    notify(pending?.onerror, error);
  }

  function receive(event) {
    const message = event.data || {};
    if (message.type === 'progress') {
      preparation?.listeners.forEach(listener => notify(listener, message.progress));
      return;
    }
    if (message.type === 'ready') {
      if (!preparation) return;
      state = 'ready';
      const ready = preparation;
      preparation = null;
      root.clearTimeout(ready.timer);
      ready.resolve();
      return;
    }
    if (message.type === 'error' && message.token == null) {
      fail(new Error(message.error || 'Pilot voice preparation failed'));
      return;
    }
    if (!active || message.token !== active.token) return;
    if (message.type === 'error') {
      const pending = active;
      active = null;
      clearGenerationTimer();
      notify(pending.onerror, new Error(message.error || 'Pilot voice generation failed'));
      return;
    }
    if (message.type !== 'audio') return;
    clearGenerationTimer();
    const pending = active;
    let playback;
    try { playback = preparePlayback(pending, message); }
    catch (error) { playbackError(pending, error); return; }
    const play = () => {
      if (active !== pending) return;
      clearRecoveryTimer();
      startPlayback(pending, playback);
    };
    const resumeAndPlay = () => {
      if (active !== pending) return;
      if (context.state === 'running') { play(); return; }
      try {
        Promise.resolve(context.resume()).then(play, error => playbackError(pending, error));
      } catch (error) { playbackError(pending, error); }
    };
    // Stop/cancel synchronously invalidates recognition, but closing its audio
    // hardware is asynchronous. Wait for that release before waking pilot output.
    const waitForInput = root.QGHVoiceWorkspace?.whenInputAudioReleased;
    if (waitForInput || context.state !== 'running') {
      boundRecovery(pending);
      try { Promise.resolve(waitForInput?.()).then(resumeAndPlay, error => playbackError(pending, error)); }
      catch (error) { playbackError(pending, error); }
    } else play();
  }

  function preparePlayback(pending, message) {
    const samples = message.samples instanceof Float32Array ? message.samples : new Float32Array(message.samples);
    if (!samples.length || message.sampleRate !== 24000) throw new Error('Invalid pilot audio');
    const pace = paceFor(pending.text, samples.length, message.sampleRate, pending.targetWpm);
    // Keep the lead at the same wall-clock length at every selected pace.
    // Assemble before microphone closure completes, so that route release
    // does not also have to wait for a large PCM copy.
    const leadSamples = Math.ceil(OUTPUT_ROUTE_LEAD_SECONDS * message.sampleRate * pace);
    const durationSeconds = (leadSamples + samples.length) / message.sampleRate / pace;
    const buffer = context.createBuffer(1, leadSamples + samples.length, message.sampleRate);
    buffer.copyToChannel(samples, 0, leadSamples);
    // Soften the step out of silence without dropping the beginning of the
    // assembled clip. Samples beyond this 10 ms ramp remain byte-for-byte.
    const channel = buffer.getChannelData(0);
    const fadeSamples = Math.min(samples.length, Math.ceil(OUTPUT_FADE_SECONDS * message.sampleRate));
    for (let index = 0; index < fadeSamples; index += 1) {
      channel[leadSamples + index] *= (index + 1) / fadeSamples;
    }
    const volume = root.ATSSuiteSettings?.getAudio()?.pilotVolume ?? 1;
    if (volume !== 1) {
      for (let index = leadSamples; index < channel.length; index += 1) channel[index] *= volume;
    }
    return { buffer, pace, durationSeconds };
  }

  function startPlayback(pending, playback) {
    try {
      if (context.state !== 'running') throw new Error('Pilot audio is suspended. Test pilot voice again.');
      audio = context.createBufferSource();
      audio.buffer = playback.buffer;
      // The correction only shortens an over-long assembled reply. It never
      // slows a naturally brisk clip, and does not affect flight or D/F timing.
      audio.playbackRate.value = playback.pace;
      audio.connect(context.destination);
      const playing = audio;
      pending.endAt = context.currentTime + playback.durationSeconds;
      playing.onended = () => {
        playing.disconnect();
        if (audio === playing) audio = null;
        if (active?.token !== pending.token) return;
        clearRecoveryTimer();
        active = null;
        notify(pending.onend);
      };
      playing.start();
      notify(pending.onstart, { durationSeconds: playback.durationSeconds });
    } catch (error) {
      playbackError(pending, error);
    }
  }

  function prepare(options) {
    if (!available()) return Promise.reject(new Error('Bundled pilot voices are unavailable in this browser.'));
    let resume;
    try {
      // Called before the first await so browser autoplay permission is captured
      // by the explicit headphone test, including Safari and installed PWAs.
      if (!context || context.state === 'closed') {
        const AudioContext = root.AudioContext || root.webkitAudioContext;
        context = new AudioContext({ latencyHint: 'playback' });
        context.addEventListener?.('statechange', contextChanged);
      }
      resume = context.resume();
    } catch (error) { return Promise.reject(error); }
    const unlock = Promise.resolve(resume).then(() => {
      if (context.state !== 'running') throw new Error('Pilot audio is suspended. Test pilot voice again.');
    });
    if (state === 'ready') return unlock;
    if (preparation) {
      if (options?.onProgress) preparation.listeners.add(options.onProgress);
      return Promise.all([unlock, preparation.promise]).then(() => undefined);
    }
    state = 'preparing';
    let resolve;
    let reject;
    const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
    preparation = { promise, resolve, reject, listeners: new Set(), timer: null };
    const pendingPreparation = preparation;
    if (options?.onProgress) preparation.listeners.add(options.onProgress);
    preparation.timer = root.setTimeout(() => fail(new Error('Pilot voice preparation timed out. Test again.')), PREPARE_TIMEOUT_MS);
    try {
      const created = new root.Worker(new URL('pilot-voice-worker.js', baseUrl).href, { type: 'module', name: 'qgh-pilot-voice' });
      pendingPreparation.worker = created;
      worker = created;
      created.onmessage = event => { if (worker === created) receive(event); };
      created.onerror = () => { if (worker === created) fail(new Error('Pilot voice worker failed. Test again.')); };
      created.onmessageerror = () => { if (worker === created) fail(new Error('Pilot voice worker returned unreadable audio.')); };
      worker.postMessage({ type: 'prepare' });
    } catch (error) { fail(error); }
    return Promise.all([unlock, promise]).then(() => undefined).catch(error => {
      if (worker && worker === pendingPreparation.worker) fail(error);
      throw error;
    });
  }

  function speak(request) {
    cancel();
    const text = String(request?.text || '').trim();
    if (state !== 'ready' || !worker) {
      notify(request?.onerror, new Error('Test pilot voice before starting the exercise.'));
      return;
    }
    if (!text || text.length > 600) {
      notify(request?.onerror, new Error('Pilot transmission is empty or too long.'));
      return;
    }
    active = { ...request, token: ++serial };
    generationTimer = root.setTimeout(() => fail(new Error('Pilot voice generation timed out. Test again.')), GENERATION_TIMEOUT_MS);
    try {
      worker.postMessage({ type: 'speak', token: active.token, text, voice: profile(request.source).id });
    } catch (error) { fail(error); }
  }

  return Object.freeze({ prepare, capability, profile, voices, speak, cancel });
});
