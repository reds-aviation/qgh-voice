/*
The contents of this file are subject to the Common Public Attribution License Version 1.0 (the "License"); you may not use this file except in compliance with the License. You may obtain a copy of the License at https://opensource.org/license/cpal_1-0. The License is based on the Mozilla Public License Version 1.1 but Sections 14 and 15 have been added to cover use of software over a computer network and provide for limited attribution for the Original Developer. In addition, Exhibit A has been modified to be consistent with Exhibit B.
Software distributed under the License is distributed on an "AS IS" basis, WITHOUT WARRANTY OF ANY KIND, either express or implied. See the License for the specific language governing rights and limitations under the License.
The Original Code is ATS SIM BOX.
The Original Developer is the Initial Developer.
The Initial Developer of the Original Code is Balaram Reddy. All portions of the code written by Balaram Reddy are Copyright (c) 2026 Balaram Reddy. All Rights Reserved.
Contributor(s): None designated in this initial notice.
No alternative licence is designated for this CPAL version. Historical MIT releases retain the permissions described in COPYRIGHT.md.
*/

(function exposeQghOfflineVoiceEngine(root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.QGHOfflineVoiceEngine = api;
})(typeof globalThis === 'undefined' ? this : globalThis, function createQghOfflineVoiceEngine(root) {
  'use strict';

  // This adapter owns only local microphone capture and Vosk WebAssembly. It deliberately
  // exposes final text to the workspace; the local voice command parser remains the
  // authority that decides whether a simulator control may be activated.
  const MODEL_FILE = 'voice-models/qgh-vosk-en-us-small-0.15.tar.gz';
  const LIBRARY_FILE = 'vendor/vosk-browser-0.0.8.js';
  let libraryPromise;
  // Nested controller desks share the same model URL and offline cache as QGH.
  const engineSource = root.document?.currentScript?.src || root.location?.href || '';
  const MODEL_CACHE = 'qgh-offline-voice-pack-v1';
  const MODEL_SIZE_BYTES = 41160778;
  // Vosk returns the last decoded phrase asynchronously after PTT is released.
  // Keep the recognizer alive until that result arrives; this is only a failsafe
  // for a device or worker that never replies, not the normal completion path.
  const FINAL_RESULT_TIMEOUT_MS = 5000;
  const MAX_CAPTURE_BLOCK_SECONDS = 0.032;
  const MIN_WORD_CONFIDENCE = 0.50;
  const MAX_ANDROID_GRAMMAR_PHRASES = 11_999;
  const MAX_ANDROID_GRAMMAR_BYTES = 490_000;
  const AVIATION_DIGITS = ['zero', 'one', 'two', 'tree', 'four', 'fife', 'six', 'seven', 'eight', 'niner'];
  const STATIC_COMMANDS = [
    'select single aircraft qgh', 'open single aircraft qgh', 'select tactical qgh', 'open tactical qgh',
    'select normal qgh', 'set normal qgh', 'normal qgh', 'select us compass', 'set us compass', 'us compass',
    'select qdm', 'set qdm', 'show qdm', 'select qte', 'set qte', 'show qte',
    'transmit df', 'transmit for df', 'transmit d f', 'transmit for d f',
    'transmit direction finding', 'transmit for direction finding',
    'send df', 'send for df', 'send d f', 'send for d f', 'send direction finding', 'send for direction finding',
    'transmit qdm', 'transmit for qdm', 'transmit qte', 'transmit for qte',
    'turn left now', 'turn right now', 'stop turn now', 'report heading', 'request distance', 'report distance',
    'start clock', 'stop clock', 'reset clock', 'start exercise clock', 'stop exercise clock', 'reset exercise clock',
    'advance flight', 'advance flight one minute', 'advance flight by one minute', 'terminate exercise',
    'confirm termination', 'keep exercise', 'cancel termination', 'restart exercise', 'new exercise',
    'start simulator', 'start exercise', 'start tactical exercise', 'change qgh type',
    'continuous listening on', 'continuous listening off', 'press to talk mode',
    'replay track', 'play replay', 'resume replay', 'pause replay', 'return to console',
    'show controls', 'hide controls', 'enable zoom', 'disable zoom', 'zoom in', 'zoom out',
    'pan left', 'pan right', 'pan up', 'pan down', 'fit track', 'focus all aircraft',
    'formation flight on', 'formation flight off', 'formation on', 'formation off', 'stop following leader'
  ];
  let staticGrammar = null;
  const recognitionPlanCache = new Map();
  const MAX_RECOGNITION_PLANS = 16;

  function assetUrl(relativePath) {
    try { return new URL(relativePath, engineSource).href; } catch { return relativePath; }
  }

  function modelUrl() {
    return assetUrl(MODEL_FILE);
  }

  function phraseForHeading(value) {
    const heading = Math.max(0, Math.min(360, Math.round(Number(value) || 0)));
    return String(heading).padStart(3, '0').split('').map(digit => AVIATION_DIGITS[Number(digit)]).join(' ');
  }

  function phraseForDigits(value) {
    return String(value || '').replace(/\D/g, '').split('')
      .map(digit => AVIATION_DIGITS[Number(digit)]).join(' ');
  }

  function phraseForCardinal(value) {
    const number = Math.round(Number(value));
    if (!Number.isInteger(number) || number < 0 || number > 999) return '';
    const small = [
      'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
      'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen',
      'eighteen', 'nineteen'
    ];
    const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
    if (number < 20) return small[number];
    if (number < 100) return `${tens[Math.floor(number / 10)]}${number % 10 ? ` ${small[number % 10]}` : ''}`;
    const remainder = number % 100;
    return `${small[Math.floor(number / 100)]} hundred${remainder ? ` ${phraseForCardinal(remainder)}` : ''}`;
  }

  function callsignVariants(value, options) {
    const callsign = String(value?.callsign || value || '').trim().toLowerCase().replace(/\s+/g, ' ');
    if (!callsign) return [];
    const variants = new Set([callsign]);
    const numeric = callsign.match(/^(.*?)(\d{1,3})$/);
    if (numeric) {
      const prefix = numeric[1].trim();
      const cardinal = phraseForCardinal(Number(numeric[2]));
      if (cardinal) variants.add(`${prefix ? `${prefix} ` : ''}${cardinal}`);
      if (options?.includeDigitWords) {
        const digits = phraseForDigits(numeric[2]);
        if (digits) variants.add(`${prefix ? `${prefix} ` : ''}${digits}`);
      }
    }
    return [...variants];
  }

  function plainDigitCallsignVariant(value) {
    const callsign = String(value?.callsign || value || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const numeric = callsign.match(/^(\d{1,3})$/);
    if (!numeric) return '';
    const digits = phraseForDigits(numeric[1])
      .replace(/\btree\b/g, 'three').replace(/\bfife\b/g, 'five').replace(/\bniner\b/g, 'nine');
    return digits;
  }

  function callsignDesignator(value) {
    const callsign = String(value?.callsign || value || '').trim().toLowerCase().replace(/\s+/g, ' ');
    return callsign.replace(/\s+\d{1,3}$/, '') || callsign;
  }

  function addPhrases(target, phrases) {
    phrases.forEach(phrase => {
      const normalized = String(phrase || '').trim().replace(/\s+/g, ' ').toLowerCase();
      if (normalized) target.add(normalized);
    });
  }

  function staticGrammarPhrases() {
    if (staticGrammar) return staticGrammar;
    const phrases = new Set();
    addPhrases(phrases, STATIC_COMMANDS);

    staticGrammar = Object.freeze([...phrases]);
    return staticGrammar;
  }

  function grammarScreen(context, callsigns) {
    const requested = String(context?.screen || context?.scope || context?.page || '').trim().toLowerCase();
    if (requested.includes('tactical')) {
      if (requested.includes('analysis')) return 'tactical:analysis';
      if (requested.includes('setup')) return 'tactical:setup';
      return 'tactical:console';
    }
    if (requested.includes('single')) {
      if (requested.includes('analysis')) return 'single:analysis';
      if (requested.includes('setup')) return 'single:setup';
      return 'single:console';
    }
    if (requested.includes('entry')) return 'entry';
    return callsigns.length ? 'tactical:console' : 'single:console';
  }

  function grammarScope(screen) {
    return screen.startsWith('tactical:') ? 'tactical' : 'single';
  }

  function isExerciseScreen(screen) {
    return screen === 'single:console' || screen === 'tactical:console';
  }

  function headingAliases(rawCallsign, allCallsigns, compactMode) {
    const designator = callsignDesignator(rawCallsign);
    const designatorCount = allCallsigns.filter(candidate => callsignDesignator(candidate) === designator).length;
    const numericOnly = /^\d{3}$/.test(String(rawCallsign?.callsign || rawCallsign || '').trim());
    // A unique designator is the concise RT form the parser accepts. When two aircraft share
    // one designator, grammar phrases must carry a complete callsign so routing stays exact.
    if (designatorCount === 1 && !numericOnly) return [designator];
    const preserveLeadingZeros = /\s0\d{1,2}$/.test(String(rawCallsign?.callsign || rawCallsign || ''));
    const variants = callsignVariants(rawCallsign, {
      includeDigitWords: numericOnly || compactMode === 'digits' || Boolean(compactMode && preserveLeadingZeros)
    });
    return compactMode ? variants.slice(-1) : variants;
  }

  function addSingleExerciseHeadings(phrases) {
    for (let heading = 0; heading <= 360; heading += 1) {
      const spoken = phraseForHeading(heading);
      addPhrases(phrases, [
        `turn left heading ${spoken}`, `turn right heading ${spoken}`,
        `turn left ${spoken}`, `turn right ${spoken}`,
        `continue ${spoken}`
      ]);
    }
  }

  function addTacticalExerciseHeadings(phrases, callsigns) {
    const aliases = callsigns.flatMap(rawCallsign => headingAliases(rawCallsign, callsigns));
    aliases.forEach(callsign => {
      addPhrases(phrases, [`${callsign} turn left now`, `${callsign} turn right now`, `${callsign} stop turn now`]);
    });
    // Keep the two Normal turn phrasings together. If expanded callsign aliases exceed
    // Android's limits, use one complete spoken callsign per shared designator instead.
    // Digit words provide a shorter fallback for long cardinal suffixes such as 999.
    const hasStandaloneNumeric = callsigns.some(callsign => /^\d{3}$/.test(String(callsign || '').trim()));
    const compactModes = hasStandaloneNumeric ? [null, 'digits', 'cardinal'] : [null, 'cardinal', 'digits'];
    for (const compactMode of compactModes) {
      const candidate = new Set(phrases);
      const headingCallsigns = callsigns.flatMap(rawCallsign => headingAliases(rawCallsign, callsigns, compactMode));
      headingCallsigns.forEach(callsign => {
        for (let heading = 0; heading <= 360; heading += 1) {
          const spoken = phraseForHeading(heading);
          addPhrases(candidate, [
            `${callsign} turn left ${spoken}`, `${callsign} turn right ${spoken}`,
            `${callsign} turn left heading ${spoken}`, `${callsign} turn right heading ${spoken}`,
            `${callsign} continue ${spoken}`
          ]);
        }
        addPhrases(candidate, [`${callsign} turn left now`, `${callsign} turn right now`, `${callsign} stop turn now`]);
      });
      if (withinAndroidGrammarLimits([...candidate])) {
        addPhrases(phrases, [...candidate]);
        return;
      }
    }
  }

  function withinAndroidGrammarLimits(grammar) {
    return grammar.length <= MAX_ANDROID_GRAMMAR_PHRASES
      && JSON.stringify(grammar).length <= MAX_ANDROID_GRAMMAR_BYTES;
  }

  function safeFallbackGrammar() {
    const fallback = new Set(staticGrammarPhrases());
    fallback.add('[unk]');
    return [...fallback];
  }

  function grammarProcedure(context) {
    const requested = String(context?.procedure || context?.mode || '').trim().toLowerCase();
    return requested === 'us' || requested.includes('u/s') || requested.includes('unserviceable')
      ? 'us' : 'normal';
  }

  function recognitionPlanContext(context) {
    const callsigns = (Array.isArray(context?.callsigns) ? context.callsigns : [])
      .map(raw => String(raw?.callsign || raw || '').trim().toLowerCase())
      .filter(Boolean);
    const screen = grammarScreen(context, callsigns);
    const scope = grammarScope(screen);
    const procedure = grammarProcedure(context);
    // Callsigns only alter an exercise grammar. Keeping them out of every other
    // cache key avoids rebuilding a large grammar while a user edits setup fields.
    const activeCallsigns = isExerciseScreen(screen) ? callsigns : [];
    return { screen, scope, procedure, callsigns: activeCallsigns,
      cacheKey: [screen, procedure, ...activeCallsigns].join('\u0000') };
  }

  function buildGrammar(context) {
    const details = recognitionPlanContext(context);
    const { screen, scope, procedure, callsigns } = details;
    const procedureExamples = [];

    // Keep the recognizer's local bias aligned to the visible console.  U/S
    // Compass has no heading display/control, so do not spend recognition
    // budget on an unavailable report-heading call.
    const phrases = new Set(staticGrammarPhrases().filter(phrase => !(
      isExerciseScreen(screen) && procedure === 'us' && /^report heading$/.test(phrase)
    )));

    if (isExerciseScreen(screen)) callsigns.forEach(rawCallsign => {
      const variants = callsignVariants(rawCallsign, { includeDigitWords: true });
      const plainDigits = plainDigitCallsignVariant(rawCallsign);
      if (plainDigits) variants.push(plainDigits);
      if (scope === 'single') variants.push(callsignDesignator(rawCallsign));
      new Set(variants).forEach(callsign => {
        const transmitPhrases = [
          'transmit df', 'transmit for df', 'transmit d f', 'transmit for d f',
          'transmit direction finding', 'transmit for direction finding',
          'send df', 'send for df', 'send d f', 'send for d f', 'send direction finding', 'send for direction finding'
        ];
        addPhrases(phrases, [
          `select aircraft ${callsign}`, `transmit aircraft ${callsign}`,
          `transmit qdm ${callsign}`, `transmit qte ${callsign}`,
          ...(procedure === 'normal' ? [`report heading ${callsign}`] : []), `report distance ${callsign}`,
          ...(scope === 'single' ? [
            ...(procedure === 'normal' ? [`${callsign} report heading`] : []), `${callsign} report distance`,
            `${callsign} turn left now`, `${callsign} turn right now`, `${callsign} stop turn now`] : []),
          `select formation leader ${callsign}`, `select formation member ${callsign}`,
          `stop following leader ${callsign}`, `focus aircraft ${callsign}`,
          ...transmitPhrases.flatMap(phrase => [`${phrase} ${callsign}`, `${callsign} ${phrase}`])
        ]);
      });
    });

    // Vosk uses these examples as a language-model bias, not an exact whitelist.
    // Unknown output and whole-message intent must still be checked by the parser.
    phrases.add('[unk]');
    if (isExerciseScreen(screen)) {
      addPhrases(phrases, ['orbit left', 'orbit right', 'left hand orbit', 'right hand orbit', 'continue orbit', 'resume normal']);
    }
    if (isExerciseScreen(screen) && procedure === 'normal') {
      // Vosk's compositional language model already contains all heading digits.
      // Reserve the new word-order/callsign transitions before optional aliases
      // consume the budget; the parser validates every resulting 000–360 value.
      const prefixes = scope === 'single' ? [''] : [];
      callsigns.forEach(callsign => headingAliases(callsign, callsigns, 'digits').forEach(alias => prefixes.push(`${alias} `)));
      prefixes.forEach(prefix => addPhrases(phrases, [
        `${prefix}report heading passing tree two fife`,
        `${prefix}report passing heading zero niner zero`,
        `${prefix}report passing two four zero`
      ]));
    }
    if (isExerciseScreen(screen)) {
      // These examples are added within the remaining native grammar budget.
      // They are language transitions, never authorization.
      const examples = [
        'descend to altitude one two thousand feet', 'climb to altitude one five thousand feet report reaching',
        'descend to height two thousand feet', 'climb flight level one eight zero',
        'maintain altitude nine thousand feet', 'stop descent', 'stop climb',
        'report altitude', 'report height', 'report flight level', 'report level',
        'report passing altitude eight thousand feet', 'report reaching',
        'qnh one zero one tree', 'qfe niner niner eight', 'set standard pressure',
        'report pressure', 'squawk seven zero zero zero', 'report squawk',
        'runway in use two tree left', 'runway in use zero six right',
        'surface wind two three zero degrees at ten knots gusting twenty knots',
        'temperature minus five degrees', 'dew point minus one degrees',
        'visibility five kilometres', 'cloud broken two thousand feet', 'trend no change',
        'frequency one two one decimal five', 'report runway visual', 'report aerodrome visual',
        'stand by to commence descent', 'vertical rate one thousand feet per minute',
        'correction', 'negative', 'if', 'unless', 'do not', 'cancel'
      ];
      procedureExamples.push(...examples);
      callsigns.forEach(callsign => headingAliases(callsign, callsigns, 'digits').forEach(alias =>
        procedureExamples.push(...examples.map(phrase => `${alias} ${phrase}`))));
    }
    // Add headings after the other commands so the tactical alias budget accounts for
    // the entire grammar. They are relevant only during a Normal QGH exercise.
    if (isExerciseScreen(screen) && procedure === 'normal') {
      if (scope === 'tactical') addTacticalExerciseHeadings(phrases, callsigns);
      else {
        addSingleExerciseHeadings(phrases);
        if (callsigns.length) {
          addTacticalExerciseHeadings(phrases, callsigns);
          // Add the full digit-spoken callsign as well as the concise designator,
          // without letting longer custom callsigns exhaust the offline grammar budget.
          for (const full of callsignVariants(callsigns[0], { includeDigitWords: true }).reverse()) {
            const candidate = new Set(phrases);
            for (let heading = 0; heading <= 360; heading += 1) {
              const spoken = phraseForHeading(heading);
              addPhrases(candidate, [`${full} turn left ${spoken}`, `${full} turn right ${spoken}`,
                `${full} turn left heading ${spoken}`, `${full} turn right heading ${spoken}`, `${full} continue ${spoken}`]);
            }
            if (withinAndroidGrammarLimits([...candidate])) addPhrases(phrases, [...candidate]);
          }
        }
      }
    }
    if (isExerciseScreen(screen)) {
      const radio = root.QGHRadioSession || (typeof module === 'object' && module.exports ? require('./radio-session.js') : null);
      const examples = (radio?.GRAMMAR_EXAMPLES || []).filter(phrase => (
        procedure !== 'us' || !/\b(?:heading|passing)\b/i.test(phrase)
      ));
      const additional = [...procedureExamples, ...examples];
      callsigns.forEach(callsign => headingAliases(callsign, callsigns, 'digits').forEach(alias =>
        additional.unshift(...['orbit left', 'orbit right', 'left hand orbit', 'right hand orbit', 'continue orbit', 'continue', 'resume normal'].map(phrase => `${alias} ${phrase}`))));
      callsigns.forEach(callsign => headingAliases(callsign, callsigns).forEach(alias =>
        additional.push(...examples.map(phrase => `${alias} ${phrase}`))));
      // Flight-control phrases retain priority if unusually long callsigns fill
      // the native bridge budget. Never replace working heading commands with RT.
      let grammarLength = JSON.stringify([...phrases]).length;
      for (const phrase of additional) {
        const nextLength = grammarLength + JSON.stringify(phrase).length + (phrases.size ? 1 : 0);
        if (!phrases.has(phrase) && phrases.size < MAX_ANDROID_GRAMMAR_PHRASES && nextLength < MAX_ANDROID_GRAMMAR_BYTES) {
          phrases.add(phrase);
          grammarLength = nextLength;
        }
      }
    }
    const grammar = [...phrases];
    // Android rejects oversize JSON grammars by replacing them with [unk]. A conservative
    // fallback keeps core on-device commands available instead of silently disabling voice.
    return Object.freeze(withinAndroidGrammarLimits(grammar) ? grammar : safeFallbackGrammar());
  }

  function cacheRecognitionPlan(details, grammar) {
    const plan = Object.freeze({
      screen: details.screen,
      scope: details.scope,
      procedure: details.procedure,
      grammar,
      grammarJson: JSON.stringify(grammar)
    });
    recognitionPlanCache.set(details.cacheKey, plan);
    if (recognitionPlanCache.size > MAX_RECOGNITION_PLANS) {
      const oldestKey = recognitionPlanCache.keys().next().value;
      recognitionPlanCache.delete(oldestKey);
    }
    return plan;
  }

  function buildQghGrammar(context) {
    return buildRecognitionPlan(context).grammar;
  }

  // A small offline model is substantially more dependable with an RT command grammar than
  // with unrestricted dictation. The semantic parser still handles the accepted wording,
  // while this grammar contains the operational variants that give Vosk a reliable target.
  function buildRecognitionPlan(context) {
    const details = recognitionPlanContext(context);
    const cached = recognitionPlanCache.get(details.cacheKey);
    if (cached) return cached;
    return cacheRecognitionPlan(details, buildGrammar(context));
  }

  function supportsOfflineVoice() {
    const AudioContext = root.AudioContext || root.webkitAudioContext;
    return Boolean(
      (hasLibrary() || root.document?.createElement)
      && root.navigator?.mediaDevices?.getUserMedia
      && typeof AudioContext === 'function'
      && typeof root.Worker === 'function'
    );
  }

  function hasLibrary() {
    return typeof root.Vosk?.createModel === 'function';
  }

  async function loadLibrary() {
    if (hasLibrary()) return;
    libraryPromise ??= new Promise((resolve, reject) => {
      const script = root.document.createElement('script');
      script.src = assetUrl(LIBRARY_FILE);
      script.addEventListener('load', () => {
        if (hasLibrary()) resolve();
        else reject(new Error('offline speech engine could not start'));
      }, { once: true });
      script.addEventListener('error', () => reject(new Error('offline speech engine could not load')), { once: true });
      root.document.head.append(script);
    }).catch(error => {
      libraryPromise = null;
      throw error;
    });
    await libraryPromise;
  }

  function canCacheArchive() {
    const protocol = root.location?.protocol || '';
    return (protocol === 'https:' || protocol === 'http:')
      && typeof root.caches?.open === 'function'
      && typeof root.fetch === 'function';
  }

  async function cacheArchive(onProgress) {
    if (!canCacheArchive()) return false;
    const url = modelUrl();
    const request = new Request(url, { credentials: 'same-origin' });
    const cache = await root.caches.open(MODEL_CACHE);
    if (await cache.match(request)) {
      onProgress?.({ phase: 'cached', loaded: MODEL_SIZE_BYTES, total: MODEL_SIZE_BYTES });
      return true;
    }

    const response = await root.fetch(request, { cache: 'no-store', credentials: 'same-origin' });
    if (!response.ok || !response.body) throw new Error('offline voice pack could not be downloaded');
    const total = Number(response.headers.get('content-length')) || MODEL_SIZE_BYTES;
    const reader = response.body.getReader();
    const chunks = [];
    let loaded = 0;
    try {
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        loaded += part.value.byteLength;
        if (loaded > MODEL_SIZE_BYTES) throw new Error('offline voice pack size mismatch');
        chunks.push(part.value);
        onProgress?.({ phase: 'downloading', loaded, total });
      }
    } catch (error) {
      await reader.cancel().catch(() => {});
      throw error;
    } finally {
      reader.releaseLock();
    }
    if (loaded !== MODEL_SIZE_BYTES) throw new Error('offline voice pack download incomplete');
    const headers = new Headers(response.headers);
    headers.delete('content-encoding');
    headers.set('content-type', 'application/gzip');
    headers.set('content-length', String(loaded));
    await cache.put(request, new Response(new Blob(chunks, { type: 'application/gzip' }), { headers }));
    onProgress?.({ phase: 'cached', loaded: total, total });
    return true;
  }

  async function cacheLibrary() {
    const cache = await root.caches.open(MODEL_CACHE);
    const request = new Request(assetUrl(LIBRARY_FILE), { credentials: 'same-origin' });
    if (await cache.match(request)) return;
    const response = await root.fetch(request, { cache: 'no-store' });
    if (!response.ok) throw new Error('offline speech engine could not be downloaded');
    await cache.put(request, response);
  }

  async function downloadOfflineVoicePack(onProgress) {
    if (!canCacheArchive()) return false;
    await cacheLibrary();
    return cacheArchive(onProgress);
  }

  async function hasCachedArchive() {
    if (!canCacheArchive()) return false;
    try {
      if (root.caches.has && !await root.caches.has(MODEL_CACHE)) return false;
      const cache = await root.caches.open(MODEL_CACHE);
      const request = new Request(modelUrl(), { credentials: 'same-origin' });
      return Boolean(await cache.match(request)
        && await cache.match(assetUrl(LIBRARY_FILE)));
    } catch {
      return false;
    }
  }

  function captureBlockSize(sampleRate) {
    // ScriptProcessor accepts powers of two. Bound the last buffered syllable
    // on both speech-rate microphones and 44.1/48 kHz desktop devices.
    return 2 ** Math.max(8, Math.min(14, Math.floor(Math.log2(sampleRate * MAX_CAPTURE_BLOCK_SECONDS))));
  }

  function uncertainSegment(text, words) {
    return /\[unk\]/i.test(text) || (Array.isArray(words) &&
      words.some(word => Number.isFinite(word.conf) && word.conf < MIN_WORD_CONFIDENCE));
  }

  class OfflineVoiceSession {
    constructor(options) {
      this.options = options || {};
      this.model = null;
      this.modelPromise = null;
      this.stream = null;
      this.audioContext = null;
      this.source = null;
      this.speechFilter = null;
      this.processor = null;
      this.silentGain = null;
      this.recognizer = null;
      this.listening = false;
      this.ending = false;
      this.ended = false;
      this.finalizeTimer = null;
      this.tailTimer = null;
      this.audioUnlockPromise = null;
      this.audioReleaseTasks = new Set();
      this.closedAudioContexts = new WeakSet();
      this.callbacks = null;
      this.awaitingFinalResult = false;
      this.hasFinalResult = false;
      this.noResultReported = false;
    }

    isReady() { return Boolean(this.model); }
    isFinalizing() { return Boolean(this.listening && this.ending); }

    // An uncancellable getUserMedia request can outlive its input context.
    // Wait for its late track to be stopped as well as every context closure.
    async whenAudioReleased() {
      while (this.audioReleaseTasks.size) await Promise.all([...this.audioReleaseTasks]);
    }

    async prepare(onProgress) {
      if (this.model) return this.model;
      if (this.modelPromise) return this.modelPromise;
      if (!supportsOfflineVoice()) throw new Error('offline voice is not supported in this runtime');
      const task = (async () => {
        onProgress?.({ phase: 'preparing', loaded: 0, total: MODEL_SIZE_BYTES });
        if (root.navigator?.serviceWorker?.controller) await downloadOfflineVoicePack(onProgress);
        else await cacheArchive(onProgress);
        await loadLibrary();
        this.model = await root.Vosk.createModel(modelUrl());
        onProgress?.({ phase: 'ready', loaded: MODEL_SIZE_BYTES, total: MODEL_SIZE_BYTES });
        return this.model;
      })();
      this.modelPromise = task;
      try { return await task; } finally { if (this.modelPromise === task) this.modelPromise = null; }
    }

    // This is intentionally synchronous up to the `resume()` call. Browser user
    // activation can expire while an async microphone permission prompt is open;
    // priming from the PTT event keeps the audio processing graph eligible to run.
    primeAudio() {
      if (this.audioContext) return this.audioUnlockPromise || Promise.resolve(this.audioContext);
      const AudioContext = root.AudioContext || root.webkitAudioContext;
      if (typeof AudioContext !== 'function') return Promise.reject(new Error('audio context is unavailable'));

      let audioContext;
      try {
        audioContext = new AudioContext({ latencyHint: 'interactive' });
      } catch (error) {
        return Promise.reject(error);
      }
      this.audioContext = audioContext;

      let resume;
      try {
        resume = audioContext.resume?.();
      } catch (error) {
        resume = Promise.reject(error);
      }
      this.audioUnlockPromise = Promise.resolve(resume).then(() => {
        if (audioContext.state && audioContext.state !== 'running') {
          throw new Error('audio context is suspended');
        }
        return audioContext;
      }).catch(error => {
        this.discardAudioContext(audioContext);
        throw error;
      });
      return this.audioUnlockPromise;
    }

    discardAudioContext(audioContext) {
      if (!audioContext) return;
      if (this.audioContext === audioContext) {
        this.audioContext = null;
        this.audioUnlockPromise = null;
      }
      if (this.closedAudioContexts.has(audioContext)) return;
      this.closedAudioContexts.add(audioContext);
      try {
        const closed = audioContext.close?.();
        const released = Promise.resolve(closed).catch(() => {}).then(() => {
          this.audioReleaseTasks.delete(released);
        });
        this.audioReleaseTasks.add(released);
      } catch { /* Best effort cleanup for a blocked context. */ }
    }

    // A PTT gesture primes audio before model readiness is known. If startup is abandoned
    // before capture begins, release that user-activated context immediately.
    releasePrimedAudio() {
      if (this.listening || this.ending || !this.audioContext) return false;
      this.discardAudioContext(this.audioContext);
      return true;
    }

    async start(options) {
      // PTT can be pressed again before a slow worker posts the previous final result.
      // Retire that stale result without sending its lifecycle callbacks into the new press.
      const replacedPendingFinalResult = this.replacePendingFinalResult();
      if (this.listening) return Object.freeze({ started: true, replacedPendingFinalResult });
      const settings = options || {};
      let audioContext;
      try {
        audioContext = await this.primeAudio();
      } catch (error) {
        this.discardAudioContext(this.audioContext);
        settings.onError?.('audio-suspended');
        throw error;
      }

      let model;
      try {
        model = await this.prepare(settings.onProgress);
      } catch (error) {
        this.discardAudioContext(audioContext);
        throw error;
      }
      if (this.audioContext !== audioContext) return Object.freeze({ started: false, replacedPendingFinalResult });

      let stream;
      let releaseAcquisition;
      const acquisition = new Promise(resolve => { releaseAcquisition = resolve; });
      this.audioReleaseTasks.add(acquisition);
      try {
        const microphoneId = root.ATSSuiteSettings?.getAudio()?.microphoneId;
        const audioConstraints = { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 };
        if (microphoneId) audioConstraints.deviceId = { ideal: microphoneId };
        stream = await root.navigator.mediaDevices.getUserMedia({
          audio: audioConstraints,
          video: false
        });
        if (this.audioContext !== audioContext) {
          stream.getTracks().forEach(track => track.stop());
          return Object.freeze({ started: false, replacedPendingFinalResult });
        }
      } catch (error) {
        this.discardAudioContext(audioContext);
        settings.onError?.(error?.name === 'NotAllowedError' ? 'not-allowed' : 'unavailable');
        throw error;
      } finally {
        this.audioReleaseTasks.delete(acquisition);
        releaseAcquisition();
      }

      const grammar = Array.isArray(settings.grammar) && settings.grammar.length
        ? settings.grammarJson || JSON.stringify(settings.grammar)
        : undefined;
      let recognizer;
      try {
        recognizer = new model.KaldiRecognizer(audioContext.sampleRate, grammar);
        recognizer.setWords(true);
      } catch (error) {
        recognizer?.remove();
        stream.getTracks().forEach(track => track.stop());
        this.discardAudioContext(audioContext);
        settings.onError?.('unavailable');
        throw error;
      }

      this.stream = stream;
      this.audioContext = audioContext;
      this.recognizer = recognizer;
      this.listening = true;
      this.ending = false;
      this.ended = false;
      this.callbacks = settings;
      this.awaitingFinalResult = false;
      this.hasFinalResult = false;
      this.noResultReported = false;
      // Vosk answers every submitted audio chunk (partial or result), then
      // answers retrieveFinalResult with another result of the same shape.
      let unansweredChunks = 0;
      recognizer.on('result', message => {
        // A late worker message from a retired recognizer must never affect a
        // subsequent PTT press on the same session object.
        if (this.recognizer !== recognizer) return;
        const shouldFinish = this.awaitingFinalResult && unansweredChunks === 0;
        if (unansweredChunks > 0) unansweredChunks--;
        try {
          const transcript = typeof message?.result?.text === 'string' ? message.result.text.trim() : '';
          if (uncertainSegment(transcript, message?.result?.result)) {
            settings.onUnrecognizedSegment?.();
          } else if (transcript) {
            this.hasFinalResult = true;
            settings.onResult?.(transcript);
          } else if (shouldFinish) {
            this.reportNoResult();
          }
        } finally {
          // `retrieveFinalResult()` delivers through this same event channel.
          // Do not remove the recognizer before the worker has posted it.
          if (shouldFinish) this.finish({ finalDrained: true });
        }
      });
      recognizer.on('partialresult', message => {
        if (this.recognizer !== recognizer) return;
        if (unansweredChunks > 0) unansweredChunks--;
        if (!this.ending) settings.onPartial?.(String(message?.result?.partial || '').trim());
      });
      recognizer.on('error', () => {
        if (this.recognizer !== recognizer) return;
        settings.onError?.('unavailable');
        this.finish();
      });

      const source = audioContext.createMediaStreamSource(stream);
      const processor = audioContext.createScriptProcessor(captureBlockSize(audioContext.sampleRate), 1, 1);
      const speechFilter = audioContext.createBiquadFilter();
      speechFilter.type = 'highpass';
      speechFilter.frequency.value = 75;
      speechFilter.Q.value = Math.SQRT1_2;
      const silentGain = audioContext.createGain();
      silentGain.gain.value = 0;
      processor.onaudioprocess = event => {
        if (!this.listening || this.awaitingFinalResult || this.recognizer !== recognizer) return;
        try {
          unansweredChunks++;
          recognizer.acceptWaveform(event.inputBuffer);
          if (this.ending) this.drainRecognizer();
        } catch {
          settings.onError?.('unavailable');
          this.finish();
        }
      };
      source.connect(speechFilter);
      speechFilter.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(audioContext.destination);
      this.source = source;
      this.speechFilter = speechFilter;
      this.processor = processor;
      this.silentGain = silentGain;
      stream.getTracks().forEach(track => track.addEventListener?.('ended', () => {
        if (this.recognizer === recognizer) this.finish();
      }, { once: true }));
      settings.onStarted?.();
      return Object.freeze({ started: true, replacedPendingFinalResult });
    }

    reportNoResult() {
      if (this.noResultReported || this.hasFinalResult) return;
      this.noResultReported = true;
      try { this.callbacks?.onNoResult?.(); } catch { /* A status update must not block cleanup. */ }
    }

    disconnectAudioInput() {
      try { this.processor?.disconnect(); } catch { /* Best effort. */ }
      try { this.speechFilter?.disconnect(); } catch { /* Best effort. */ }
      try { this.source?.disconnect(); } catch { /* Best effort. */ }
      try { this.silentGain?.disconnect(); } catch { /* Best effort. */ }
    }

    finish(options) {
      if (this.ended) return;
      const suppressCallbacks = Boolean(options?.suppressCallbacks);
      this.ended = true;
      if (this.awaitingFinalResult && !suppressCallbacks) this.reportNoResult();
      this.listening = false;
      this.ending = false;
      this.awaitingFinalResult = false;
      root.clearTimeout(this.finalizeTimer);
      root.clearTimeout(this.tailTimer);
      this.finalizeTimer = null;
      this.tailTimer = null;
      this.disconnectAudioInput();
      this.stream?.getTracks().forEach(track => track.stop());
      try { this.recognizer?.remove(); } catch { /* The worker may already be gone. */ }
      const context = this.audioContext;
      this.stream = null;
      this.source = null;
      this.speechFilter = null;
      this.processor = null;
      this.silentGain = null;
      this.recognizer = null;
      this.audioContext = null;
      this.audioUnlockPromise = null;
      this.callbacks = null;
      this.discardAudioContext(context);
      if (!suppressCallbacks) this.options.onEnded?.({ finalDrained: options?.finalDrained === true });
    }

    stop(options) {
      const cancel = Boolean(options?.cancel);
      if (this.ending) {
        if (cancel) {
          this.awaitingFinalResult = false;
          this.finish();
        }
        return;
      }
      if (!this.listening) return;
      this.ending = true;
      this.stream?.getTracks().forEach(track => track.stop());
      if (cancel) {
        this.finish();
        return;
      }
      // A stopped track supplies silence, but its last pre-release samples may
      // still be queued in Web Audio. Forward that block before asking Vosk for
      // the final text. Some devices stop callbacks immediately when tracks end.
      const recognizer = this.recognizer;
      const tailWait = Math.ceil(2000 * this.processor.bufferSize / this.audioContext.sampleRate) + 16;
      this.tailTimer = root.setTimeout(() => {
        if (this.recognizer === recognizer) this.drainRecognizer();
      }, tailWait);
    }

    drainRecognizer() {
      if (!this.ending || this.awaitingFinalResult) return;
      root.clearTimeout(this.tailTimer);
      this.tailTimer = null;
      this.disconnectAudioInput();
      this.awaitingFinalResult = true;
      this.finalizeTimer = root.setTimeout(() => this.finish(), FINAL_RESULT_TIMEOUT_MS);
      try { this.recognizer.retrieveFinalResult(); } catch { this.finish(); }
    }

    cancel() {
      if (this.listening || this.ending) this.stop({ cancel: true });
      else this.discardAudioContext(this.audioContext);
    }

    replacePendingFinalResult() {
      if (!this.isFinalizing()) return false;
      this.finish({ suppressCallbacks: true });
      return true;
    }
  }

  function create(options) { return new OfflineVoiceSession(options); }

  return Object.freeze({
    MODEL_FILE,
    MODEL_SIZE_BYTES,
    MODEL_CACHE,
    supportsOfflineVoice,
    hasCachedArchive,
    downloadOfflineVoicePack,
    buildRecognitionPlan,
    buildQghGrammar,
    create
  });
});
