/*
The contents of this file are subject to the Common Public Attribution License Version 1.0 (the "License"); you may not use this file except in compliance with the License. You may obtain a copy of the License at https://opensource.org/license/cpal_1-0. The License is based on the Mozilla Public License Version 1.1 but Sections 14 and 15 have been added to cover use of software over a computer network and provide for limited attribution for the Original Developer. In addition, Exhibit A has been modified to be consistent with Exhibit B.
Software distributed under the License is distributed on an "AS IS" basis, WITHOUT WARRANTY OF ANY KIND, either express or implied. See the License for the specific language governing rights and limitations under the License.
The Original Code is ATS SIM BOX.
The Original Developer is the Initial Developer.
The Initial Developer of the Original Code is Balaram Reddy. All portions of the code written by Balaram Reddy are Copyright (c) 2026 Balaram Reddy. All Rights Reserved.
Contributor(s): None designated in this initial notice.
No alternative licence is designated for this CPAL version. Historical MIT releases retain the permissions described in COPYRIGHT.md.
*/

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const engineSource = fs.readFileSync(path.join(__dirname, '..', 'offline-voice-engine.js'), 'utf8');
const OfflineVoice = require('../offline-voice-engine.js');
const Voice = require('../voice-control.js');

test('offline grammar reserves passing-report word orders for single and each tactical callsign', () => {
  const Radio = require('../radio-session.js');
  for (const screen of ['single:console', 'tactical:console']) {
    const callsigns = screen.startsWith('single') ? ['FALCON 11'] : ['FALCON 11', 'RAVEN 21', 'VIPER 31', 'EAGLE 41'];
    const grammar = OfflineVoice.buildRecognitionPlan({ screen, callsigns }).grammar;
    const prefixes = screen.startsWith('single') ? ['', 'falcon '] : ['falcon ', 'raven ', 'viper ', 'eagle '];
    for (const prefix of prefixes) for (const body of ['report heading passing tree two fife', 'report passing heading zero niner zero', 'report passing two four zero']) {
      assert.ok(grammar.includes(prefix + body), prefix + body);
      const parsed = Radio.parseMessage(prefix + body, Voice, { single: screen.startsWith('single'), callsigns });
      assert.equal(parsed.accepted, true);
      assert.equal(parsed.intent, 'request-heading-passing');
    }
  }
});

function node() {
  return { connect() {}, disconnect() {} };
}

function loadEngineRuntime(options) {
  const config = options || {};
  const timers = new Map();
  let nextTimer = 1;
  const state = {
    recognizer: null,
    recognizers: [],
    audioContexts: [],
    resumeCalls: 0,
    streamRequests: 0,
    contextPresentAtStreamRequest: false
  };

  class FakeRecognizer {
    constructor() {
      this.listeners = new Map();
      this.removed = false;
      state.recognizer = this;
      state.recognizers.push(this);
    }

    on(event, listener) { this.listeners.set(event, listener); }
    setWords(enabled) { this.words = enabled; }
    acceptWaveform(buffer) { (this.buffers ||= []).push(buffer); }
    retrieveFinalResult() { this.finalRequests = (this.finalRequests || 0) + 1; }
    remove() { this.removed = true; }
    emit(event, payload) {
      if (!this.removed) this.listeners.get(event)?.(payload);
    }
  }

  class FakeAudioContext {
    constructor() {
      this.sampleRate = config.sampleRate || 16000;
      this.destination = node();
      this.state = config.initialAudioState || 'running';
      this.closed = false;
      state.audioContexts.push(this);
    }

    async resume() {
      state.resumeCalls += 1;
      if (config.resumeRejects) throw new Error('audio context is blocked');
      if (config.resumeToState) this.state = config.resumeToState;
    }
    createMediaStreamSource() { return node(); }
    createScriptProcessor(bufferSize) { return { ...node(), bufferSize, onaudioprocess: null }; }
    createBiquadFilter() { return { ...node(), frequency: { value: 0 }, Q: { value: 0 } }; }
    createGain() { return { ...node(), gain: { value: 1 } }; }
    close() {
      this.closeCalls = (this.closeCalls || 0) + 1;
      if (config.closeThrows) throw new Error('audio close failed');
      const finish = () => { this.closed = true; this.state = 'closed'; };
      if (config.deferClose) return new Promise((resolve, reject) => {
        this.resolveClose = () => { finish(); resolve(); };
        this.rejectClose = reject;
      });
      finish();
      return Promise.resolve();
    }
  }

  const track = { stopped: false, stop() { this.stopped = true; }, addEventListener(name, fn) { this[name] = fn; } };
  state.track = track;
  const sandbox = {
    URL,
    Blob,
    Headers,
    Request,
    Response,
    Worker: function Worker() {},
    AudioContext: FakeAudioContext,
    ATSSuiteSettings: config.settings,
    Vosk: {
      createModel: async () => ({ KaldiRecognizer: FakeRecognizer })
    },
    navigator: {
      mediaDevices: {
        getUserMedia: async constraints => {
          state.captureConstraints = constraints;
          state.streamRequests += 1;
          state.contextPresentAtStreamRequest = state.audioContexts.length > 0;
          if (config.deferStream) return new Promise((resolve, reject) => {
            state.resolveStream = () => resolve({ getTracks: () => [track] });
            state.rejectStream = reject;
          });
          return { getTracks: () => [track] };
        }
      }
    },
    location: { href: 'https://example.test/qgh/offline-voice-engine.js', protocol: 'https:' },
    setTimeout(callback, delay) {
      const id = nextTimer;
      nextTimer += 1;
      timers.set(id, { callback, delay, cleared: false });
      return id;
    },
    clearTimeout(id) {
      const timer = timers.get(id);
      if (timer) timer.cleared = true;
    }
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(engineSource, sandbox, { filename: 'offline-voice-engine.js' });
  function expireCaptureTail() {
    for (const timer of timers.values()) if (!timer.cleared && timer.delay <= 100) timer.callback();
  }
  return { api: sandbox.QGHOfflineVoiceEngine, state, timers, expireCaptureTail };
}

test('single exercise grammar supports its callsign, legacy calls and cache refresh', () => {
  const plan = OfflineVoice.buildRecognitionPlan({ screen: 'single:console', callsigns: ['RAVEN 21'] });
  for (const phrase of ['turn left one four zero', 'raven turn left one four zero', 'raven two one turn left heading one four zero', 'raven twenty one stop turn now', 'raven transmit for df']) {
    assert.ok(plan.grammar.includes(phrase), phrase);
    assert.equal(Voice.parseCommand(phrase, { callsigns: [{ id: 'single', callsign: 'RAVEN 21' }] }).accepted, true);
  }
  const updated = OfflineVoice.buildRecognitionPlan({ screen: 'single:console', callsigns: ['FALCON 11'] });
  assert.notEqual(plan, updated);
  assert.equal(updated.grammar.includes('raven turn left one four zero'), false);
  assert.ok(Buffer.byteLength(plan.grammarJson) < 490_000);
});

test('offline grammar separates Normal and U/S Compass exercise contexts', () => {
  const normal = OfflineVoice.buildRecognitionPlan({
    screen: 'single:console', procedure: 'normal', callsigns: ['430']
  });
  const us = OfflineVoice.buildRecognitionPlan({
    screen: 'single:console', procedure: 'us', callsigns: ['430']
  });
  assert.notEqual(normal, us, 'a procedure change must never reuse the previous recognition plan');
  assert.equal(normal.procedure, 'normal');
  assert.equal(us.procedure, 'us');
  assert.ok(normal.grammar.includes('turn right heading one four zero'));
  assert.equal(us.grammar.includes('turn right heading one four zero'), false,
    'U/S Compass grammar must not bias the recognizer toward hidden heading turns');
  assert.ok(us.grammar.includes('turn right now'));
  assert.ok(us.grammar.includes('four three zero transmit for df'));
  assert.equal(us.grammar.includes('report heading'), false,
    'U/S Compass grammar must not bias recognition toward unavailable heading reports');
  assert.equal(us.grammar.includes('report heading four three zero'), false,
    'U/S Compass grammar must not add an addressed hidden-heading report');
});

test('offline grammar admits spoken standalone numeric callsigns', () => {
  const single = OfflineVoice.buildRecognitionPlan({ screen: 'single:console', callsigns: ['123'] });
  for (const phrase of ['one two tree transmit for df', 'one hundred twenty three transmit for df']) {
    assert.ok(single.grammar.includes(phrase), phrase);
    assert.equal(Voice.parseCommand(phrase, { callsigns: [{ id: 'single', callsign: '123' }] }).aircraft, 'single');
  }

  const tactical = OfflineVoice.buildRecognitionPlan({
    screen: 'tactical:console', callsigns: ['123', '456', '789', '999']
  });
  const command = 'one two tree turn right two tree zero';
  const immediate = 'one two tree turn right now';
  assert.ok(tactical.grammar.includes(command));
  assert.ok(tactical.grammar.includes(immediate));
  assert.equal(Voice.parseCommand(command, {
    callsigns: [{ id: 'A', callsign: '123' }, { id: 'B', callsign: '456' },
      { id: 'C', callsign: '789' }, { id: 'D', callsign: '999' }]
  }).aircraft, 'A');
  assert.ok(Buffer.byteLength(tactical.grammarJson) < 490_000);
});

test('uses the preferred microphone on capture and allows fallback to an available device', async () => {
  const runtime = loadEngineRuntime({ settings: { getAudio: () => ({ microphoneId: 'headset' }) } });
  const session = runtime.api.create();
  await session.start({});
  assert.equal(runtime.state.captureConstraints.audio.deviceId.ideal, 'headset');
  assert.equal(runtime.state.captureConstraints.audio.noiseSuppression, true);
  session.cancel();
});

test('forwards recognizer partial text and suppresses partials while finalizing', async () => {
  const runtime = loadEngineRuntime();
  const partials = [];
  const transcripts = [];
  const session = runtime.api.create();
  await session.start({
    onPartial: partial => partials.push(partial),
    onResult: transcript => transcripts.push(transcript)
  });
  const recognizer = runtime.state.recognizer;

  recognizer.emit('partialresult', { result: { partial: '  turn left  ' } });
  assert.deepEqual(partials, ['turn left']);
  recognizer.emit('partialresult', { result: { partial: '' } });
  recognizer.emit('partialresult', { result: { partial: '   ' } });
  assert.deepEqual(partials, ['turn left', '', ''], 'silence must remain empty so it cannot claim the radio channel');

  session.stop();
  runtime.expireCaptureTail();
  assert.equal(session.isFinalizing(), true);
  assert.equal(recognizer.removed, false, 'the recognizer remains available for its final result');
  recognizer.emit('partialresult', { result: { partial: 'turn right' } });
  assert.deepEqual(partials, ['turn left', '', ''], 'release suppresses partials during the final-result drain');
  recognizer.emit('result', { result: { text: 'turn left heading one four zero' } });
  assert.deepEqual(transcripts, ['turn left heading one four zero']);
  assert.equal(session.isFinalizing(), false);
  assert.equal(recognizer.removed, true);
});

test('keeps a PTT session alive until a delayed final offline result arrives', async () => {
  const runtime = loadEngineRuntime();
  const transcripts = [];
  const session = runtime.api.create();
  await session.start({ onResult: transcript => transcripts.push(transcript) });

  session.stop();
  for (const timer of runtime.timers.values()) {
    if (!timer.cleared && timer.delay <= 1000) timer.callback();
  }
  runtime.state.recognizer.emit('result', { result: { text: 'turn right heading two seven zero' } });

  assert.deepEqual(transcripts, ['turn right heading two seven zero']);
  assert.equal(runtime.state.recognizer.removed, true, 'the session cleans up after forwarding the final result');
});

test('cancelling during final drain suppresses late speech and false no-speech feedback', async () => {
  const runtime = loadEngineRuntime();
  const callbacks = [];
  const session = runtime.api.create();
  await session.start({ onResult: () => callbacks.push('result'), onNoResult: () => callbacks.push('empty') });
  const recognizer = runtime.state.recognizer;
  session.stop();
  session.cancel();
  recognizer.emit('result', { result: { text: 'transmit for df' } });
  assert.deepEqual(callbacks, []);
});

test('replaces a pending PTT final-result drain before a new press starts', async () => {
  const runtime = loadEngineRuntime();
  const lifecycle = [];
  const session = runtime.api.create({ onEnded: () => lifecycle.push('ended') });
  await session.start({});
  const firstRecognizer = runtime.state.recognizer;

  session.stop();
  assert.equal(session.isFinalizing(), true, 'release waits for the first final result');
  assert.equal(runtime.state.recognizers.length, 1);
  assert.equal(session.replacePendingFinalResult(), true, 'the workspace can retire a stale final result before the next press');
  assert.equal(session.isFinalizing(), false);
  assert.equal(firstRecognizer.removed, true);

  await session.start({});

  assert.equal(runtime.state.recognizers.length, 2, 'a new recognizer opens immediately for the new PTT press');
  assert.equal(session.isFinalizing(), false);
  assert.deepEqual(lifecycle, [], 'the stale final result does not emit an end callback into the new PTT press');
  session.cancel();
});

test('release drains queued audio replies before marking the final utterance complete', async () => {
  const runtime = loadEngineRuntime();
  const complete = [], segments = [];
  const session = runtime.api.create({ onEnded: detail => complete.push(detail.finalDrained) });
  await session.start({ onResult: text => segments.push(text) });
  session.processor.onaudioprocess({ inputBuffer: {} });
  session.processor.onaudioprocess({ inputBuffer: {} });
  session.stop();
  runtime.expireCaptureTail();
  const recognizer = runtime.state.recognizer;
  recognizer.emit('result', {result: {text: 'one zero one turn right heading two six zero'}});
  recognizer.emit('partialresult', {result: {partial: 'when'}});
  assert.deepEqual(complete, []);
  recognizer.emit('result', {result: {text: 'when ready'}});
  assert.deepEqual(segments, ['one zero one turn right heading two six zero', 'when ready']);
  assert.deepEqual(complete, [true]);
});

test('uses speech-sized blocks and submits the buffered end of the call before finalizing', async () => {
  for (const [sampleRate, frames] of [[16000, 512], [44100, 1024], [48000, 1024]]) {
    const runtime = loadEngineRuntime({ sampleRate });
    const ended = [];
    const session = runtime.api.create({onEnded: details => ended.push(details.finalDrained)});
    await session.start({});
    const recognizer = runtime.state.recognizer;
    const processor = session.processor;
    assert.equal(processor.bufferSize, frames);
    assert.equal(session.speechFilter.type, 'highpass');
    assert.equal(session.speechFilter.frequency.value, 75);
    session.stop();
    assert.equal(runtime.state.track.stopped, true);
    assert.equal(recognizer.finalRequests, undefined);
    const tail = { lastSyllable: true };
    processor.onaudioprocess({ inputBuffer: tail });
    assert.equal(recognizer.buffers[0], tail);
    assert.equal(recognizer.finalRequests, 1);
    runtime.expireCaptureTail();
    processor.onaudioprocess({ inputBuffer: {} });
    assert.equal(recognizer.buffers.length, 1);
    recognizer.emit('partialresult', { result: { partial: 'two six zero' } });
    assert.deepEqual(ended, []);
    recognizer.emit('result', { result: { text: 'two six zero' } });
    assert.deepEqual(ended, [true]);
  }
});

test('flags an entire uncertain segment, including a weak heading digit or mixed unknown token', async () => {
  const {api, state} = loadEngineRuntime();
  const heard = [], uncertain = [];
  const session = api.create();
  await session.start({onResult: text => heard.push(text), onUnrecognizedSegment: () => uncertain.push(true)});
  const recognizer = state.recognizer;
  assert.equal(recognizer.words, true);
  recognizer.emit('result', {result: {text: 'turn left [unk]'}});
  recognizer.emit('result', {result: {text: 'turn left two six zero',
    result: [{word:'turn', conf:0.98}, {word:'six', conf:0.25}]}});
  recognizer.emit('result', {result: {text:'report heading', result:[{word:'report', conf:0.97}, {word:'heading', conf:0.94}]}});
  assert.deepEqual(uncertain, [true, true]);
  assert.deepEqual(heard, ['report heading']);
  session.cancel();
});

test('retired microphone events cannot feed a new transmission or stop its recognizer', async () => {
  const {api, state} = loadEngineRuntime();
  const session = api.create();
  await session.start({});
  const oldProcessor = session.processor;
  const oldTrackEnded = state.track.ended;
  const oldRecognizer = state.recognizer;
  session.stop();
  await session.start({});
  oldProcessor.onaudioprocess({ inputBuffer: {} });
  oldTrackEnded();
  assert.equal(oldRecognizer.buffers, undefined);
  assert.equal(state.recognizer.removed, false);
  assert.equal(session.listening, true);
  session.cancel();
});

test('keeps a four-aircraft tactical grammar within Android limits and parser-compatible', () => {
  const maximumLengthCallsigns = [
    'ABCDEFGHIJKLMNOPQRST', 'UVWXYZABCDEFGHIJKLMN',
    'QWERTYUIOPASDFGHJKLZ', 'ZXCVBNMASDFGHJKLQWER'
  ];
  const maximumLengthGrammar = OfflineVoice.buildRecognitionPlan({
    screen: 'tactical-console', callsigns: maximumLengthCallsigns
  }).grammar;
  assert.ok(maximumLengthGrammar.length < 12_000);
  assert.ok(Buffer.byteLength(JSON.stringify(maximumLengthGrammar)) < 500_000);

  const sharedDesignatorCallsigns = [
    { id: 'A', callsign: 'ABCDEFGHIJKLMNOP 101' },
    { id: 'B', callsign: 'ABCDEFGHIJKLMNOP 102' },
    { id: 'C', callsign: 'ABCDEFGHIJKLMNOP 103' },
    { id: 'D', callsign: 'ABCDEFGHIJKLMNOP 104' }
  ];
  const sharedDesignatorGrammar = OfflineVoice.buildRecognitionPlan({
    screen: 'tactical-console', callsigns: sharedDesignatorCallsigns
  }).grammar;
  const explicitTargetPhrase = 'abcdefghijklmnop one hundred one turn right two two zero';
  assert.ok(sharedDesignatorGrammar.includes(explicitTargetPhrase), 'ambiguous designators need a complete callsign phrase');
  assert.equal(
    Voice.parseCommand(explicitTargetPhrase, { callsigns: sharedDesignatorCallsigns }).aircraft,
    'A',
    'every target phrase admitted to the grammar must route to its configured aircraft'
  );
  assert.ok(Buffer.byteLength(JSON.stringify(sharedDesignatorGrammar)) < 500_000);
  assert.equal(sharedDesignatorGrammar.includes('select aircraft profile mirage two thousand'), false);
});

test('offline Normal turn grammar preserves both heading phrases across single and tactical exercises', () => {
  const scenarios = [
    { screen: 'single-console', callsigns: [], targets: [''] },
    {
      screen: 'tactical-console',
      callsigns: ['FALCON 11', 'RAVEN 21', 'VIPER 31', 'EAGLE 41'],
      targets: ['falcon', 'raven', 'viper', 'eagle']
    },
    {
      screen: 'tactical-console',
      callsigns: ['ABCDEFGHIJKLMNOP 101', 'ABCDEFGHIJKLMNOP 102', 'ABCDEFGHIJKLMNOP 103', 'ABCDEFGHIJKLMNOP 104'],
      targets: ['abcdefghijklmnop one hundred one', 'abcdefghijklmnop one hundred two', 'abcdefghijklmnop one hundred three', 'abcdefghijklmnop one hundred four']
    },
    {
      screen: 'tactical-console',
      callsigns: ['ABCDEFGHIJKLMNOP 999', 'ABCDEFGHIJKLMNOP 998', 'ABCDEFGHIJKLMNOP 997', 'ABCDEFGHIJKLMNOP 996'],
      targets: ['abcdefghijklmnop niner niner niner', 'abcdefghijklmnop niner niner eight', 'abcdefghijklmnop niner niner seven', 'abcdefghijklmnop niner niner six']
    },
    {
      screen: 'tactical-console',
      callsigns: ['ABCDEFGHIJKLMNOP 001', 'ABCDEFGHIJKLMNOP 002', 'ABCDEFGHIJKLMNOP 003', 'ABCDEFGHIJKLMNOP 004'],
      targets: ['abcdefghijklmnop zero zero one', 'abcdefghijklmnop zero zero two', 'abcdefghijklmnop zero zero tree', 'abcdefghijklmnop zero zero four']
    }
  ];

  for (const scenario of scenarios) {
    const grammar = OfflineVoice.buildRecognitionPlan(scenario).grammar;
    const phrases = new Set(grammar);
    assert.ok(grammar.length < 12_000, scenario.callsigns.join(', '));
    assert.ok(Buffer.byteLength(JSON.stringify(grammar)) < 490_000, scenario.callsigns.join(', '));
    for (const [index, target] of scenario.targets.entries()) {
      const prefix = target ? `${target} ` : '';
      for (const [heading, spoken] of [
        [0, 'zero zero zero'], [5, 'zero zero fife'], [140, 'one four zero'],
        [270, 'two seven zero'], [359, 'tree fife niner'], [360, 'tree six zero']
      ]) {
        for (const side of ['left', 'right']) {
          for (const headingWord of ['', 'heading ']) {
            const phrase = `${prefix}turn ${side} ${headingWord}${spoken}`;
            assert.ok(phrases.has(phrase), `missing offline phrase: ${phrase}`);
            const command = Voice.parseCommand(phrase, scenario);
            assert.equal(command.intent, 'normal-turn-heading', phrase);
            assert.equal(command.heading, heading, phrase);
            assert.equal(command.side, side, phrase);
            assert.equal(command.aircraft, scenario.callsigns[index], phrase);
          }
        }
      }
      for (const side of ['left', 'right']) {
        const phrase = `${prefix}turn ${side} now`;
        assert.ok(phrases.has(phrase), `missing U/S timed turn: ${phrase}`);
        assert.equal(Voice.parseCommand(phrase, scenario).intent, 'us-turn', phrase);
      }
    }
  }
});

test('primes the audio context before requesting microphone access', async () => {
  const runtime = loadEngineRuntime();
  const session = runtime.api.create();
  await session.start({});

  assert.equal(runtime.state.contextPresentAtStreamRequest, true);
  assert.equal(runtime.state.resumeCalls, 1);
  session.cancel();
});

test('never reports listening when the browser leaves the audio context suspended', async () => {
  const runtime = loadEngineRuntime({ initialAudioState: 'suspended' });
  const session = runtime.api.create();
  const errors = [];
  let started = false;

  await assert.rejects(() => session.start({
    onStarted: () => { started = true; },
    onError: error => errors.push(error)
  }));

  assert.equal(started, false);
  assert.deepEqual(errors, ['audio-suspended']);
  assert.equal(runtime.state.streamRequests, 0, 'a suspended audio path is rejected before microphone capture');
  assert.equal(runtime.state.audioContexts[0].closed, true);
});

test('audio release settles immediately when no input context has been created', async () => {
  const runtime = loadEngineRuntime();
  const session = runtime.api.create();
  session.cancel();
  await session.whenAudioReleased();
  assert.equal(runtime.state.audioContexts.length, 0);
  assert.equal(runtime.state.streamRequests, 0);
});

test('pilot handoff waits for a cancelled pending microphone grant and stops its late track', async () => {
  const runtime = loadEngineRuntime({ deferStream: true });
  const session = runtime.api.create();
  let started = false;
  const start = session.start({ onStarted: () => { started = true; } });
  for (let tick = 0; tick < 20 && !runtime.state.resolveStream; tick++) await Promise.resolve();
  assert.equal(runtime.state.streamRequests, 1);
  session.cancel();
  let released = false;
  const release = session.whenAudioReleased().then(() => { released = true; });
  for (let tick = 0; tick < 10; tick++) await Promise.resolve();
  assert.equal(released, false, 'closing the context alone cannot release an unresolved microphone request');
  runtime.state.resolveStream();
  const outcome = await start;
  await release;
  assert.equal(outcome.started, false);
  assert.equal(started, false);
  assert.equal(runtime.state.track.stopped, true, 'late input must be stopped before pilot playback may begin');
  assert.equal(released, true);
});

test('a rejected pending microphone request releases the pilot handoff without leaking its context', async () => {
  const runtime = loadEngineRuntime({ deferStream: true });
  const session = runtime.api.create();
  const start = session.start({});
  const rejected = assert.rejects(start, /microphone unplugged/);
  for (let tick = 0; tick < 20 && !runtime.state.rejectStream; tick++) await Promise.resolve();
  session.cancel();
  let released = false;
  const release = session.whenAudioReleased().then(() => { released = true; });
  for (let tick = 0; tick < 10; tick++) await Promise.resolve();
  assert.equal(released, false);
  runtime.state.rejectStream(new Error('microphone unplugged'));
  await rejected;
  await release;
  assert.equal(released, true);
  assert.equal(runtime.state.audioContexts[0].closeCalls, 1);
  assert.equal(session.audioReleaseTasks.size, 0);
});

test('pilot handoff waits for both late microphone grant and deferred input context closure', async () => {
  const runtime = loadEngineRuntime({ deferStream: true, deferClose: true });
  const session = runtime.api.create();
  const start = session.start({});
  for (let tick = 0; tick < 20 && !runtime.state.resolveStream; tick++) await Promise.resolve();
  session.cancel();
  let released = false;
  const release = session.whenAudioReleased().then(() => { released = true; });
  runtime.state.resolveStream();
  await start;
  assert.equal(runtime.state.track.stopped, true);
  assert.equal(released, false);
  runtime.state.audioContexts[0].resolveClose();
  await release;
  assert.equal(released, true);
  assert.equal(session.audioReleaseTasks.size, 0);
});

test('final recognition ends synchronously while audio release waits for context close', async () => {
  const runtime = loadEngineRuntime({ deferClose: true });
  const events = [];
  let release;
  const session = runtime.api.create({ onEnded() {
    events.push('ended');
    release = session.whenAudioReleased().then(() => events.push('released'));
  } });
  await session.start({ onResult: transcript => events.push(transcript) });
  session.stop();
  runtime.expireCaptureTail();
  runtime.state.recognizer.emit('result', { result: { text: 'report heading' } });
  assert.deepEqual(events, ['report heading', 'ended']);
  assert.equal(session.listening, false);
  assert.equal(runtime.state.track.stopped, true);
  assert.equal(session.stream, null);
  assert.equal(session.audioContext, null);
  assert.equal(runtime.state.recognizer.removed, true);
  await Promise.resolve();
  assert.deepEqual(events, ['report heading', 'ended'], 'playback must wait for the browser to finish releasing audio input');
  runtime.state.audioContexts[0].resolveClose();
  await release;
  assert.deepEqual(events, ['report heading', 'ended', 'released']);
});

test('audio release waits for every previous close across repeated cancelled captures', async () => {
  const runtime = loadEngineRuntime({ deferClose: true });
  const session = runtime.api.create();
  await session.start({});
  session.cancel();
  await session.primeAudio();
  assert.equal(session.releasePrimedAudio(), true);
  const [first, second] = runtime.state.audioContexts;
  let released = false;
  const release = session.whenAudioReleased().then(() => { released = true; });
  second.resolveClose();
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(released, false, 'a newer close cannot hide an older pending input release');
  first.resolveClose();
  await release;
  assert.equal(released, true);
});

test('repeated cleanup closes each context once and safely settles rejected closes', async () => {
  const runtime = loadEngineRuntime({ deferClose: true });
  let ended = 0;
  const session = runtime.api.create({ onEnded: () => { ended += 1; } });
  await session.start({});
  const context = runtime.state.audioContexts[0];
  session.cancel();
  session.cancel();
  session.finish();
  session.discardAudioContext(context);
  assert.equal(context.closeCalls, 1);
  assert.equal(ended, 1);
  assert.equal(session.releasePrimedAudio(), false);
  const release = session.whenAudioReleased();
  context.rejectClose(new Error('device already closed the audio context'));
  await release;
  await session.whenAudioReleased();
  assert.equal(session.audioContext, null);
  assert.equal(session.stream, null);
});

test('a synchronous context close failure does not prevent cancellation or audio release', async () => {
  const runtime = loadEngineRuntime({ closeThrows: true });
  let ended = false;
  const session = runtime.api.create({ onEnded: () => { ended = true; } });
  await session.start({});
  assert.doesNotThrow(() => session.cancel());
  await session.whenAudioReleased();
  assert.equal(ended, true);
  assert.equal(runtime.state.track.stopped, true);
  assert.equal(session.stream, null);
  assert.equal(session.audioContext, null);
});
