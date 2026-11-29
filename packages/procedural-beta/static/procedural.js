/*
The contents of this file are subject to the Common Public Attribution License Version 1.0 (the "License"); you may not use this file except in compliance with the License. You may obtain a copy of the License at https://opensource.org/license/cpal_1-0. The License is based on the Mozilla Public License Version 1.1 but Sections 14 and 15 have been added to cover use of software over a computer network and provide for limited attribution for the Original Developer. In addition, Exhibit A has been modified to be consistent with Exhibit B.
Software distributed under the License is distributed on an "AS IS" basis, WITHOUT WARRANTY OF ANY KIND, either express or implied. See the License for the specific language governing rights and limitations under the License.
The Original Code is ATS SIM BOX.
The Original Developer is the Initial Developer.
The Initial Developer of the Original Code is Balaram Reddy. All portions of the code written by Balaram Reddy are Copyright (c) 2026 Balaram Reddy. All Rights Reserved.
Contributor(s): None designated in this initial notice.
No alternative licence is designated for this CPAL version. Historical MIT releases retain the permissions described in COPYRIGHT.md.
*/

import { createMapWorkshop } from './map-workshop.js';
import { alignmentBriefing } from './chart-calibration.js';
import { createAircraftGestures, nearestAircraft, bindMiddleMouseStop } from './scope-interaction.js';
import { createRadarSweep } from './radar-sweep.js';
import { recordTrail, trailDots, trailSpacing } from './scope-history.js';
import { createTrafficReview } from './traffic-review.js';
import { createStudentPlotting } from './student-plotting.js';
import './workspace-shell.js';
import './meeting-room.js';
import { createTrafficSetup } from './traffic-setup.js';
import { createChartWorkshop, drawAreas, routeWindowOpen } from './chart-workshop.js';
import { visibleSegment, reserveLabel, fitNavigation, approachReference } from './scope-navigation.js';
import { resolveRouteFixIds } from './aip-navigation.js';
import { drawRouteChart, routePointLabels } from './route-chart.js';
import { createExerciseSetupArchive } from './exercise-setup-archive.js';
const $ = (id) => document.getElementById(id);
const field = (form, name) => $(form).elements.namedItem(name);
const val = (form, name) => field(form, name).value.trim();
const num = (form, name) => Number(val(form, name));
const text = (id, value) => { $(id).textContent = String(value ?? ''); };
const norm = (v) => (v % 360 + 360) % 360;
const sizeDeskToViewport = () => document.documentElement.style.setProperty('--usable-height', `${window.visualViewport?.height || window.innerHeight || 700}px`);
window.visualViewport?.addEventListener('resize', sizeDeskToViewport);
window.addEventListener('resize', sizeDeskToViewport);
sizeDeskToViewport();
const pad = (v) => String(Math.round(norm(v)) % 360).padStart(3, '0');
const clock = (n) => {
    const total = Math.max(0, Math.floor(Number(n) || 0));
    return `${String(Math.floor(total / 3600)).padStart(2, '0')}:${String(Math.floor(total / 60) % 60).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};
const elapsed = (n) => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`;
const make = (tag, content, className) => {
    const e = document.createElement(tag);
    if (content)
        e.textContent = content;
    if (className)
        e.className = className;
    return e;
};
const key = 'qgh-procedural-browser-session-v1';
const controllerInvitation = new URLSearchParams(location.search).get('position') === 'student';
function focusControllerEntry() {
    const target = matchMedia('(max-width: 700px)').matches ? $('controller-entry-title') : $('student-name');
    (target || $('student-name')).focus();
}
if (controllerInvitation) {
    const entry = $('entry'), card = $('controller-entry');
    entry.classList.add('controller-invitation');
    entry.setAttribute('aria-labelledby', 'controller-entry-title');
    const title = make('h1', 'Join the Procedural exercise');
    title.id = 'controller-entry-title';
    title.tabIndex = -1;
    card.querySelector('h2').replaceWith(title);
    title.after($('return-desk'));
    const settings = make('details', undefined, 'invite-connection');
    const connectionLabel = make('summary');
    const showConnection = () => { connectionLabel.textContent = $('session-mode').value === 'online' ? 'Connection · Online room' : 'Connection · This device'; };
    settings.append(connectionLabel, entry.querySelector('.session-connection'));
    card.append(settings);
    $('session-mode').addEventListener('change', showConnection);
    showConnection();
}
let stage = 'entry';
let room = null;
let drawerReturn = null;
let session = null, view = null, selected = '', generation = 0, pollTimer = 0, loginBusy = false, commandBusy = false;
let loginGeneration = 0;
let exerciseConnectionAvailable = false;
let controllerMic = null, voiceModeBusy = false;
function voiceContext() {
    const enabled = session?.role === 'student' && stage === 'desk' && room?.status === 'ready';
    return { enabled, running: enabled && exerciseConnectionAvailable && !!view?.running && !view.terminated && !!view.controllerVoice?.runKey,
        mode: view?.controllerVoice?.automatic ? 'automatic' : 'human',
        callsigns: (view?.roster || []).filter(a => a.status !== 'scheduled').map(a => a.callsign),
        exerciseId: view?.exerciseId || '', runKey: view?.controllerVoice?.runKey || '' };
}
async function deliverSpokenCall({transcript, requestId, modelIntent}) {
    const context = voiceContext();
    if (!context.running) return false;
    const heading = globalThis.ATSControllerVoice?.interpretHeading(transcript, context.callsigns);
    const addressed = heading || globalThis.ATSControllerVoice?.interpretRequest?.(transcript, context.callsigns, modelIntent)
        || globalThis.ATSControllerVoice?.interpretClearance?.(transcript, context.callsigns);
    const target = view.roster.find(a => a.callsign === addressed?.callsign) || view.roster.find(a => a.id === selected);
    if (!target) throw new Error('Select the aircraft before transmitting.');
    const result = await command('controller-call', {text:transcript, source:'voice', candidateIntent:modelIntent, runKey:context.runKey,
        issuedAt:view.controllerVoice.issuedAt}, target.id, context.exerciseId, requestId);
    controllerMic?.acknowledge({requestId, text:result.voiceOutcome || 'Call delivered to the instructor.'});
    return true;
}
function refreshControllerVoice() {
    const container = $('procedural-controller-voice');
    const isController = session?.role === 'student';
    container.hidden = !isController;
    const onScope = isController && ($('work-panel').hidden || $('tab-strip').hidden);
    const scopeSlot = $('scope-voice-slot');
    scopeSlot.hidden = !onScope;
    const slot = onScope ? scopeSlot : $('calls-voice-slot');
    if (container.parentElement !== slot) slot.append(container);
    if (isController && !controllerMic) {
        controllerMic = globalThis.SuiteControllerVoice?.mount(container, {context:voiceContext, send:deliverSpokenCall, onPress:clearAudio});
    }
    controllerMic?.refresh();
    const control = $('auto-voice-headings');
    if (!voiceModeBusy) control.checked = !!view?.controllerVoice?.automatic;
    control.disabled = voiceModeBusy || !view?.controllerVoice || !!view.terminated;
}
$('auto-voice-headings').addEventListener('change', safe(async () => {
    const exerciseId = view?.exerciseId, currentSession = session;
    const automatic = $('auto-voice-headings').checked;
    voiceModeBusy = true;
    refreshControllerVoice();
    try {
        const setting = await request('/api/procedural/voice-mode', {exerciseId, automatic});
        if (currentSession === session && view?.exerciseId === exerciseId) view.controllerVoice = setting;
    } finally { voiceModeBusy = false; refreshControllerVoice(); }
}));
const exerciseSetupArchive = createExerciseSetupArchive({view: () => view, generation: () => generation, request: (...args) => request(...args)});
let audioParticipants = '';
const meetingPanel = globalThis.ATCSuiteMeeting?.createPanel({ container: $('tab-session'),
    onReadinessChange: () => { if (session) renderClockControls(); },
    onSave: async url => {
        if (!session?.cloud || session.role !== 'instructor') throw new Error('Open an online instructor exercise first.');
        const auth = session, stamp = generation;
        const result = await request('/api/procedural/meeting', { meetingUrl: url });
        if (auth !== session || stamp !== generation) throw new Error('The session changed. Reopen Google Meet · optional exercise voice.');
        session.meetingUrl = result.meetingUrl;
        sessionStorage.setItem(key, JSON.stringify(session));
        if (room) room.meetingUrl = result.meetingUrl;
        if (view) view.meetingUrl = result.meetingUrl;
        renderMeeting();
        return { status: url ? result.shared ? 'Meeting link shared. Controllers receive it after pressing Ready.' : 'Meeting link saved. Sharing resumes when the exercise connection returns.' : 'Meeting link cleared.' };
    }
});
meetingPanel?.addShortcut($('clock-controls').parentElement);
const startupChecklist = globalThis.ATCSuiteMeeting?.createStartupChecklist({container:$('tab-session')});
if (startupChecklist) $('instructor-room').after(startupChecklist.element);
function startupOptions() {
    const admitted = (room?.students || []).filter(student => ['admitted','ready'].includes(student.status));
    return {online:!!session?.cloud,connected:exerciseConnectionAvailable && view?.available !== false,
        localSolo:!session?.cloud && admitted.length === 0,
        meetingUrl:room?.meetingUrl ?? session?.meetingUrl ?? '',voiceReady:meetingPanel?.isVoiceReady?.() === true,
        admitted:session?.cloud ? admitted.length > 0 : true,ready:admitted.every(student => student.status === 'ready')};
}
function startingTrafficPending() { return session?.role === 'instructor' && session.startingTrafficRequired === true; }
function syncPreparationControls() {
    const preparing = startingTrafficPending();
    $('instructor-control-shelf').hidden = preparing;
    const floating = $('proceduralFloatingControls'), toggle = $('scope-controls-toggle');
    // The shared shell owns desktop/phone placement and its hidden attribute.
    // Suppress the whole box during fresh chart preparation without changing it.
    if (floating) floating.style.display = preparing ? 'none' : '';
    if (toggle) toggle.hidden = preparing || session?.role !== 'instructor';
}
function startupStatus() {
    if (session?.role === 'instructor' && session.startingTrafficRequired)
        return { allowed: false, reason: 'Create your starting traffic before Run. Startup steps returns to traffic setup.' };
    const options = startupOptions();
    return globalThis.ATCSuiteMeeting?.startupReadiness?.(options) || {allowed:(!options.online || options.connected) && options.admitted && options.ready && !options.disconnected,reason:'Open Session: check the exercise connection, share the PIN, admit the controller and wait for Ready.'};
}
function openStartSetup() { if (session?.startingTrafficRequired) { void safe(showTrafficSetup)(); return; } tab('session'); }
function requireStartup() { const status = startupStatus(); if (status.allowed) return; text('start-setup-status',status.reason); openStartSetup(); throw new Error(status.reason); }
function renderMeeting() {
    if (session?.cloud && (!exerciseConnectionAvailable || view?.available === false)) meetingPanel?.resetVoice?.();
    const hostMeetingUrl = room?.meetingUrl ?? session?.meetingUrl ?? '';
    if (session?.role === 'instructor' && session.cloud && session.meetingUrl !== hostMeetingUrl) {
        session.meetingUrl = hostMeetingUrl;
        sessionStorage.setItem(key, JSON.stringify(session));
    }
    meetingPanel?.update({ online: !!session?.cloud, role: session?.role || 'student',
        roomKey: `${generation}:${session?.cloud?.id || room?.pin || ''}:${view?.exerciseId || ''}`,
        meetingUrl: session?.role === 'instructor' ? hostMeetingUrl : room?.status === 'ready' ? room?.meetingUrl ?? view?.meetingUrl ?? '' : '',
        status: session?.role === 'student' && room?.status !== 'ready' ? 'After admission, press Ready to open the display. Any shared Meet link is optional.' : undefined });
    startupChecklist?.update(startupOptions());
    if (startupChecklist) startupChecklist.element.hidden = session?.role !== 'instructor';
}
let range = 60, showMap = false, mapId = '', mapURL = '', mapImage = null, mapLoading = '', mapGeneration = 0, receivedAt = 0, lastAudio = '', messageTimer = 0;
let settingsLoaded = false, chartIdentity = '';
const environmentDirty = new Set();
const environmentForms = ['runway-form', 'environment-form', 'threshold-form'];
function syncEnvironmentInputs() {
    if (!view)
        return;
    for (const form of environmentForms)
        $(form).querySelectorAll('input[name]').forEach(input => {
            if (view?.environment[input.name] == null)
                return;
            if (environmentDirty.has(input.name) && input.value.trim() !== '' && Number.isFinite(Number(input.value)) && Number(input.value) === view.environment[input.name])
                environmentDirty.delete(input.name);
            if (!environmentDirty.has(input.name))
                input.value = String(view.environment[input.name]);
        });
}
let lastElapsed = -1, trailHistory = new Map(), drafts = new Map(), stripRevision = 0;
let pan = { x: 0, y: 0 }, ruler = [], pointer = null;
const display = { areas: true, rings: true, ringSpacing: 10, routes: true, labels: true, labelMode: 'selected', areaLabels: false, routeLabels: true, fixLabels: true, trails: true, trailCount: 8, vectors: false, runway: true, approach: false, ruler: false, fullscreen: false, sweep: !window.matchMedia('(prefers-reduced-motion: reduce)').matches, sweepRpm: 15 };
let publishedBoundaryControls = null;
const assignmentDrafts = new Map(), commandDrafts = new Map();
let assignmentDraftIdentity = '', draftCommandKey = '';
let linkedCallId = '', focusExerciseId = '';
const trafficReview = createTrafficReview($('traffic-review'));
function applyWorkspaceOptions(open) {
    document.body.classList.toggle('options-collapsed', !open);
    $('workspace-options-toggle').setAttribute('aria-expanded', String(open));
    text('workspace-options-toggle', open ? 'Options ▴' : 'Options ▾');
}
const workspaceFocus = globalThis.ATCSuiteWorkspace?.createFocusMode({root:document.body,toggle:$('workspace-options-toggle'),onChange:applyWorkspaceOptions});
function setWorkspaceOptions(open) { if (workspaceFocus) workspaceFocus.setExpanded(open); else applyWorkspaceOptions(open); }
$('workspace-options-toggle').onclick = () => setWorkspaceOptions(document.body.classList.contains('options-collapsed'));
function renderLinkedCall() {
    const call = view?.calls?.find(c => c.id === linkedCallId && c.status === 'pending' && c.aircraftId === selected);
    if (!call) linkedCallId = '';
    $('linked-call-review').hidden = !call;
    text('linked-call-caption', call ? `Respond to ${aircraftName(call.aircraftId)}` : '');
    text('linked-call-text', call?.text || '');
    text('apply-clearance', call ? 'Apply & acknowledge call' : 'Apply & transmit readback');
}
$('unlink-call').onclick = () => { linkedCallId = ''; renderLinkedCall(); };
// Keep pending calls beside the aircraft instruction form, within immediate reach.
const callsHeading = $('calls').previousElementSibling;
$('pilot-callsign').after(callsHeading, $('calls'));
const hiddenAreas = new Set(), hiddenRoutes = new Set();
let conditionAircraft = '';
const conditionDirty = new Set();
const dfSettingsDirty = new Set();
const signatures = new Map();
function message(value, error = false) { clearTimeout(messageTimer); text('message', value); $('message').classList.toggle('error', error); messageTimer = window.setTimeout(() => text('message', ''), error ? 12000 : 5000); }
function clearAudio() {
    window.speechSynthesis?.cancel();
    lastAudio = '';
}
async function request(path, body, method) {
    const s = session, headers = {};
    if (s) {
        headers.Authorization = `Bearer ${s.token}`;
        headers['X-CSRF-Token'] = s.csrf;
    }
    const binary = body instanceof Blob;
    if (body !== undefined && !binary)
        headers['Content-Type'] = 'application/json';
    const response = await fetch(path, { method: method ?? (body === undefined ? 'GET' : 'POST'), headers, body: body === undefined ? undefined : binary ? body : JSON.stringify(body), signal: AbortSignal.timeout(15000) });
    if (response.status === 401 && !['/api/session', '/api/procedural/session'].includes(path) && s === session) {
        leave();
        message('Session ended. Reopen your desk.', true);
        throw new Error('Session ended. Reopen your desk.');
    }
    if (!response.ok) {
        let reason = `Request failed (${response.status})`;
        try {
            reason = (await response.json()).error || reason;
        }
        catch { }
        throw new Error(reason);
    }
    return response.json();
}
async function command(type, payload = {}, aircraftId, expectedExerciseId = view?.exerciseId, requestId = crypto.randomUUID()) {
    if (!session)
        throw new Error('Open a session first.');
    if (expectedExerciseId && view?.exerciseId !== expectedExerciseId)
        throw new Error('The exercise changed. Re-enter this instruction.');
    if (commandBusy)
        throw new Error('Wait for the current instruction to finish.');
    commandBusy = true;
    pendingClock = type === 'clock' ? String(payload.action || '') : '';
    renderClockControls();
    const stamp = generation, auth = session;
    const cmd = { id: requestId, exerciseId: expectedExerciseId, type, payload, ...(aircraftId ? { aircraftId } : {}) };
    try {
        // One retry retains the same identifier. A lost acknowledgement never duplicates the clearance.
        let result;
        try {
            result = await request('/api/procedural/command', cmd);
        }
        catch (e) {
            if (e instanceof TypeError || e instanceof DOMException) {
                if (stamp !== generation || session !== auth)
                    throw e;
                result = await request('/api/procedural/command', cmd);
            }
            else
                throw e;
        }
        if (stamp !== generation || session !== auth)
            throw new Error('Session changed; reopen the instruction.');
        try {
            await refresh(stamp, true);
        }
        catch {
            if (stamp === generation) {
                text('connection', 'RECONNECTING');
                $('scope-wrap').classList.add('stale');
                message('Instruction accepted. Reconnecting to the exercise.');
            }
        }
        if (stamp !== generation)
            throw new Error('Session changed.');
        return result;
    }
    finally {
        if (stamp === generation) {
            commandBusy = false;
            pendingClock = '';
            renderClockControls();
        }
    }
}
function safe(action) {
    return async () => {
        try {
            await action();
        }
        catch (e) {
            message(e.message, true);
        }
    };
}
function bindForm(id, action) {
    $(id).addEventListener('submit', e => {
        e.preventDefault();
        const button = $(id).querySelector('button[type=submit],button:not([type])');
        if (button)
            button.disabled = true;
        void safe(action)().finally(() => {
            if (button)
                button.disabled = false;
        });
    });
}
function getDraft() { return { estimate: val('strip-form', 'estimate'), clearance: val('strip-form', 'clearance'), notes: val('strip-form', 'notes') }; }
function storeDraft() {
    if (selected) {
        drafts.set(selected, getDraft());
        try {
            sessionStorage.setItem('reds-procedural-drafts', JSON.stringify([...drafts]));
            sessionStorage.setItem('reds-procedural-draft-exercise', view?.exerciseId || '');
        }
        catch { }
    }
}
function loadStrip() {
    const s = drafts.get(selected) || view?.strips?.[selected] || { estimate: '', clearance: '', notes: '' };
    for (const k of ['estimate', 'clearance', 'notes'])
        field('strip-form', k).value = s[k] || '';
    text('strip-status', drafts.has(selected) ? 'Unsaved draft' : 'Saved working record');
}
function choose(id) { storeDraftIfDirty(); if (selected !== id) { gestures.reset(); $('quick-heading').value = ''; linkedCallId = ''; } selected = id; loadStrip(); renderSelection(); renderFleet(); draw(); }
function storeDraftIfDirty() {
    if (selected && drafts.has(selected))
        storeDraft();
}
function tab(name, open = true) {
    if (session?.role !== 'instructor' && ['pilot','build','debrief'].includes(name)) return;
    document.querySelectorAll('[data-tab]').forEach(b => {
        if (b.getAttribute('role') === 'tab') b.setAttribute('aria-selected', String(b.dataset.tab === name));
        else { b.removeAttribute('aria-selected'); b.setAttribute('aria-expanded', String(open && b.dataset.tab === name)); }
    });
    $('quick-more').setAttribute('aria-expanded', String(open && name === 'pilot'));
    document.querySelectorAll('.tab-content').forEach(p => p.hidden = p.id !== `tab-${name}`);
    text('drawer-title', { strip: 'Controller calls', pilot: 'Aircraft controls', build: 'Prepare airspace', airspace: 'Chart briefing', approach: '3° approach reference', separation: 'Separation', debrief: 'Exercise review', session: 'Session', layers: session?.role === 'student' ? 'Instructor-set chart layers' : 'Declutter scope' }[name] || name);
    $('work-panel').hidden = !open;
    document.body.classList.toggle('drawer-open', open);
    document.body.classList.toggle('review-open', open && name === 'debrief');
    refreshControllerVoice();
    if (open && name === 'debrief') trafficReview.open(view);
    else trafficReview.close();
    if (open) {
        drawerReturn = document.activeElement;
        $('drawer-close').focus({ preventScroll: true });
    }
}
function closeDrawer(restoreFocus = true) { $('work-panel').hidden = true; refreshControllerVoice(); document.body.classList.remove('drawer-open', 'review-open'); document.querySelectorAll('[data-tab]:not([role="tab"])').forEach(b => b.setAttribute('aria-expanded', 'false')); $('quick-more').setAttribute('aria-expanded', 'false'); trafficReview.close(); if (restoreFocus !== false) drawerReturn?.focus(); }
function setStage(next) {
    const changed = stage !== next;
    if (next !== 'desk') resetScopePointer();
    stage = next;
    refreshControllerVoice();
    for (const id of ['entry', 'setup', 'waiting', 'desk'])
        $(id).hidden = id !== next;
    document.body.classList.toggle('desk-open', next === 'desk');
    document.body.classList.toggle('setup-open', next === 'setup');
    document.body.classList.toggle('exercise-running', next === 'desk' && !!view?.running);
    document.body.classList.toggle('instructor-desk', session?.role === 'instructor');
    document.body.classList.toggle('student-desk', session?.role === 'student');
    studentPlotting.setEnabled(next === 'desk' && session?.role === 'student');
    studentPlotPanel.hidden = next !== 'desk' || session?.role !== 'student';
    arrangeControls();
    if (next !== 'desk')
        document.body.classList.remove('drawer-open');
    $('back-flow').hidden = !session || next === 'entry';
    $('return-desk').hidden = !session || next !== 'entry';
    renderMeeting();
    if (changed && next === 'desk') {
        globalThis.ATCSuiteWorkspace?.enter($('desk'));
        if (session?.role === 'student') $('exercise-title').focus({ preventScroll: true });
    }
    if (changed && next === 'waiting') $('join-title').focus();
    if (changed && next === 'entry' && controllerInvitation) focusControllerEntry();
}
function leave() {
    controllerMic?.destroy();
    controllerMic = null;
    trafficReview.clear();
    gestures.reset();
    ++generation;
    commandBusy = false;
    pendingClock = '';
    clearTimeout(pollTimer);
    session = null;
    view = null;
    selected = '';
    signatures.clear();
    trailHistory.clear();
    drafts.clear();
    lastElapsed = -1;
    focusExerciseId = '';
    linkedCallId = '';
    clearAudio();
    mapGeneration++;
    mapLoading = '';
    mapId = '';
    mapImage = null;
    if (mapURL)
        URL.revokeObjectURL(mapURL);
    mapURL = '';
    room = null;
    renderMeeting();
    conditionAircraft = '';
    trafficSetup.close();
    $('work-panel').hidden = true;
    sessionStorage.removeItem(key);
    setStage('entry');
    $('signout').hidden = true;
    for (const id of ['fleet', 'events', 'alerts', 'calls', 'reports', 'criteria', 'truth-readout'])
        $(id).replaceChildren();
    draw();
}
async function logoutToHome() {
    const estimateIdentity = session?.cloud?.clientId || sessionStorage.getItem('ats-student-plot-identity');
    const estimateKey = view && session?.role === 'student' && estimateIdentity
        ? 'ats-simbox-student-estimates-v1:' + encodeURIComponent(`${view.exerciseId}:${estimateIdentity}:${session.name || ''}`) : '';
    ++loginGeneration;
    loginBusy = false;
    document.querySelectorAll('#entry button').forEach(button => button.disabled = false);
    leave();
    exerciseConnectionAvailable = false;
    refreshPending = null;
    environmentDirty.clear();
    chartWorkshop.discardDraft?.();
    for (const progressKey of ['reds-procedural-drafts', 'reds-procedural-draft-exercise', 'ats-procedural-replay', 'ats-student-plot-identity']) sessionStorage.removeItem(progressKey);
    if (estimateKey) localStorage.removeItem(estimateKey);
    await globalThis.ProceduralBrowserSession?.logout?.();
}
function enter(s, startPolling = true) {
    resetScopePointer();
    session = s;
    generation++;
    layerSaving = false;
    commandBusy = false;
    pendingClock = '';
    signatures.clear();
    view = null;
    selected = '';
    settingsLoaded = false;
    environmentDirty.clear();
    sessionStorage.setItem(key, JSON.stringify(s));
    room = null;
    conditionAircraft = '';
    setStage(s.role === 'instructor' ? 'desk' : 'waiting');
    $('signout').hidden = false;
    const instructor = s.role === 'instructor';
    $('session-mode').value = s.cloud ? 'online' : 'local';
    $('open-student').href = `procedural.html?position=student${s.cloud ? '&connection=online' : ''}`;
    $('open-student').rel = 'noopener';
    $('open-student').previousElementSibling.textContent = s.cloud
        ? 'On the other device, open Procedural, choose Online room and enter this PIN. Admit the controller here, then ask them to press Ready. Keep this instructor tab open.'
        : 'Open the controller in a new browser tab. Use an extended display: move the student tab to the second monitor, then select full screen.';
    document.querySelectorAll('[data-tab="layers"]').forEach(el => { el.textContent = instructor ? 'Declutter' : 'Chart layers'; });
    text('layer-heading-title', instructor ? 'Show what you need.' : 'Instructor-set chart layers');
    text('edge-pin', instructor ? '······' : '');
    text('role', instructor ? 'INSTRUCTOR / PSEUDO-PILOT' : 'STUDENT / PROCEDURAL CONTROLLER');
    text('scope-title', instructor ? 'INSTRUCTOR TRUTH · CONTINUOUS TRAFFIC' : 'PROCEDURAL PICTURE · D/F ONLY');
    text('scope-caption', instructor ? 'Click: transmit · double left/right: turn · middle: stop · drag: pan · Ctrl + scroll: zoom' : 'Drag or scroll to pan · Ctrl + scroll to zoom · transmission bearings only');
    $('clock-controls').hidden = !instructor;
    $('scope-manual-dock').hidden = !instructor;
    $('scope-flight-controls').hidden = !instructor;
    $('student-instrument-note').hidden = instructor;
    for (const name of ['pilot', 'build', 'debrief']) {
        document.querySelectorAll(`[data-tab="${name}"]`).forEach(el => el.hidden = !instructor);
    }
    $('traffic-setup').hidden = !instructor;
    $('scenario-library-open').hidden = true;
    $('incoming-calls-open').hidden = !instructor;
    $('instructor-room').hidden = !instructor;
    $('room-students').hidden = true;
    document.querySelectorAll('[data-instructor-tool]').forEach(el => el.hidden = !instructor);
    document.querySelectorAll('[data-prepare-secondary]').forEach(el => el.hidden = true);
    $('criterion-form').hidden = !instructor;
    $('alert-controls').hidden = !instructor;
    $('scope-options').hidden = false;
    tab(instructor ? 'pilot' : 'strip', false);
    if (startPolling)
        void poll(generation);
}
async function openSession(role, resumeRoom = false) {
    if (role === 'instructor' && session?.role === role) {
        await showTrafficSetup();
        return;
    }
    if (loginBusy)
        return;
    loginBusy = true;
    const loginAttempt = ++loginGeneration;
    const stamp = ++generation;
    commandBusy = false;
    pendingClock = '';
    document.querySelectorAll('#entry button').forEach(b => b.disabled = true);
    try {
        const connection = $('session-mode').value;
        const payload = role === 'instructor' ? { role, resumeRoom, connection } : { role, connection, pin: $('student-pin').value.trim(), name: $('student-name').value.trim() };
        const s = await request('/api/procedural/session', payload);
        if (stamp === generation) {
            if (role === 'instructor' && !resumeRoom) s.startingTrafficRequired = true;
            enter(s, false);
            const current = generation;
            try {
                await refresh(current);
                if (current === generation && role === 'instructor' && !resumeRoom)
                    await showTrafficSetup();
            }
            finally {
                if (current === generation)
                    void poll(current);
            }
        }
    }
    catch (error) {
        // Back keeps the current desk. A failed replacement login must keep that desk connected.
        if (stamp === generation && session) {
            clearTimeout(pollTimer);
            void poll(stamp);
        }
        throw error;
    }
    finally {
        if (loginAttempt === loginGeneration) {
            loginBusy = false;
            document.querySelectorAll('#entry button').forEach(b => b.disabled = false);
        }
    }
}
let refreshPending = null;
async function refresh(stamp, afterCommand = false) {
    if (!session || stamp !== generation)
        return;
    const pending = refreshPending;
    if (pending?.stamp === stamp) {
        if (!afterCommand)
            return pending.promise;
        try {
            await pending.promise;
        }
        catch { /* The command acknowledgement still needs a fresh view. */ }
    }
    if (!session || stamp !== generation)
        return;
    const job = { stamp, promise: refreshState(stamp) };
    refreshPending = job;
    try {
        await job.promise;
    }
    finally {
        if (refreshPending === job)
            refreshPending = null;
    }
}
async function refreshState(stamp) {
    if (!session)
        return;
    const nextRoom = await request('/api/procedural/room');
    if (stamp !== generation || !session)
        return;
    room = nextRoom;
    exerciseConnectionAvailable = true;
    renderRoom();
    renderMeeting();
    if (session.role === 'student' && room?.status !== 'ready') {
        view = null;
        clearAudio();
        setStage('waiting');
        draw();
        return;
    }
    const next = await request('/api/procedural/state');
    if (stamp !== generation)
        return;
    view = next;
    exerciseConnectionAvailable = next.available !== false;
    renderMeeting();
    receivedAt = performance.now();
    text('connection', next.available ? 'LIVE CONNECTION' : 'HOST UNAVAILABLE');
    $('scope-wrap').classList.toggle('stale', !next.available);
    render();
    if (session?.role === 'student' && stage === 'waiting')
        setStage('desk');
}
async function poll(stamp) {
    if (stamp !== generation || !session)
        return;
    try {
        await refresh(stamp);
    }
    catch (e) {
        if (stamp === generation) {
            exerciseConnectionAvailable = false;
            refreshControllerVoice();
            meetingPanel?.resetVoice?.();
            text('connection', 'RECONNECTING');
            $('scope-wrap').classList.add('stale');
            clearAudio();
        }
    }
    finally {
        if (stamp === generation && session)
            pollTimer = window.setTimeout(() => void poll(stamp), 250);
    }
}
function changeList(id, items, renderItems) {
    const signature = JSON.stringify(items);
    if (signatures.get(id) === signature)
        return;
    signatures.set(id, signature);
    $(id).replaceChildren(...renderItems());
}
function record(title, body, meta = '', warning = false) {
    const e = make('article', undefined, `record${warning ? ' warning' : ''}`);
    e.append(make('strong', title), make('div', body));
    if (meta)
        e.append(make('small', meta));
    return e;
}
function empty(value) { return make('p', value, 'empty'); }
function actionButton(label, action) { const b = make('button', label); b.type = 'button'; b.onclick = safe(action); return b; }
function renderRoom() {
    if (!room || !session)
        return;
    if (session.role === 'instructor') {
        const students = room.students || [];
        const participants = JSON.stringify(students.filter(student => ['admitted','ready'].includes(student.status)).map(student => [student.id,student.status]));
        if (participants !== audioParticipants) { audioParticipants = participants; meetingPanel?.resetVoice?.(); }
        const waiting = students.filter((s) => s.status === 'waiting').length;
        const ready = students.filter(s => s.status === 'ready').length;
        const nextStep = waiting ? `${waiting} waiting for admission` : ready ? `${ready} controller ready` : students.some(s => s.status === 'admitted') ? 'Waiting for controller Ready' : session.cloud ? 'Share the PIN and admit your controller' : 'Run now or share the PIN to train with a controller';
        const progress = `${session.cloud ? 'Online room' : 'This device'} · ${nextStep}`;
        if ($('session-link-status').textContent !== progress) text('session-link-status', progress);
        $('room-students').hidden = !students.length;
        text('session-pin', room.pin);
        text('edge-pin', `${room.pin}${waiting ? ` · ${waiting} waiting` : ''}`);
        changeList('room-students', students, () => students.length ? students.map((s) => {
            const item = record(s.name, s.status.toUpperCase());
            if (s.status === 'waiting')
                item.append(actionButton('Admit', () => roomAction('admit', s.id)));
            if (s.status !== 'rejected')
                item.append(actionButton(s.status === 'waiting' ? 'Decline' : 'Remove controller', () => roomAction('reject', s.id)));
            return item;
        }) : [empty('Share the PIN. Join requests appear here.')]);
    }
    else {
        text('join-title', room.status === 'admitted' ? 'You are admitted' : room.status === 'rejected' ? 'This join request has ended' : 'Waiting for the instructor');
        text('session-link-status', `${session.cloud ? 'Online room' : 'This device'} · ${room.status || 'connecting'}`);
        text('join-status', room.status === 'admitted' ? session.cloud ? 'Press Ready to open your display. Google Meet is optional: speak in the same room or use another voice connection. If you use the shared Meet link, join and check audio together.' : 'Press Ready to open your controller scope.' : room.status === 'rejected' ? 'Return to entry and request the current session PIN.' : 'Your request has been sent. The instructor will admit you.');
        text('student-ready',session.cloud ? 'Ready — open my display' : 'Ready — open my scope');
        const newlyAdmitted = $('student-ready').hidden && room.status === 'admitted';
        $('student-ready').hidden = room.status !== 'admitted';
        if (newlyAdmitted && stage === 'waiting') $('student-ready').focus();
        text('student-room-status', `${room.name || session.name || 'Controller'} · ${room.status}`);
    }
    renderClockControls();
}
let pendingClock = '';
function renderClockControls() {
    const instructor = session?.role === 'instructor', ended = !!view?.terminated, running = !!view?.running;
    const waiting = room?.students?.filter((s) => s.status === 'admitted').length || 0;
    const unavailable = !view?.available, busy = commandBusy;
    const startup = startupStatus(), startupBlocked = instructor && (!!session?.cloud || session?.startingTrafficRequired) && !startup.allowed;
    text('start-setup-status', startup.allowed ? `Select Run to ${view?.elapsed > 0 ? 'continue' : 'begin'} aircraft movement.` : startup.reason);
    $('start-setup-status').hidden = !instructor || running || ended;
    $('open-start-setup').hidden = !instructor || running || ended;
    $('resume').setAttribute('aria-describedby','start-setup-status');
    $('resume').disabled = unavailable || busy || ended || running || waiting > 0 || startupBlocked;
    const sessionRun = $('session-run');
    sessionRun.hidden = !instructor || ended || running || !startup.allowed;
    sessionRun.disabled = $('resume').disabled;
    const runLabel = view?.elapsed > 0 ? 'Resume exercise' : 'Run exercise';
    if (sessionRun.textContent !== runLabel) sessionRun.textContent = runLabel;
    $('pause').disabled = unavailable || busy || ended || !running;
    $('step').disabled = unavailable || busy || ended || running || startupBlocked;
    $('step').hidden = !instructor;
    for (const id of ['terminate', 'terminate-quick']) {
        $(id).disabled = !instructor || unavailable || busy || ended;
        $(id).setAttribute('aria-pressed', String(ended || $('terminate-confirm').open));
        $(id).classList.toggle('is-terminated', ended);
        $(id).textContent = id === 'terminate-quick' ? (ended ? 'Exercise ended' : 'End exercise') :
            (ended ? '■ Exercise terminated' : '■ Terminate exercise');
    }
    for (const id of ['reopen-exercise', 'review-reopen']) {
        $(id).hidden = !instructor || !ended;
        $(id).disabled = unavailable || busy;
    }
    text('resume', pendingClock === 'resume' ? 'Starting…' : (view?.elapsed > 0 ? 'Resume' : 'Run'));
    text('pause', pendingClock === 'pause' ? 'Pausing…' : 'Pause');
    $('clock-controls').setAttribute('aria-busy', String(!!pendingClock));
    const blocked = !running && waiting > 0 && instructor;
    $('exercise-notice').hidden = !ended && !blocked;
    const notice = $('exercise-notice'), studentEnd = ended && !instructor;
    if (studentEnd && !notice.classList.contains('student-termination')) { closeDrawer(); clearAudio(); }
    notice.classList.toggle('student-termination', studentEnd);
    notice.setAttribute('role', studentEnd ? 'alert' : 'status');
    const noticeText = ended ? (instructor ? 'Exercise terminated. Reopen to continue with the same traffic.' : 'EXERCISE TERMINATED · The instructor has ended this exercise. Await further instructions.') : `${waiting} controller${waiting === 1 ? '' : 's'} must press Ready before Run. Manage the session to remove an absent controller.`;
    if ($('exercise-notice-text').textContent !== noticeText) text('exercise-notice-text', noticeText);
    if (ended) gestures.reset();
    $('notice-session').hidden = ended || !blocked;
    $('notice-review').hidden = !ended || !instructor;
    $('resume').title = ended ? 'Reopen the ended exercise first' : startupBlocked ? startup.reason : waiting ? 'Waiting for admitted controllers to press Ready' : running ? 'Exercise is already running' : 'Start traffic';
    $('pause').title = ended ? 'Exercise has ended' : running ? 'Freeze traffic and the exercise clock' : 'Exercise is already paused';
}
async function roomAction(action, studentId) {
    const stamp = generation;
    await request('/api/procedural/room', { action, ...(studentId ? { studentId } : {}) });
    if (stamp === generation)
        await refresh(stamp);
}
async function startExercise() {
    requireStartup();
    if (room?.students?.some((s) => s.status === 'admitted'))
        throw new Error('Wait for the admitted controller to press Ready.');
    if (view?.elapsed === 0) await exerciseSetupArchive.capture();
    await command('clock', { action: 'resume' });
    globalThis.ATCSuiteWorkspace?.enter($('desk'));
}
async function advanceMinute() { if (session?.cloud || session?.startingTrafficRequired) requireStartup(); if (view?.elapsed === 0) await exerciseSetupArchive.capture(); await command('clock', {action:'step',seconds:60}); }
async function showTrafficSetup(step = 'traffic') {
    if (session?.role !== 'instructor')
        return;
    const stamp = generation;
    if (view?.running)
        await command('clock', { action: 'pause' });
    if (stamp !== generation)
        return;
    if (step === 'traffic') {
        closeDrawer(false);
        setStage('setup');
        trafficSetup.open();
    } else {
        trafficSetup.close();
        setStage('desk');
        tab('build');
        chartWorkshop.openStep?.(step);
    }
}
let layerSaving = false;
const areaKindNames = { prohibited: 'P · Prohibited', restricted: 'R · Restricted', danger: 'D · Danger', 'local-flying': 'LFA · Local flying area', 'control-zone': 'CTR · Control zone' };
function layerItems(group) {
    const fixes = new Map(view?.fixes.map(f => [f.id, f.name]) || []);
    const rows = group === 'route' ? view?.routes || [] : view?.areas || [];
    return rows.map(r => ({
        id: r.id, name: r.name, kind: r.kind,
        detail: group === 'route' ? `${r.kind === 'conditional' ? 'Conditional' : 'ATS'} · ${('fixIds' in r ? r.fixIds : []).map(id => fixes.get(id) || id).join(' → ')}` : `${areaKindNames[r.kind] || r.kind} · ${r.floorLabel || 'GND'}–${r.ceilingLabel || 'Limit not set'}`
    })).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}
function matchingLayers(group) {
    const query = $(`${group}-search`).value.trim().toLowerCase();
    const kind = $(`${group}-kind`).value;
    const terms = query.split(/\s+/).filter(Boolean);
    return layerItems(group).filter(r => (!kind || r.kind === kind || (group === 'area' && kind === 'local-flying' && /\bLFA\b/i.test(r.name))) && terms.every(term => `${r.name} ${r.detail}`.toLowerCase().includes(term)));
}
async function saveScopeDisplay(patch) {
    if (session?.role !== 'instructor' || layerSaving)
        return;
    const stamp = generation;
    layerSaving = true;
    renderLayerLists();
    try {
        await command('scope-display', patch);
    }
    finally {
        if (stamp === generation) {
            layerSaving = false;
            renderLayerLists();
            draw();
        }
    }
}
async function selectLayers(group, action) {
    if (!view || session?.role !== 'instructor')
        return;
    const matches = new Set(matchingLayers(group).map(r => r.id));
    if (!matches.size)
        return;
    const hidden = new Set(group === 'route' ? hiddenRoutes : hiddenAreas);
    for (const r of layerItems(group)) {
        if (matches.has(r.id))
            action === 'hide' ? hidden.add(r.id) : hidden.delete(r.id);
        else if (action === 'only')
            hidden.add(r.id);
    }
    await saveScopeDisplay({ [group === 'route' ? 'hiddenRouteIds' : 'hiddenAreaIds']: [...hidden], ...(action !== 'hide' ? { [`${group === 'route' ? 'routes' : 'areas'}Hidden`]: false } : {}) });
}
function renderLayerLists() {
    if (!view)
        return;
    if (!publishedBoundaryControls) publishedBoundaryControls = globalThis.ATSPublishedBoundaries?.createBoundaryControls($('tab-layers'), { onChange: draw });
    publishedBoundaryControls?.update(view.environment.referenceBoundaries, { enabled: view.environment.publishedAirspace?.layerVisibility?.internationalBoundary !== false });
    const shared = view.scopeDisplay;
    hiddenRoutes.clear();
    (shared?.hiddenRouteIds || []).forEach(id => hiddenRoutes.add(id));
    hiddenAreas.clear();
    (shared?.hiddenAreaIds || []).forEach(id => hiddenAreas.add(id));
    display.routes = !shared?.routesHidden;
    display.areas = !shared?.areasHidden;
    const readonly = session?.role !== 'instructor';
    text('layer-sync-status', layerSaving ? 'Updating both consoles…' : readonly ? 'Chart selection follows the instructor.' : 'Selections update both consoles.');
    document.querySelectorAll('[data-layer="routes"],[data-layer="areas"]').forEach(c => {
        c.checked = display[c.dataset.layer];
        c.disabled = readonly || layerSaving;
    });
    for (const group of ['route', 'area']) {
        const id = `${group}-layer-controls`, rows = layerItems(group), matches = matchingLayers(group);
        const hidden = group === 'route' ? hiddenRoutes : hiddenAreas;
        const enabled = display[group === 'route' ? 'routes' : 'areas'];
        const selectedCount = rows.filter(r => !hidden.has(r.id)).length;
        const filtered = !!($(`${group}-search`).value.trim() || $(`${group}-kind`).value);
        text(`${group}-count`, enabled ? `${selectedCount} of ${rows.length} shown${filtered ? ` · ${matches.length} match` : ''}` : `Layer off · ${selectedCount} of ${rows.length} selected`);
        for (const action of ['show', 'hide', 'only']) {
            const button = $(`${group}-${action}`);
            button.hidden = readonly;
            button.disabled = layerSaving || !matches.length || (action === 'only' && !filtered);
            if (action !== 'only')
                button.textContent = `${action === 'show' ? 'Show' : 'Hide'} ${filtered ? 'matches' : 'all'}`;
        }
        // Polling and checkbox changes must not replace focused controls or reset list scroll.
        changeList(id, matches, () => matches.length ? matches.map(r => {
            const label = make('label', undefined, `check layer-item layer-item--${group}`), input = document.createElement('input');
            input.type = 'checkbox';
            input.dataset.chartItem = r.id;
            input.setAttribute('aria-label', `${r.name} · ${r.detail}`);
            input.onchange = safe(async () => {
                const next = new Set(group === 'route' ? hiddenRoutes : hiddenAreas), checked = input.checked;
                checked ? next.delete(r.id) : next.add(r.id);
                await saveScopeDisplay({ [group === 'route' ? 'hiddenRouteIds' : 'hiddenAreaIds']: [...next], ...(checked ? { [`${group === 'route' ? 'routes' : 'areas'}Hidden`]: false } : {}) });
            });
            const caption = make('span');
            caption.append(make('strong', r.name), make('small', r.detail));
            label.append(input, caption);
            return label;
        }) : [empty(rows.length ? 'No matches. Change the search or type filter.' : 'No chart items loaded.')]);
        $(id).querySelectorAll('input[data-chart-item]').forEach(c => { c.checked = !hidden.has(c.dataset.chartItem); c.disabled = readonly || layerSaving; });
    }
}
function aircraftName(id) { return view?.roster.find(a => a.id === id)?.callsign || id; }
function renderFleet() {
    if (!view)
        return;
    const roster = startingTrafficPending() ? [] : view.roster;
    changeList('fleet', [roster, selected], () => roster.map(a => { const b = make('button', undefined, a.id === selected ? 'selected' : ''); b.setAttribute('aria-pressed', String(a.id === selected)); b.append(make('b', a.callsign), make('small', `${a.type} · ${a.status}`)); b.onclick = () => choose(a.id); return b; }));
}
function options(selector, rows) {
    const signature = JSON.stringify(rows);
    document.querySelectorAll(selector).forEach(s => {
        const saved = s.value;
        if (s.dataset.options === signature)
            return;
        s.dataset.options = signature;
        const result = [];
        if (s.dataset.empty) {
            const o = new Option(s.dataset.empty, '');
            result.push(o);
        }
        rows.forEach(r => result.push(new Option(r.name, r.id)));
        s.replaceChildren(...result);
        if (result.some(o => o.value === saved))
            s.value = saved;
    });
}
function renderSelection() {
    if (!view)
        return;
    syncPreparationControls();
    const row = startingTrafficPending() ? null : view.roster.find(a => a.id === selected);
    text('strip-callsign', row?.callsign || 'Select aircraft');
    text('scope-selected', row?.callsign || 'Select aircraft');
    text('scope-station-name', `${view.environment.stationName || 'NAV0'} · ${(view.environment.stationType || 'df').toUpperCase()}`);
    text('pilot-callsign', row ? `${row.callsign} · pilot` : 'Aircraft controls');
    text('strip-route', row ? `${row.type} · ${view.routes.find(r => r.id === row.routeId)?.name || 'Direct / heading assigned'}` : '');
    const a = startingTrafficPending() ? null : view.aircraft?.find(a => a.id === selected);
    $('aircraft-quick-controls').hidden = session?.role !== 'instructor' || !a || a.status === 'scheduled';
    text('quick-aircraft-info', a ? `${a.callsign} · ${pad(a.headingDeg)}°T · ${Math.round(a.altitudeFt)} FT · ${Math.round(a.speedKt)} KT` : '');
    $('aircraft-quick-controls').querySelectorAll('button').forEach(b => b.disabled = !a || !!view.terminated || commandBusy);
    $('quick-heading-form').querySelectorAll('input,button').forEach(el => el.disabled = !a || !!a.compassUnserviceable || !!view.terminated || commandBusy);
    $('quick-heading').title = a?.compassUnserviceable ? 'Heading assignments unavailable with an unserviceable compass; use Left now / Right now.' : 'Target true heading, 000 to 360 degrees';
    text('scope-selected-truth', a ? `${pad(a.headingDeg)}°T · ${Math.round(a.speedKt)} KT · ${Math.round(a.altitudeFt)} FT MSL${a.compassUnserviceable ? ' · COMPASS U/S' : ''}` : '');
    document.querySelectorAll('#scope-manual-dock button,#scope-flight-controls button,#clearance-form button,#transmit-form button').forEach(b => b.disabled = !a || !!view?.terminated);
    document.querySelectorAll('#scope-heading-form button,#heading-report').forEach(b => b.disabled = !a || !!a.compassUnserviceable || !!view?.terminated);
    text('turn-left', a?.compassUnserviceable ? 'LEFT NOW' : 'TURN LEFT');
    text('turn-right', a?.compassUnserviceable ? 'RIGHT NOW' : 'TURN RIGHT');
    if (a) {
        const identity = `${view.exerciseId}:${a.id}`;
        if (conditionAircraft !== identity) {
            conditionAircraft = identity;
            conditionDirty.clear();
        }
        if (!conditionDirty.has('compassUnserviceable'))
            field('aircraft-condition', 'compassUnserviceable').checked = !!a.compassUnserviceable;
        if (!conditionDirty.has('turnRateDegSec'))
            field('aircraft-condition', 'turnRateDegSec').value = String(a.turnRateDegSec || 3);
        if (!conditionDirty.has('verticalRateFpm'))
            field('aircraft-condition', 'verticalRateFpm').value = String(a.verticalRateFpm || 1000);
    }
    if (a)
        text('truth-readout', `HDG ${pad(a.headingDeg)}°T   ${a.speedKt.toFixed(0)} KT\nALT ${Math.round(a.altitudeFt).toLocaleString()} → ${Math.round(a.targetAltitudeFt).toLocaleString()} FT MSL\nQTE ${pad(Math.atan2(a.xNm - (view.environment.stationXNm || 0), a.yNm - (view.environment.stationYNm || 0)) * 180 / Math.PI)}°  RANGE ${Math.hypot(a.xNm - (view.environment.stationXNm || 0), a.yNm - (view.environment.stationYNm || 0)).toFixed(1)} NM\n${a.mode.toUpperCase()} · ${a.status}${a.pendingClearances?.length ? ' · CONDITION ARMED' : ''}`);
    else
        text('truth-readout', '');
    for (const id of ['strip-form', 'call-form', 'clearance-form', 'transmit-form'])
        $(id).querySelectorAll('button').forEach(b => b.disabled = !row || !!view.terminated || commandBusy);
    syncAssignmentTargets();
    switchCommandDraft();
}
function selectedTargetValue(action, reference = 'qnh') {
    const a = view?.aircraft?.find(a => a.id === selected);
    if (action === 'speed') return Math.round(a?.targetSpeedKt ?? a?.speedKt ?? 240);
    if (action === 'altitude') {
        const altitude = a?.targetAltitudeFt ?? a?.altitudeFt ?? 10000;
        return Math.round(reference === 'standard' ? (altitude + (1013.25 - (view?.environment.qnhHpa ?? 1013.25)) * 27) / 100 : altitude);
    }
    return Math.round(norm(a?.targetHeadingDeg ?? a?.headingDeg ?? 90)) % 360;
}
function assignmentDraftKey(id) {
    const reference = id === 'scope-level-form' ? val(id, 'reference') : '';
    return `${assignmentDraftIdentity}:${id}:${reference}`;
}
function syncAssignmentTargets() {
    if (session?.role !== 'instructor' || !view?.aircraft?.some(a => a.id === selected)) return;
    assignmentDraftIdentity = `${view.exerciseId}:${selected}`;
    for (const [id, action] of [['scope-heading-form', 'heading'], ['scope-speed-form', 'speed'], ['scope-level-form', 'altitude']]) {
        const input = field(id, 'value'), reference = id === 'scope-level-form' ? val(id, 'reference') : 'qnh';
        input.value = assignmentDrafts.get(assignmentDraftKey(id)) ?? String(selectedTargetValue(action, reference));
        input.min = action === 'altitude' && reference !== 'standard' ? String(view.environment.aerodromeElevationFt ?? 0) : '0';
        input.max = action === 'heading' ? '360' : action === 'speed' || reference === 'standard' ? '600' : '60000';
        const caption = action === 'heading' ? 'Target heading °T' : action === 'speed' ? 'Target speed kt' : reference === 'standard' ? 'Target flight level' : 'Target altitude ft QNH';
        const label = input.closest('label');
        if (label?.firstChild?.nodeType === 3) label.firstChild.textContent = caption;
        input.setAttribute('aria-label', caption);
    }
}
function render() {
    if (!view)
        return;
    refreshControllerVoice();
    // The server's initial sample supplies chart settings, but is not the
    // instructor's starting traffic until Create or Load finishes successfully.
    const preparing = startingTrafficPending(), v = preparing ? { ...view, roster: [], aircraft: [] } : view;
    if (sessionStorage.getItem('reds-procedural-draft-exercise') !== v.exerciseId) {
        drafts.clear();
        sessionStorage.removeItem('reds-procedural-drafts');
        sessionStorage.setItem('reds-procedural-draft-exercise', v.exerciseId);
        for (const formId of ['route-form', 'criterion-form', 'clearance-form', 'transmit-form']) {
            const f = $(formId);
            f.reset();
            delete f.dataset.editId;
            delete f.dataset.exerciseId;
        }
        clearanceFields();
        updateTransmitForm();
        commandDrafts.clear();
        assignmentDrafts.clear(); assignmentDraftIdentity = ''; draftCommandKey = '';
        trailHistory.clear();
        lastElapsed = -1;
        selected = '';
        conditionAircraft = '';
        conditionDirty.clear();
        dfSettingsDirty.clear();
        environmentDirty.clear();
        settingsLoaded = false;
        hiddenAreas.clear();
        hiddenRoutes.clear();
        signatures.delete('area-layer-controls');
        signatures.delete('route-layer-controls');
    }
    v.roster = v.roster || [];
    v.routes = v.routes || [];
    v.fixes = v.fixes || [];
    text('exercise-title', preparing ? 'Prepare airspace' : v.title);
    if (session?.role === 'instructor') {
        text('scope-title', preparing ? 'PREPARE AIRSPACE · CREATE STARTING TRAFFIC WHEN READY' : 'INSTRUCTOR TRUTH · CONTINUOUS TRAFFIC');
        text('scope-caption', preparing ? 'Prepare the chart, then return to traffic setup and select Create exercise.' : 'Click: transmit · double left/right: turn · middle: stop · drag: pan · Ctrl + scroll: zoom');
    }
    text('clock', clock(v.elapsed));
    text('clock-state', v.terminated ? 'ENDED' : v.running ? 'RUNNING' : 'PAUSED');
    $('clock-state').classList.toggle('live', v.running);
    document.body.classList.toggle('exercise-running', v.running);
    if (v.running && focusExerciseId !== v.exerciseId) { setWorkspaceOptions(false); focusExerciseId = v.exerciseId; }
    if (session?.role === 'instructor' && !preparing) trafficReview.record(v);
    text('mode-label', 'PROCEDURAL STUDIO');
    renderApproachReference();
    text('fleet-count', preparing ? 'Traffic setup required' : `${v.roster.length} / 20`);
    renderClockControls();
    const nextChart = JSON.stringify([v.environment.aerodromeName, v.environment.chartOrigin]);
    if (nextChart !== chartIdentity) {
        chartIdentity = nextChart;
        settingsLoaded = false;
        environmentDirty.clear();
        pan = { x: 0, y: 0 };
        display.routes = true;
        hiddenRoutes.clear();
        document.querySelectorAll('[data-layer="routes"]').forEach(c => c.checked = true);
    }
    if (!settingsLoaded) {
        settingsLoaded = true;
        range = v.environment.rangeNm;
        syncRange();
        for (const k of ['widthNm', 'originXPct', 'originYPct', 'rotationDeg', 'opacity'])
            field('map-form', k).value = String(v.environment.map[k]);
        field('preset-form', 'mode').value = v.mode;
    }
    syncEnvironmentInputs();
    if (!v.roster.some(a => a.id === selected)) {
        selected = v.roster[0]?.id || '';
        loadStrip();
    }
    renderFleet();
    renderSelection();
    options('.fix-select', v.fixes);
    options('.route-select', v.routes.map(r => ({ id: r.id, name: r.name })));
    options('.aircraft-select', v.roster.map(a => ({ id: a.id, name: a.callsign })));
    const rs = (v.reports || []).filter(r => !selected || r.aircraftId === selected).slice(-40).reverse();
    changeList('reports', rs, () => rs.length ? rs.map(r => record(r.callsign, r.text, `${clock(r.elapsed)} · ${r.source || 'PILOT REPORT'}`)) : [empty('No delivered report for this aircraft.')]);
    const calls = (v.calls || []).slice(-40).reverse();
    changeList('calls', calls, () => calls.length ? calls.map(c => {
        const e = record(`${aircraftName(c.aircraftId)} · ${c.status}`, c.text, clock(c.elapsed));
        if (c.status === 'pending')
            e.append(actionButton('Prepare instruction', async () => { choose(c.aircraftId); linkedCallId = c.id; tab('pilot'); document.querySelector('.pilot-detail').open = true; renderLinkedCall(); clearanceFields(); }), actionButton('Acknowledge only', () => command('call-handled', { id: c.id })));
        return e;
    }) : [empty('No controller calls awaiting the pilot.')]);
    const pendingCalls = calls.filter(c => c.status === 'pending');
    text('incoming-count', pendingCalls.length ? `${pendingCalls.length} incoming` : 'Calls');
    $('incoming-calls-open').classList.toggle('has-calls', pendingCalls.length > 0);
    renderLinkedCall();
    changeList('route-list', [v.routes, v.fixes, v.routes.map(r => routeWindowOpen(r, v.elapsed))], () => v.routes.map(r => {
        const e = record(r.name, `${r.kind.toUpperCase()} · ${r.fixIds.map((id) => v.fixes.find(f => f.id === id)?.name || id).join(' → ')}`, `${routeWindowOpen(r, v.elapsed) ? 'WINDOW OPEN' : 'UNAVAILABLE'} · ${r.kind === 'conditional' ? `elapsed ${r.availableFrom}–${r.availableUntil || 'unlimited'} sec · ` : ''}${r.minAltitudeFt}–${r.maxAltitudeFt} ft`);
        e.append(actionButton(r.active ? 'Close' : 'Open', () => command('route-upsert', { ...r, active: !r.active })), actionButton('Edit', async () => {
            for (const k of ['name', 'kind', 'availableFrom', 'availableUntil', 'minAltitudeFt', 'maxAltitudeFt', 'source', 'reference', 'levelLimits', 'effectiveInfo'])
                field('route-form', k).value = String(r[k] ?? '');
            field('route-form', 'fixNames').value = r.fixIds.map((id) => v.fixes.find(f => f.id === id)?.name || id).join(', ');
            field('route-form', 'active').checked = r.active;
            $('route-form').dataset.editId = r.id;
            $('route-form').dataset.exerciseId = v.exerciseId;
        }), actionButton('Delete', async () => {
            if (confirm(`Delete route ${r.name}?`))
                await command('route-delete', { id: r.id });
        }));
        if (v.environment.publishedAirspace?.routes?.some(route => route.id === r.id)) for (const button of [...e.querySelectorAll('button')].slice(1)) { button.disabled = true; button.title = 'Published reference is read-only. Use Declutter to hide it.'; }
        return e;
    }));
    const criteria = v.criteria || [];
    changeList('criteria', criteria, () => criteria.length ? criteria.map(c => {
        const e = record(`${aircraftName(c.aircraftA)} / ${aircraftName(c.aircraftB)} · ${c.kind}`, `${c.minimum} ${c.unit} · ${c.assessment}\n${c.reference}\n${c.applicability}\nEvidence: ${c.evidence}`, c.notes);
        if (session?.role === 'instructor')
            e.append(actionButton('Edit assessment', async () => {
                for (const k of ['kind', 'aircraftA', 'aircraftB', 'minimum', 'unit', 'reference', 'applicability', 'evidence', 'assessment', 'notes', 'expiresAt'])
                    field('criterion-form', k).value = String(c[k] ?? '');
                $('criterion-form').dataset.editId = c.id;
                $('criterion-form').dataset.exerciseId = v.exerciseId;
            }), actionButton('Remove', () => command('criterion-delete', { id: c.id })));
        return e;
    }) : [empty('The instructor can define separation objectives for this exercise.')]);
    const alerts = v.alerts || [];
    changeList('alerts', alerts, () => alerts.length ? alerts.map(a => record(a.kind, a.text, 'Instructor measurement cue', true)) : [empty('No configured proximity cue is currently triggered.')]);
    const events = (v.events || []).slice(-120).reverse();
    changeList('events', events, () => events.map(e => record(e.kind, e.text, clock(e.elapsed))));
    if (v.elapsed < lastElapsed) {
        trailHistory.clear();
        ruler = [];
    }
    if (v.elapsed !== lastElapsed && v.aircraft) {
        for (const a of v.aircraft) {
            if (a.status === 'scheduled')
                continue;
            const trail = trailHistory.get(a.id) || [];
            trailHistory.set(a.id, recordTrail(trail, { x: a.xNm, y: a.yNm, t: v.elapsed }));
        }
    }
    lastElapsed = v.elapsed;
    const trainingReference = v.environment.magneticVariationKnown === false;
    text('mag-reference-note', trainingReference ? `TRAINING REF ${v.environment.trainingMagneticVariationDeg ?? 0}°E` : `MAG REF ${v.environment.magneticVariationDeg || 0}°E`);
    if (!dfSettingsDirty.has('dfHoldSeconds'))
        field('df-settings', 'dfHoldSeconds').value = String(v.environment.dfHoldSeconds || 2);
    if (!dfSettingsDirty.has('trainingMagneticVariationDeg'))
        field('df-settings', 'trainingMagneticVariationDeg').value = String(v.environment.trainingMagneticVariationDeg ?? 0);
    text('fleet-station', `${v.environment.stationName || 'NAV0'} · reference station`);
    text('reference-note', `True north map · MSL altitude · ${v.environment.magneticVariationKnown === false ? 'magnetic reference not set' : `training variation ${v.environment.magneticVariationDeg}°E`}`);
    void updateMap(v.environment.map?.imageId || '');
    chartWorkshop.render();
    mapWorkshop.render();
    renderLayerLists();
    renderRadio();
    draw();
}
function currentDF() {
    if (!view?.df || startingTrafficPending())
        return null;
    const age = performance.now() - receivedAt;
    return age > view.df.remainingMs ? null : view.df;
}
function renderRadio() {
    if (!view)
        return;
    const r = startingTrafficPending() ? {} : view.radio || {};
    const valid = (performance.now() - receivedAt) < (Number(r.remainingMs) || 0);
    const phase = valid ? r.phase : 'idle';
    text('radio-state', (phase || 'idle').toUpperCase());
    text('radio-caption', r.text || 'Awaiting an aircraft transmission.');
    if (phase === 'transmitting' && r.id && r.id !== lastAudio) {
        lastAudio = r.id;
        if ($('audio-enable').checked)
            speak(String(r.text), Math.max(1, Number(r.remainingMs) / 1000));
    }
    if (phase !== 'transmitting' && window.speechSynthesis?.speaking)
        window.speechSynthesis.cancel();
}
function localVoice() { return window.speechSynthesis?.getVoices().find(v => v.localService && /^en[-_]/i.test(v.lang)); }
function speak(caption, duration = 6) {
    if (document.hidden || controllerMic?.isCapturing() || !('speechSynthesis' in window))
        return;
    window.speechSynthesis.cancel();
    const voice = localVoice();
    if (!voice) {
        text('audio-status', 'No installed English voice is available. Pilot captions remain active.');
        return;
    }
    const utterance = new SpeechSynthesisUtterance(caption);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.volume = window.ATSSuiteSettings?.getAudio()?.pilotVolume ?? 1;
    utterance.rate = Math.min(1.5, Math.max(.85, caption.split(/\s+/).length / (duration * 2.6)));
    utterance.onerror = () => text('audio-status', 'Audio unavailable; pilot captions and D/F continue.');
    window.speechSynthesis.speak(utterance);
    text('audio-status', `Installed voice · ${voice.name}`);
}
async function updateMap(id) {
    if ((!mapLoading && mapId === id && (!id || mapImage)) || (id && mapLoading === id))
        return;
    const stamp = ++mapGeneration;
    mapLoading = id;
    mapImage = null;
    if (!id) {
        mapId = '';
        mapLoading = '';
        if (mapURL)
            URL.revokeObjectURL(mapURL);
        mapURL = '';
        text('map-state', 'No map overlay.');
        draw();
        return;
    }
    const auth = session;
    if (!auth)
        return;
    try {
        const res = await fetch(`/api/procedural/map/${id}`, { headers: { Authorization: `Bearer ${auth.token}` } });
        if (!res.ok)
            throw new Error('Map image could not be loaded.');
        const blob = await res.blob();
        if (stamp !== mapGeneration || auth !== session)
            return;
        const url = URL.createObjectURL(blob), img = new Image();
        img.src = url;
        await img.decode();
        if (stamp !== mapGeneration || auth !== session) {
            URL.revokeObjectURL(url);
            return;
        }
        if (mapURL)
            URL.revokeObjectURL(mapURL);
        mapURL = url;
        mapImage = img;
        mapId = id;
        mapLoading = '';
        text('map-state', `Local map loaded · ${img.naturalWidth} × ${img.naturalHeight}`);
        draw();
    }
    catch (e) {
        if (stamp === mapGeneration) {
            mapLoading = '';
            text('map-state', e.message);
        }
    }
}
const canvas = $('scope'), ctx = canvas.getContext('2d');
function geometry() { const width = canvas.clientWidth || 600, height = canvas.clientHeight || 500; return { width, height, scale: Math.min(width, height) / (range * 2.3), cx: width / 2 + pan.x, cy: height / 2 + pan.y }; }
const studentPlotPanel = make('details', undefined, 'student-estimate-panel');
studentPlotPanel.id = 'student-estimate-panel'; studentPlotPanel.hidden = true;
studentPlotPanel.append(make('summary', 'Estimate aircraft position · dots & callsigns'));
const studentPlotting = createStudentPlotting({ canvas, screenToPoint: position,
    projectPoint: (x,y) => { const g=geometry(); return [g.cx+x*g.scale,g.cy-y*g.scale]; }, requestDraw: draw,
    sessionKey: () => {
        if (!view || session?.role !== 'student') return '';
        let id = sessionStorage.getItem('ats-student-plot-identity');
        if (!id) { id=crypto.randomUUID(); sessionStorage.setItem('ats-student-plot-identity', id); }
        return `${view.exerciseId}:${session.cloud?.clientId || id}:${session.name || ''}`;
    }
});
studentPlotting.mount(studentPlotPanel); studentPlotting.setEnabled(false);
$('scope-wrap').append(studentPlotPanel);
globalThis.ATCSuiteWorkspace?.bindShell({root:$('desk'),scope:canvas,shelf:$('instructor-control-shelf'),actions:$('clock-controls'),onLogout:logoutToHome,
    hasAttempt:()=>Boolean(session && (stage !== 'setup' && stage !== 'entry' || view?.running || view?.elapsed > 0 || view?.terminated))});
Promise.resolve().then(syncPreparationControls);
const sweep = createRadarSweep($('scope-plot'), () => ({ visible: stage === 'desk' && !!view, enabled: display.sweep, running: !!view?.running, rpm: display.sweepRpm, range, exerciseId: view?.exerciseId, xNm: view?.environment.stationXNm, yNm: view?.environment.stationYNm }), geometry);
// Keep the scope usable if its optional shared drawing helper is unavailable.
// This fallback follows the same east/north NM contract as the engine/helper.
function scopeRunwayGeometry(env) {
    if (globalThis.ATCScopeVisuals?.runwayGeometry) return globalThis.ATCScopeVisuals.runwayGeometry(env);
    const heading = (env.runwayHeadingDeg ?? 0) * Math.PI / 180, ux = Math.sin(heading), uy = Math.cos(heading);
    const lengthNm = env.runwayLengthNm ?? 3 / 1.852, offset = env.runwayOffsetNm ?? .15;
    const arp = env.chartOrigin && !env.drawnARP ? { xNm: 0, yNm: 0 } : { xNm: env.stationXNm || 0, yNm: env.stationYNm || 0 };
    const centre = Number.isFinite(env.runwayCenterXNm) && Number.isFinite(env.runwayCenterYNm) ? { xNm: env.runwayCenterXNm, yNm: env.runwayCenterYNm } : { xNm: arp.xNm + uy * offset, yNm: arp.yNm - ux * offset };
    return { arp, centre, ux, uy, lengthNm, threshold: { xNm: centre.xNm - ux * lengthNm / 2, yNm: centre.yNm - uy * lengthNm / 2 }, farThreshold: { xNm: centre.xNm + ux * lengthNm / 2, yNm: centre.yNm + uy * lengthNm / 2 } };
}
function scopeApproachPoint(env, nm) {
    const runway = scopeRunwayGeometry(env);
    return { xNm: runway.threshold.xNm - runway.ux * nm, yNm: runway.threshold.yNm - runway.uy * nm };
}
function draw() {
    sweep.update();
    $('approach-marks').setAttribute('aria-pressed', String(display.approach));
    text('approach-marks', display.approach ? 'Hide approach marks' : 'Show approach marks');
    const g = geometry(), ratio = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(g.width * ratio) || canvas.height !== Math.round(g.height * ratio)) {
        canvas.width = Math.round(g.width * ratio);
        canvas.height = Math.round(g.height * ratio);
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = '#111416';
    ctx.fillRect(0, 0, g.width, g.height);
    if (!view) {
        drawHoming(null);
        return;
    }
    const p = (x, y) => [g.cx + x * g.scale, g.cy - y * g.scale];
    const line = (x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
    const env = view.environment;
    const compactChartLabels = g.height < 440 || g.width < 900;
    const ringLabelBoxes = [];
    const chartObstacles = globalThis.ATCScopeVisuals?.overlayObstacles(canvas, { document, width: g.width, height: g.height }) || [];
    const [stationX, stationY] = p(env.stationXNm || 0, env.stationYNm || 0);
    const airfield = scopeRunwayGeometry(env);
    if (showMap && mapImage) {
        const m = env.map, w = m.widthNm * g.scale, h = w * mapImage.naturalHeight / mapImage.naturalWidth;
        ctx.save();
        ctx.translate(g.cx, g.cy);
        ctx.rotate(m.rotationDeg * Math.PI / 180);
        ctx.globalAlpha = m.opacity;
        ctx.drawImage(mapImage, -w * m.originXPct / 100, -h * m.originYPct / 100, w, h);
        ctx.restore();
    }
    ctx.font = '12px PlexMono,monospace';
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#363c40';
    ctx.fillStyle = '#8c969e';
    if (display.rings) {
        const visuals = globalThis.ATCScopeVisuals;
        if (visuals) visuals.drawRangeRings(ctx, { rangeNm: range, spacingNm: display.ringSpacing, scale: g.scale,
            cx: stationX, cy: stationY, width: g.width, height: g.height, font: '11px PlexMono,monospace',
            obstacles: chartObstacles, labelBoxes: ringLabelBoxes });
        else {
            const distances = [];
            for (let distance = display.ringSpacing; distance <= range; distance += display.ringSpacing) distances.push(distance);
            if (distances.at(-1) !== range) distances.push(range);
            for (const distance of distances) {
                const rad = distance * g.scale;
                ctx.beginPath(); ctx.arc(stationX, stationY, rad, 0, Math.PI * 2); ctx.stroke();
                ctx.fillText(`${distance} NM`, stationX + 6, stationY - rad + 12);
            }
        }
        ctx.strokeStyle = '#252a2e';
        line(stationX, 0, stationX, g.height);
        line(0, stationY, g.width, stationY);
        for (let a = 0; a < 360; a += 10) {
            const rad = a * Math.PI / 180, r = range * g.scale;
            ctx.strokeStyle = '#50585e';
            line(stationX + Math.sin(rad) * r, stationY - Math.cos(rad) * r, stationX + Math.sin(rad) * (r - (a % 30 === 0 ? 9 : 4)), stationY - Math.cos(rad) * (r - (a % 30 === 0 ? 9 : 4)));
            if (a % 30 === 0) {
                ctx.fillStyle = '#8c969e';
                ctx.textAlign = 'center';
                ctx.fillText(pad(a), stationX + Math.sin(rad) * (r + 14), stationY - Math.cos(rad) * (r + 14) + 3);
            }
        }
        ctx.textAlign = 'left';
    }
    const visibleAreas = (view.areas || []).filter(a => !hiddenAreas.has(a.id));
    if (display.areas)
        drawAreas(ctx, visibleAreas, p, display.areaLabels && !compactChartLabels ? (range > 100 ? 'name' : 'full') : false);
    const stationName = (env.stationName || 'ARP').split(' ')[0];
    const atARP = Math.hypot(airfield.arp.xNm - (env.stationXNm || 0), airfield.arp.yNm - (env.stationYNm || 0)) <= .001;
    const stationLabel = atARP && stationName !== 'ARP' ? `ARP / ${stationName}` : stationName;
    const navigationLabels = [...chartObstacles, ...ringLabelBoxes,
        { x: stationX - 6, y: stationY - 24, width: ctx.measureText(stationLabel).width + 24, height: 30 }];
    const chartLabel = (text, x, y, color) => {
        const lines = String(text).split('\n');
        const box = reserveLabel({ x, y }, Math.max(...lines.map(line => ctx.measureText(line).width)), g.width, g.height, navigationLabels, lines.length * 14 + 2);
        if (!box) return false;
        ctx.fillStyle = '#111416'; ctx.fillRect(box.x, box.y, box.width, box.height);
        ctx.fillStyle = color;
        lines.forEach((line, i) => ctx.fillText(line, box.x + 4, box.y + 12 + i * 14));
        return true;
    };
    if (display.areas && display.areaLabels && compactChartLabels) {
        // Name-only compact labels share the route collision map. Reserve the
        // selected LFA first, while keeping every source boundary unchanged.
        const selectedLfa = env.publishedAirspace?.lfaId;
        const ordered = [...visibleAreas].sort((a, b) => Number(b.id === selectedLfa) - Number(a.id === selectedLfa));
        for (const area of ordered) {
            if (!area.points?.length) continue;
            const points = area.points.map(point => p(point.xNm, point.yNm));
            const candidates = [[points.reduce((sum, point) => sum + point[0], 0) / points.length,
                points.reduce((sum, point) => sum + point[1], 0) / points.length], ...points];
            const color = area.kind === 'control-zone' ? '#74bdd1' : '#e77b81';
            for (const [x, y] of candidates) if (chartLabel(area.name, x, y, color)) break;
        }
    }
    if (display.routes) {
        const fixesById = new Map(view.fixes.map(f => [f.id, f]));
        const routeFixIds = new Set(view.routes.flatMap(r => r.fixIds));
        const shownFixes = new Set();
        const coordinateLabels = new Map();
        const label = chartLabel;
        for (const route of view.routes) {
            if (hiddenRoutes.has(route.id))
                continue;
            ctx.save();
            const open = routeWindowOpen(route, view.elapsed);
            ctx.strokeStyle = open ? '#568a67' : '#555e59';
            ctx.setLineDash(!open ? [2, 7] : route.kind === 'conditional' ? [7, 6] : []);
            ctx.lineWidth = 1;
            const fixes = route.fixIds.map((id) => fixesById.get(id)).filter(Boolean);
            fixes.forEach(f => shownFixes.add(f.id));
            drawRouteChart(ctx, route, view.fixes, p, {
                width: g.width, height: g.height, label,
                showLabels: display.routeLabels,
                compactLabels: compactChartLabels,
                color: open ? '#a5c4ac' : '#8e9691'
            });
            if (route.coordinateOrigin && !compactChartLabels)
                for (const [id, text] of routePointLabels(route, view.fixes)) coordinateLabels.set(id, text);
            ctx.restore();
        }
        for (const f of view.fixes) {
            if ((f.id.startsWith('aip-') || routeFixIds.has(f.id)) && !shownFixes.has(f.id))
                continue;
            const [x, y] = p(f.xNm, f.yNm);
            if (x < -5 || y < -5 || x > g.width + 5 || y > g.height + 5)
                continue;
            ctx.strokeStyle = '#80b4bd';
            ctx.beginPath();
            ctx.moveTo(x, y - 4);
            ctx.lineTo(x + 4, y + 3);
            ctx.lineTo(x - 4, y + 3);
            ctx.closePath();
            ctx.stroke();
            if (display.fixLabels && range <= 60) {
                label(f.name, x, y, '#a9c5ca');
                if (coordinateLabels.has(f.id)) label(coordinateLabels.get(f.id), x, y + 17, '#8fadb5');
            }
        }
    }
    if (display.runway) {
        if (env.publishedAirspace?.layerVisibility?.runways !== false) for (const reference of env.publishedAirspace?.runways || []) {
            if (!Array.isArray(reference.points) || reference.points.length < 2) continue;
            ctx.save(); ctx.setLineDash([]); ctx.lineCap = 'butt'; ctx.strokeStyle = '#a8adb2';
            ctx.lineWidth = Math.max(2, Math.min(20, (reference.widthNm || .025) * g.scale));
            ctx.beginPath(); ctx.moveTo(...p(reference.points[0].xNm, reference.points[0].yNm));
            for (const vertex of reference.points.slice(1)) ctx.lineTo(...p(vertex.xNm, vertex.yNm));
            ctx.stroke();
            const [x, y] = p(reference.points[0].xNm, reference.points[0].yNm), text = `PUBLISHED RWY ${reference.name}`;
            const box = x >= 0 && x <= g.width && y >= 0 && y <= g.height ? reserveLabel({ x, y: y + 38 }, ctx.measureText(text).width, g.width, g.height, navigationLabels, 16) : null;
            if (box) { ctx.fillStyle = '#111416'; ctx.fillRect(box.x, box.y, box.width, box.height); ctx.fillStyle = '#d3d8dc'; ctx.fillText(text, box.x + 4, box.y + 12); }
            ctx.restore();
        }
        const runway = airfield;
        if (globalThis.ATCScopeVisuals?.drawRunwayStrip) globalThis.ATCScopeVisuals.drawRunwayStrip(ctx, env, p, g.scale);
        else {
            ctx.save(); ctx.setLineDash([]); ctx.lineCap = 'butt'; ctx.strokeStyle = '#91979c'; ctx.lineWidth = Math.max(5, 45 / 1852 * g.scale);
            line(...p(runway.threshold.xNm, runway.threshold.yNm), ...p(runway.farThreshold.xNm, runway.farThreshold.yNm));
            ctx.strokeStyle = '#e5e8ea'; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
            line(...p(runway.threshold.xNm, runway.threshold.yNm), ...p(runway.farThreshold.xNm, runway.farThreshold.yNm)); ctx.restore();
        }
        ctx.save(); ctx.lineWidth = 1; ctx.strokeStyle = '#829098'; ctx.setLineDash([4, 5]);
        const first = p(runway.threshold.xNm, runway.threshold.yNm), end = scopeApproachPoint(env, 12);
        line(...first, ...p(end.xNm, end.yNm)); ctx.restore();
        if (env.publishedAirspace) {
            const text = `EXERCISE RWY ${pad(env.runwayHeadingDeg || 0)}`, box = reserveLabel({ x: first[0], y: first[1] }, ctx.measureText(text).width, g.width, g.height, navigationLabels, 16);
            if (box) { ctx.fillStyle = '#111416'; ctx.fillRect(box.x, box.y, box.width, box.height); ctx.fillStyle = '#d3d8dc'; ctx.fillText(text, box.x + 4, box.y + 12); }
        }
    }
    if (display.approach)
        drawApproachReference(p, g.scale, navigationLabels);
    const showPublishedArp = env.publishedAirspace?.layerVisibility?.arp !== false;
    if (showPublishedArp && Math.hypot(airfield.arp.xNm - (env.stationXNm || 0), airfield.arp.yNm - (env.stationYNm || 0)) > .001) {
        const [x, y] = p(airfield.arp.xNm, airfield.arp.yNm);
        ctx.fillStyle = '#bce0b9'; ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill(); ctx.fillText('ARP', x + 8, y - 8);
    }
    if (showPublishedArp || !atARP) {
        ctx.fillStyle = '#bce0b9';
        ctx.beginPath();
        ctx.arc(stationX, stationY, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillText(stationLabel, stationX + 8, stationY - 8);
    }
    const boundaries = globalThis.ATSPublishedBoundaries;
    if (boundaries && env.referenceBoundaries?.length && env.publishedAirspace?.layerVisibility?.internationalBoundary !== false) boundaries.drawBoundaries(ctx, { features: env.referenceBoundaries,
        project(longitude, latitude) { const local = boundaries.projectGeographic(longitude, latitude, env.chartOrigin); return p(local.xNm, local.yNm); },
        viewport: { x: 0, y: 0, width: g.width, height: g.height }, visibleIds: publishedBoundaryControls?.visibleIds(),
        obstacles: [...navigationLabels, ...(globalThis.ATCScopeVisuals?.overlayObstacles(canvas, { document, width: g.width, height: g.height }) || [])] });
    if (session?.role === 'instructor' && !startingTrafficPending()) {
        const labels = [];
        const symbols = [];
        for (const a of view.aircraft || []) {
            if (a.status === 'scheduled')
                continue;
            const [x, y] = p(a.xNm, a.yNm), active = a.id === selected, color = active ? '#ffd66e' : '#7ee8fa';
            if (display.trails) {
                const dots = trailDots(trailHistory.get(a.id) || [], { x: a.xNm, y: a.yNm, t: view.elapsed }, trailSpacing(g.scale, a.speedKt), display.trailCount);
                dots.forEach((dot, i) => {
                    const [tx, ty] = p(dot.x, dot.y);
                    ctx.fillStyle = color;
                    ctx.globalAlpha = Math.max(.25, .9 - i * .045);
                    ctx.beginPath();
                    ctx.arc(tx, ty, 2.5, 0, Math.PI * 2);
                    ctx.fill();
                });
                ctx.globalAlpha = 1;
            }
            symbols.push({ x, y });
            if (globalThis.ATCScopeVisuals) globalThis.ATCScopeVisuals.drawAircraftGlyph(ctx, { x, y, headingDeg: a.headingDeg, aircraftType: a.type, color, selected: active });
            else {
                ctx.save(); ctx.translate(x, y); ctx.rotate(a.headingDeg * Math.PI / 180);
                ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(5, 5); ctx.lineTo(0, 3); ctx.lineTo(-5, 5); ctx.closePath(); ctx.fill(); ctx.restore();
                if (active) { ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.stroke(); }
            }
            const rad = a.headingDeg * Math.PI / 180;
            if (display.vectors) {
                ctx.strokeStyle = color; ctx.lineWidth = 1;
                const stopped = ['ground', 'stopped'].includes(a.mode);
                const airborne = !stopped && !['taxi', 'line-up'].includes(a.mode) && a.status !== 'takeoff-roll' && a.status !== 'landed';
                const options = { headingDeg: a.headingDeg, speedKt: stopped ? 0 : a.speedKt, airborne,
                    windDirectionDeg: env.windDirectionDeg, windSpeedKt: env.windSpeedKt };
                const wind = airborne ? (env.windSpeedKt || 0) / 60 : 0, windRad = ((env.windDirectionDeg || 0) + 180) * Math.PI / 180;
                const vector = globalThis.ATCScopeVisuals?.minuteVectorNm?.(options) || {
                    xNm: Math.sin(rad) * options.speedKt / 60 + Math.sin(windRad) * wind,
                    yNm: Math.cos(rad) * options.speedKt / 60 + Math.cos(windRad) * wind };
                line(x, y, x + vector.xNm * g.scale, y - vector.yNm * g.scale);
            }
            if (display.labels)
                labels.push({ a, x, y, active, color });
        }
        drawTrafficLabels(labels, g.width, g.height, symbols);
    }
    const df = currentDF();
    if (df?.valid && df.qteDeg != null) {
        const rad = df.qteDeg * Math.PI / 180;
        ctx.strokeStyle = df.phase === 'hold' ? '#b88c40' : '#f7ca72';
        ctx.lineWidth = 2;
        line(stationX, stationY, stationX + Math.sin(rad) * Math.max(g.width, g.height) * 3, stationY - Math.cos(rad) * Math.max(g.width, g.height) * 3);
        text('station-radial', `${env.stationName || 'NAV0'} ${env.stationType === 'vor' ? 'RADIAL' : 'BEARING'} ${pad(df.qdmDeg == null ? df.qteDeg : df.qdmDeg + 180)}°${df.qdmDeg == null ? 'T' : 'M'}${df.magneticReference === 'training' ? ' TRAINING' : ''} · ${df.phase.toUpperCase()}`);
    }
    if (ruler.length) {
        ctx.strokeStyle = '#e4d6a0';
        ctx.fillStyle = '#e4d6a0';
        const [a, b] = p(ruler[0].x, ruler[0].y);
        ctx.beginPath();
        ctx.arc(a, b, 4, 0, Math.PI * 2);
        ctx.stroke();
        if (ruler.length === 2) {
            const [c, d] = p(ruler[1].x, ruler[1].y), dx = ruler[1].x - ruler[0].x, dy = ruler[1].y - ruler[0].y;
            ctx.setLineDash([4, 4]);
            line(a, b, c, d);
            ctx.setLineDash([]);
            ctx.fillText(`${pad(Math.atan2(dx, dy) * 180 / Math.PI)}°T / ${Math.hypot(dx, dy).toFixed(1)} NM`, (a + c) / 2 + 8, (b + d) / 2 - 8);
        }
    }
    if (!df?.valid)
        text('station-radial', 'No transmission');
    chartWorkshop.draw?.(ctx, p);
    if (session?.role === 'student') studentPlotting.draw(ctx);
    drawHoming(df);
}
function approachPoints() {
    if (!view)
        return [];
    return Array.from({ length: 16 }, (_, i) => i <= 10 ? i / 2 : i - 5).map(nm => ({ nm, ...scopeApproachPoint(view.environment, nm) }));
}
function drawApproachReference(p, scale, occupied) {
    if (!view)
        return;
    const env = view.environment, heading = env.runwayHeadingDeg * Math.PI / 180, points = approachPoints();
    ctx.save();
    ctx.strokeStyle = '#c0cbd3';
    ctx.fillStyle = '#d7e2e8';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    points.forEach((point, i) => { const [x, y] = p(point.xNm, point.yNm); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.stroke();
    ctx.setLineDash([]);
    for (const point of points) {
        const [x, y] = p(point.xNm, point.yNm), width = canvas.clientWidth, height = canvas.clientHeight;
        if (x < 0 || y < 0 || x > width || y > height)
            continue;
        ctx.beginPath();
        ctx.moveTo(x - Math.cos(heading) * 5, y - Math.sin(heading) * 5);
        ctx.lineTo(x + Math.cos(heading) * 5, y + Math.sin(heading) * 5);
        ctx.stroke();
        if (point.nm % 1 && scale < 30 || point.nm && scale < 25 && point.nm % 2)
            continue;
        const reference = approachReference(point.nm, env.aerodromeElevationFt, env.thresholdCrossingHeightFt || 0);
        const caption = point.nm ? `${point.nm} NM / ${Math.round(reference.altitudeFt / 10) * 10} FT` : 'THR';
        const box = reserveLabel({ x, y }, ctx.measureText(caption).width, width, height, occupied);
        if (box) {
            ctx.fillStyle = '#111416';
            ctx.fillRect(box.x, box.y, box.width, box.height);
            ctx.fillStyle = '#d7e2e8';
            ctx.fillText(caption, box.x + 4, box.y + 12);
        }
    }
    ctx.restore();
}
function renderApproachReference() {
    if (!view)
        return;
    const env = view.environment, tl = env.transitionLevel ? `FL ${String(Math.round(env.transitionLevel)).padStart(3, '0')}` : '—', ta = env.transitionAltitudeFt ? `${env.transitionAltitudeFt} FT` : '—';
    text('operational-reference', `QNH ${env.qnhHpa} hPa · TL ${tl} · TA ${ta}`);
    const signature = JSON.stringify([env.qnhHpa, env.transitionLevel, env.transitionAltitudeFt, env.aerodromeElevationFt, env.thresholdCrossingHeightFt, env.runwayHeadingDeg]);
    if (signatures.get('approach-reference') === signature)
        return;
    signatures.set('approach-reference', signature);
    text('approach-reference-settings', `QNH ${env.qnhHpa} hPa · elevation ${env.aerodromeElevationFt} FT · threshold crossing height ${env.thresholdCrossingHeightFt || 0} FT\nTL ${tl} · TA ${ta} · inbound ${pad(env.runwayHeadingDeg)}°T`);
    $('approach-reference-rows').replaceChildren(...approachPoints().reverse().map(({nm}) => {
        const values = approachReference(nm, env.aerodromeElevationFt, env.thresholdCrossingHeightFt || 0), row = document.createElement('tr');
        for (const value of [nm === 0 ? 'THR' : `${nm} NM`, `${Math.round(values.altitudeFt / 10) * 10}`, `${Math.round(values.heightFt / 10) * 10}`])
            row.append(make('td', value));
        return row;
    }));
}
function drawTrafficLabels(labels, width, height, symbols = labels) {
    const visuals = globalThis.ATCScopeVisuals;
    if (visuals) {
        ctx.save(); ctx.font = '11px PlexMono,monospace';
        const aircraft = labels.map(({a, x, y, active, color}) => ({ id: a.id, callsign: a.callsign, x, y, selected: active, color,
            details: [Math.round(a.altitudeFt) + ' FT  ' + Math.round(a.speedKt) + ' KT', pad(a.headingDeg) + ' H ' + String(a.mode || '').toUpperCase()] }));
        const items = visuals.aircraftLabels(aircraft, { mode: display.labelMode, measure: text => ctx.measureText(text).width });
        const placements = visuals.placeAircraftLabels(items, { width, height, aircraft: symbols,
            obstacles: visuals.overlayObstacles(canvas, { document, width, height }) });
        visuals.drawAircraftLabels(ctx, placements, { font: '11px PlexMono,monospace' }); ctx.restore();
        return;
    }
    if (display.labelMode === 'off') return;
    const occupied = [];
    const scopeBounds = canvas.getBoundingClientRect(), homingBounds = $('homing').getBoundingClientRect();
    occupied.push({ x: homingBounds.left - scopeBounds.left, y: homingBounds.top - scopeBounds.top, width: homingBounds.width, height: homingBounds.height });
    for (const { a, x, y, active, color } of labels.sort((a, b) => Number(b.active) - Number(a.active))) {
        if (x < 0 || y < 0 || x > width || y > height)
            continue;
        const lines = [a.callsign];
        if (active || display.labelMode === 'all')
            lines.push(Math.round(a.altitudeFt) + ' FT  ' + Math.round(a.speedKt) + ' KT', pad(a.headingDeg) + ' H ' + a.mode.toUpperCase());
        const w = Math.max(...lines.map(t => ctx.measureText(t).width)) + 10, h = lines.length * 15 + 5;
        let box;
        for (const dy of [-18, 25, -55, 60, -92, 98])
            for (const dx of [14, -w - 14, 45, -w - 45]) {
                if (box)
                    break;
                const candidate = { x: x + dx, y: y + dy, width: w, height: h };
                if (candidate.x < 5 || candidate.y < 5 || candidate.x + w > width - 5 || candidate.y + h > height - 5)
                    continue;
                if (!occupied.some(o => candidate.x < o.x + o.width + 4 && candidate.x + w + 4 > o.x && candidate.y < o.y + o.height + 4 && candidate.y + h + 4 > o.y))
                    box = candidate;
            }
        if (!box)
            box = { x: Math.max(5, Math.min(width - w - 5, x + 14)), y: Math.max(5, Math.min(height - h - 5, y - 18)), width: w, height: h };
        occupied.push(box);
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = .7;
        ctx.globalAlpha = .6;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(box.x + (box.x < x ? w : 0), box.y + h / 2);
        ctx.stroke();
        ctx.globalAlpha = .9;
        ctx.fillStyle = '#171c20';
        ctx.fillRect(box.x, box.y, w, h);
        ctx.globalAlpha = 1;
        ctx.fillStyle = color;
        lines.forEach((t, i) => ctx.fillText(t, box.x + 5, box.y + 13 + i * 15));
        ctx.restore();
    }
}
function drawHoming(df) {
    const c = $('homing-dial'), d = c.getContext('2d'), w = c.width, h = c.height, cx = w / 2, cy = h / 2 + 8, r = 52;
    d.clearRect(0, 0, w, h);
    d.strokeStyle = '#345846';
    d.fillStyle = '#84a17c';
    d.lineWidth = 1;
    d.font = '8px PlexMono,monospace';
    for (let deg = 0; deg < 360; deg += 10) {
        const a = deg * Math.PI / 180;
        d.beginPath();
        d.moveTo(cx + Math.sin(a) * r, cy - Math.cos(a) * r);
        d.lineTo(cx + Math.sin(a) * (r - (deg % 30 ? 3 : 7)), cy - Math.cos(a) * (r - (deg % 30 ? 3 : 7)));
        d.stroke();
    }
    d.textAlign = 'center';
    d.fillText('N', cx, cy - r - 4);
    d.fillText('E', cx + r + 8, cy + 3);
    d.fillText('W', cx - r - 8, cy + 3);
    const mode = $('bearing-type').value;
    const value = df ? (mode === 'qdm' ? df.qdmDeg : df.qteDeg) : null;
    if (df && df.magneticVariationDeg != null)
        text('mag-reference-note', `${df.magneticReference === 'training' ? 'TRAINING' : 'MAG'} REF ${df.magneticVariationDeg}°E${df.phase === 'hold' ? ' · HELD' : ''}`);
    if (df?.valid && value != null) {
        const a = value * Math.PI / 180;
        d.strokeStyle = '#d1e9ab';
        d.lineWidth = 2;
        d.beginPath();
        d.moveTo(cx - Math.sin(a) * r * .8, cy + Math.cos(a) * r * .8);
        d.lineTo(cx + Math.sin(a) * r * .8, cy - Math.cos(a) * r * .8);
        d.stroke();
        text('bearing', pad(value));
        text('df-source', `${df.callsign} · ${df.phase.toUpperCase()}`);
    }
    else {
        text('bearing', '–––');
        text('df-source', df?.valid && mode === 'qdm' ? 'MAG REF NOT SET' : df ? 'NO VALID BEARING' : 'NO TRANSMISSION');
    }
}
// Scope tools change only the local display, never the exercise state.
const toolsPanel = make('div', undefined, 'scope-options');
toolsPanel.id = 'scope-options';
const toolsBody = make('div', undefined, 'scope-options-body');
for (const [id, label] of Object.entries({ areas: 'Airspace boundaries', areaLabels: 'Boundary names & limits', rings: 'Range rings', routes: 'Routes & fixes', routeLabels: 'Route names, levels & directions', fixLabels: 'Fix names & custom coordinates · local zoom', trails: 'Truth trails', vectors: '1-minute vectors', runway: 'Runway / final', approach: '3° approach marks · NM / altitude' })) {
    const l = make('label', undefined, 'check');
    if (['labels', 'trails', 'vectors'].includes(id))
        l.dataset.instructorTool = '';
    const c = document.createElement('input');
    c.type = 'checkbox';
    c.dataset.layer = id;
    c.checked = display[id];
    c.addEventListener('change', safe(async () => {
        if (id === 'routes' || id === 'areas')
            await saveScopeDisplay({ [`${id}Hidden`]: !c.checked });
        else {
            display[id] = c.checked;
            draw();
        }
    }));
    l.append(c, document.createTextNode(label));
    toolsBody.append(l);
}
const fitTraffic = actionButton('Fit all traffic', async () => {
    if (!view?.aircraft)
        return;
    range = Math.max(10, Math.ceil(Math.max(...view.aircraft.map(a => Math.hypot(a.xNm, a.yNm)), 10) / 10) * 10);
    pan = { x: 0, y: 0 };
    syncRange();
    draw();
});
fitTraffic.dataset.instructorTool = '';
const rulerButton = actionButton('Bearing / range ruler', async () => { display.ruler = !display.ruler; ruler = []; message(display.ruler ? 'Click two scope points to measure.' : 'Ruler off.'); draw(); });
toolsBody.append(fitTraffic, rulerButton);
const sweepRow = make('label', undefined, 'check');
const sweepToggle = document.createElement('input'); sweepToggle.type = 'checkbox'; sweepToggle.checked = display.sweep;
sweepToggle.id = 'sweep-enabled'; sweepRow.append(sweepToggle, document.createTextNode('360° radar sweep'));
sweepToggle.onchange = () => { display.sweep = sweepToggle.checked; sweep.update(); };
const trailLabel = make('label', 'History dots');
const trailCount = document.createElement('select'); trailCount.id = 'trail-count';
for (const n of [5,8,12,16]) trailCount.append(new Option(`${n} dots`, String(n)));
trailCount.value = String(display.trailCount); trailLabel.append(trailCount);
trailCount.onchange = () => { display.trailCount = Number(trailCount.value); draw(); };
toolsBody.append(sweepRow, make('small', '15 RPM · one scan every 4 seconds.'), trailLabel);
const ringLabel = make('label', 'Ring spacing');
const ringSpacing = document.createElement('select'); ringSpacing.id = 'ring-spacing';
for (const interval of [5, 10]) ringSpacing.append(new Option(`${interval} NM`, String(interval)));
ringSpacing.value = String(display.ringSpacing); ringLabel.append(ringSpacing);
ringSpacing.onchange = () => { display.ringSpacing = Number(ringSpacing.value) === 5 ? 5 : 10; draw(); };
const aircraftLabel = make('label', 'Labels'); aircraftLabel.dataset.instructorTool = '';
const aircraftLabels = document.createElement('select'); aircraftLabels.id = 'aircraft-labels';
for (const [value, caption] of [['selected', 'Selected'], ['all', 'All'], ['off', 'Off']]) aircraftLabels.append(new Option(caption, value));
aircraftLabels.value = display.labelMode; aircraftLabel.append(aircraftLabels);
aircraftLabels.onchange = () => { display.labelMode = aircraftLabels.value; display.labels = display.labelMode !== 'off'; draw(); };
toolsBody.append(ringLabel, aircraftLabel);
toolsPanel.append(toolsBody);
$('layer-controls').append(toolsPanel);
for (const group of ['route', 'area']) {
    $(`${group}-search`).addEventListener('input', renderLayerLists);
    $(`${group}-kind`).addEventListener('change', renderLayerLists);
    for (const action of ['show', 'hide', 'only'])
        $(`${group}-${action}`).onclick = safe(() => selectLayers(group, action));
}
const trafficBar = make('div', undefined, 'scope-traffic-bar');
trafficBar.id = 'scope-traffic-bar';
trafficBar.append($('fleet-count'), $('fleet'));
document.querySelector('.scope-toolbar').after(trafficBar);
function syncRange() {
    const s = $('range');
    const ranges = [...new Set([5, 10, 20, 40, 60, 100, 200, 500, 1000, 2000, range])].sort((a, b) => a - b);
    s.replaceChildren(...ranges.map(r => new Option(`${r} NM`, String(r))));
    s.value = String(range);
}
function position(e) { const b = canvas.getBoundingClientRect(), g = geometry(); return { x: (e.clientX - b.left - g.cx) / g.scale, y: -(e.clientY - b.top - g.cy) / g.scale }; }
const gestures = createAircraftGestures({onTransmit: id => { void safe(() => transmitAircraft(id))(); }});
function resetScopePointer() {
    chartWorkshop.cancelSketch?.();
    gestures.reset();
    middleMouseStop?.cancel();
    const capture = pointer?.id;
    pointer = null;
    if (capture !== undefined && canvas.hasPointerCapture(capture)) canvas.releasePointerCapture(capture);
    hideAircraftHover();
}
function hitAircraft(e) {
    return session?.role === 'instructor' && !startingTrafficPending() && !display.ruler
        ? nearestAircraft(view?.aircraft, position(e), geometry().scale, e.pointerType === 'touch' ? 30 : 24) : null;
}
function hideAircraftHover() { $('aircraft-hover').hidden = true; }
function openBoundaryScope() {
    // Entering the editor must not carry an aircraft click or capture into it.
    gestures.reset(); middleMouseStop?.cancel();
    const capture = pointer?.id; pointer = null;
    if (capture !== undefined && canvas.hasPointerCapture(capture)) canvas.releasePointerCapture(capture);
    closeDrawer(false); hideAircraftHover();
    canvas.focus({ preventScroll: true }); canvas.style.cursor = 'crosshair';
}
async function immediateTurn(action, id = selected) {
    if (session?.role !== 'instructor' || startingTrafficPending() || !id || view?.terminated) return;
    gestures.reset();
    return command('clearance', { action }, id);
}
async function transmitAircraft(id = selected) {
    if (session?.role !== 'instructor' || startingTrafficPending() || stage !== 'desk' || !id || id !== selected || view?.terminated || !view?.aircraft?.some(a => a.id === id && a.status !== 'scheduled')) return;
    return command('transmit', { mode: 'df', durationSeconds: 8 }, id);
}
async function quickHeadingTurn(direction) {
    const a = view?.aircraft?.find(a => a.id === selected), input = $('quick-heading');
    if (session?.role !== 'instructor' || startingTrafficPending() || !a || a.compassUnserviceable || view?.terminated) return;
    if (!input.value.trim() || !Number.isInteger(Number(input.value)) || Number(input.value) < 0 || Number(input.value) > 360) {
        input.reportValidity(); message('Enter a whole heading from 000 to 360, then choose Turn left or Turn right.', true); return;
    }
    gestures.reset();
    return command('clearance', { action: 'heading', direction, value: norm(Number(input.value)) }, a.id);
}
canvas.addEventListener('contextmenu', e => { if (session?.role === 'instructor') e.preventDefault(); });
canvas.addEventListener('auxclick', e => { if (e.button === 1) e.preventDefault(); });
const middleMouseStop = bindMiddleMouseStop(canvas, {
    isAllowed: id => session?.role === 'instructor' && !startingTrafficPending() && stage === 'desk' && !!view && !view.terminated && !chartWorkshop.isSketching?.()
        && (!id || view.aircraft?.some(aircraft => aircraft.id === id && aircraft.status !== 'scheduled')),
    getTargetId: e => hitAircraft(e)?.id || selected,
    onReset() { gestures.reset(); pointer = null; hideAircraftHover(); },
    onStop(id) { if (id !== selected) choose(id); void safe(() => immediateTurn('stop-turn', id))(); }
});
canvas.addEventListener('pointerdown', e => {
    if (e.button === 1) return;
    if (!session || !e.isPrimary || ![0, 1, 2].includes(e.button)) return;
    if (session.role === 'student' && studentPlotting.onPointerDown(e)) return;
    if (session.role === 'instructor' && chartWorkshop.isSketching?.()) { e.preventDefault(); gestures.reset(); chartWorkshop.onPointer(e); draw(); return; }
    if (e.button === 2 && session.role !== 'instructor') return;
    e.preventDefault(); hideAircraftHover();
    canvas.focus({ preventScroll: true }); canvas.setPointerCapture(e.pointerId);
    pointer = { id: e.pointerId, button: e.button, startX: e.clientX, startY: e.clientY, panX: pan.x, panY: pan.y, dragging: false };
});
canvas.addEventListener('pointermove', e => {
    if (session?.role === 'instructor' && chartWorkshop.isSketching?.()) {
        e.preventDefault(); hideAircraftHover(); canvas.style.cursor = 'crosshair';
        chartWorkshop.onPointerMove?.(e); return;
    }
    if (session?.role === 'student' && studentPlotting.onPointerMove(e)) return;
    if (!pointer) {
        const a = e.pointerType === 'mouse' ? hitAircraft(e) : null;
        const tooltip = $('aircraft-hover'); tooltip.hidden = !a;
        canvas.style.cursor = a ? 'pointer' : 'grab';
        if (a) {
            tooltip.textContent = `${a.callsign} · ${a.type}\n${pad(a.headingDeg)} H · ${Math.round(a.altitudeFt)} FT MSL · ${Math.round(a.speedKt)} KT\n${a.mode} · ${a.status}`;
            const bounds = canvas.getBoundingClientRect();
            tooltip.style.left = `${Math.max(4, Math.min(e.clientX - bounds.left + 14, bounds.width - tooltip.offsetWidth - 6))}px`;
            tooltip.style.top = `${Math.max(4, Math.min(e.clientY - bounds.top + 16, bounds.height - tooltip.offsetHeight - 6))}px`;
        }
        return;
    }
    if (pointer.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - pointer.startX, e.clientY - pointer.startY) > 5) { pointer.dragging = true; gestures.reset(); }
    if (pointer.dragging && pointer.button === 0) {
        pan = { x: pointer.panX + e.clientX - pointer.startX, y: pointer.panY + e.clientY - pointer.startY }; draw();
    }
});
canvas.addEventListener('pointerup', e => {
    if (session?.role === 'instructor' && chartWorkshop.onPointerUp?.(e)) return;
    if (session?.role === 'student' && studentPlotting.onPointerUp(e)) return;
    if (!pointer || pointer.id !== e.pointerId || !view) return;
    const pressed = pointer; pointer = null;
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    if (pressed.dragging) return;
    const p = position(e);
    if (display.ruler) {
        gestures.reset();
        if (pressed.button !== 0) return;
        if (ruler.length === 2) ruler = [];
        ruler.push(p); draw(); return;
    }
    if (session?.role !== 'instructor') return;
    const a = hitAircraft(e);
    if (a) {
        choose(a.id);
        const direction = gestures.press({ id: a.id, button: pressed.button, pointerType: e.pointerType, time: e.timeStamp, x: e.clientX, y: e.clientY });
        if (direction) void safe(() => immediateTurn(direction, a.id))();
    } else {
        gestures.reset();
        if (pressed.button !== 0) return;
        field('fix-form', 'xNm').value = p.x.toFixed(2); field('fix-form', 'yNm').value = p.y.toFixed(2);
    }
});
canvas.addEventListener('pointerleave', hideAircraftHover);
for (const event of ['pointercancel', 'lostpointercapture'])
    canvas.addEventListener(event, e => { chartWorkshop.onPointerCancel?.(e); studentPlotting.onPointerCancel(e); if (pointer) gestures.reset(); pointer = null; hideAircraftHover(); });
for (const direction of ['left', 'right']) $('quick-' + direction).onclick = safe(() => immediateTurn(direction));
$('quick-stop').onclick = safe(() => immediateTurn('stop-turn'));
$('quick-transmit').onclick = safe(() => { gestures.reset(); return transmitAircraft(); });
$('quick-more').setAttribute('aria-controls', 'work-panel');
$('quick-more').setAttribute('aria-expanded', 'false');
$('quick-more').onclick = () => tab('pilot');
for (const direction of ['left', 'right']) $('quick-heading-' + direction).onclick = safe(() => quickHeadingTurn(direction));
$('quick-heading-form').onsubmit = e => { e.preventDefault(); $('quick-heading-left').focus(); };
function zoomScope(factor, clientX, clientY) {
    const before = geometry(), bounds = canvas.getBoundingClientRect();
    const x = clientX == null ? before.width / 2 : clientX - bounds.left, y = clientY == null ? before.height / 2 : clientY - bounds.top;
    const worldX = (x - before.cx) / before.scale, worldY = (y - before.cy) / before.scale;
    range = Math.max(5, Math.min(2000, Math.round(range * factor)));
    const after = geometry();
    pan = { x: x - after.width / 2 - worldX * after.scale, y: y - after.height / 2 - worldY * after.scale };
    syncRange();
    draw();
}
canvas.addEventListener('wheel', e => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey)
        zoomScope(e.deltaY > 0 ? 1.2 : 1 / 1.2, e.clientX, e.clientY);
    else {
        const units = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1;
        pan.x -= (e.shiftKey ? e.deltaY : e.deltaX) * units;
        pan.y -= (e.shiftKey ? 0 : e.deltaY) * units;
        draw();
    }
}, { passive: false });
$('zoom-in').onclick = () => zoomScope(1 / 1.2);
$('zoom-out').onclick = () => zoomScope(1.2);
document.querySelectorAll('[data-pan]').forEach(button => button.onclick = () => {
    const direction = button.dataset.pan;
    pan.x += direction === 'left' ? -70 : direction === 'right' ? 70 : 0;
    pan.y += direction === 'up' ? -70 : direction === 'down' ? 70 : 0;
    draw();
});
$('toggle-controls').onclick = () => {
    const collapsed = document.body.classList.toggle('controls-collapsed');
    $('toggle-controls').setAttribute('aria-pressed', String(collapsed));
    text('toggle-controls', collapsed ? 'Show controls' : 'Hide controls');
    closeDrawer();
    draw();
};
new ResizeObserver(() => draw()).observe($('scope-wrap'));
new ResizeObserver(() => draw()).observe($('scope-plot'));
$('range').addEventListener('change', () => { range = Number($('range').value); draw(); });
$('corner').onclick = () => { $('homing').classList.toggle('right'); $('instrument-dock').classList.toggle('right'); document.querySelector('.scope-panel').classList.toggle('homing-right'); };
$('map-toggle').onclick = () => { showMap = !showMap; $('map-toggle').setAttribute('aria-pressed', String(showMap)); draw(); };
$('bearing-type').onchange = () => draw();
document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => tab(b.dataset.tab));
bindForm('student-join', () => openSession('student'));
const setupLoader = $('procedural-setup-loader');
setupLoader.addEventListener('cancel', event => event.preventDefault());
$('instructor-login').addEventListener('submit', event => {
    event.preventDefault();
    if (loginBusy || setupLoader.open) return;
    void safe(openInstructorSetup)();
});
// The browser client imports this module after the entry page has rendered.
$('instructor-login').querySelector('button[type="submit"]').disabled = false;
async function openInstructorSetup() {
    setupLoader.showModal();
    $('setup').setAttribute('aria-busy', 'true');
    try {
        // A session may already exist if its first state request failed.
        if (session?.role === 'instructor' && !view) {
            const stamp = generation;
            await refresh(stamp);
            if (stamp !== generation) return;
        }
        await openSession('instructor');
    }
    catch (error) {
        if (session?.startingTrafficRequired && !view) setStage('entry');
        throw error;
    }
    finally {
        $('setup').removeAttribute('aria-busy');
        setupLoader.close();
        if (stage === 'setup') $('setup').focus();
        else if (stage === 'entry') $('instructor-login').querySelector('button').focus();
    }
}
$('resume-local-exercise').onclick = safe(() => openSession('instructor', true));
$('signout').onclick = leave;
$('resume').onclick = safe(startExercise);
$('session-run').onclick = safe(async () => {
    await startExercise();
    closeDrawer(false);
    $('pause').focus({ preventScroll: true });
});
$('pause').onclick = safe(() => command('clock', { action: 'pause' }));
$('step').onclick = safe(advanceMinute);
$('open-start-setup').onclick = openStartSetup;
const quickControls = make('div', undefined, 'quick-controls');
async function turnSelected(direction) {
    const a = view?.aircraft?.find(a => a.id === selected);
    if (!a?.compassUnserviceable && !$('scope-heading-form').reportValidity())
        return;
    return command('clearance', a?.compassUnserviceable ? { action: direction } : { action: 'heading', direction, value: num('scope-heading-form', 'value') }, selected);
}
for (const direction of ['left', 'right']) {
    const button = actionButton(`TURN ${direction.toUpperCase()}`, () => turnSelected(direction));
    button.id = `turn-${direction}`;
    quickControls.append(button);
}
const stopTurn = actionButton('STOP TURN', () => command('clearance', { action: 'stop-turn' }, selected));
stopTurn.id = 'stop-turn';
quickControls.append(stopTurn);
quickControls.append(actionButton('Continue heading', () => command('clearance', { action: 'continue' }, selected)));
const transmitDF = actionButton('TRANSMIT D/F · T', () => command('transmit', { mode: 'df', durationSeconds: 8 }, selected));
transmitDF.id = 'transmit-df';
quickControls.prepend(transmitDF);
for (const direction of ['left', 'right']) {
    const button = actionButton(`ORBIT ${direction.toUpperCase()}`, () => command('clearance', { action: `orbit-${direction}` }, selected));
    button.id = `orbit-${direction}`;
    quickControls.append(button);
}
const resumeOrbit = actionButton('LEAVE ORBIT / HOLD', () => command('clearance', { action: 'resume' }, selected));
resumeOrbit.id = 'resume-flight';
quickControls.append(resumeOrbit);
const headingReport = actionButton('Heading report · H', () => command('transmit', { mode: 'heading', durationSeconds: 6 }, selected));
headingReport.id = 'heading-report';
quickControls.append(headingReport, actionButton('Position report · P', () => command('transmit', { mode: 'position', durationSeconds: 6 }, selected)));
$('scope-manual-dock').append(quickControls);
quickControls.append(actionButton('Release transmission', () => command('interrupt')));
// Keep one set of controls and their bindings, with a scrollable home on smaller displays.
const compactControls = window.matchMedia('(max-height: 740px), (max-width: 1000px)');
const instrumentHome = document.createComment('student instrument dock');
$('instrument-dock').before(instrumentHome);
const audioChoice = $('audio-enable').closest('label');
const audioChoiceHome = document.createComment('student audio choice');
audioChoice.before(audioChoiceHome);
const controlHomes = ['manual', 'flight'].map(kind => {
    const control = $(kind === 'manual' ? 'scope-manual-dock' : 'scope-flight-controls');
    const home = document.createComment(`${kind} controls`);
    control.before(home);
    return { control, home, slot: $(`compact-${kind}-slot`) };
});
function arrangeControls() {
    const instructor = session?.role === 'instructor';
    if (instructor) $('scope-manual-dock').append(audioChoice);
    else audioChoiceHome.after(audioChoice);
    if (instructor) $('instructor-control-shelf').append($('instrument-dock'));
    else instrumentHome.after($('instrument-dock'));
    document.body.classList.toggle('compact-controls', compactControls.matches);
    for (const { control, home, slot } of controlHomes) {
        if (compactControls.matches || instructor)
            slot.append(control);
        else
            home.after(control);
    }
    syncPreparationControls();
    draw();
}
compactControls.addEventListener('change', arrangeControls);
arrangeControls();
bindForm('scope-heading-form', () => command('clearance', { action: 'heading', value: num('scope-heading-form', 'value'), direction: val('scope-heading-form', 'direction') }, selected));
bindForm('scope-speed-form', () => command('clearance', { action: 'speed', value: num('scope-speed-form', 'value') }, selected));
bindForm('scope-level-form', () => command('clearance', { action: 'altitude', value: num('scope-level-form', 'value'), reference: val('scope-level-form', 'reference') }, selected));
for (const id of ['scope-heading-form', 'scope-speed-form', 'scope-level-form']) $(id).addEventListener('input', e => {
    if (e.target.name === 'value' && assignmentDraftIdentity) assignmentDrafts.set(assignmentDraftKey(id), field(id, 'value').value);
});
field('scope-level-form', 'reference').addEventListener('change', syncAssignmentTargets);
for (const action of ['climb', 'descend'])
    $(`${action}-to`).onclick = safe(async () => {
        if (!$('scope-level-form').reportValidity())
            return;
        await command('clearance', { action, value: num('scope-level-form', 'value'), reference: val('scope-level-form', 'reference') }, selected);
    });
$('df-settings').addEventListener('input', e => dfSettingsDirty.add(e.target.name));
bindForm('df-settings', async () => {
    const stamp = generation, exercise = view?.exerciseId, payload = {};
    for (const name of dfSettingsDirty)
        payload[name] = num('df-settings', name);
    if (!Object.keys(payload).length)
        return;
    await command('environment', payload);
    if (stamp !== generation || view?.exerciseId !== exercise)
        return;
    for (const [name, value] of Object.entries(payload))
        if (num('df-settings', name) === value)
            dfSettingsDirty.delete(name);
    message('Bearing hold and training reference saved.');
});
$('strip-form').addEventListener('input', () => { stripRevision++; storeDraft(); text('strip-status', 'Unsaved draft'); });
bindForm('strip-form', async () => {
    const id = selected, rev = stripRevision, payload = getDraft();
    await command('strip', payload, id);
    if (selected === id && stripRevision === rev) {
        drafts.delete(id);
        text('strip-status', 'Saved');
        sessionStorage.setItem('reds-procedural-drafts', JSON.stringify([...drafts]));
    }
    message('Strip saved.');
});
bindForm('call-form', async () => {
    const input = val('call-form', 'text');
    await command('controller-call', { text: input }, selected);
    if (val('call-form', 'text') === input)
        field('call-form', 'text').value = '';
    message('Controller call delivered to instructor.');
});
bindForm('clearance-form', async () => {
    const action = val('clearance-form', 'action'), payload = { action };
    if (['heading', 'altitude', 'speed'].includes(action))
        payload.value = num('clearance-form', 'value');
    if (action === 'altitude')
        payload.reference = val('clearance-form', 'reference');
    if (['heading', 'hold'].includes(action))
        payload.direction = val('clearance-form', 'direction');
    if (['direct', 'hold'].includes(action))
        payload.fixId = val('clearance-form', 'fixId');
    if (action === 'route')
        payload.routeId = val('clearance-form', 'routeId');
    if (action === 'hold') {
        payload.inboundCourseDeg = num('clearance-form', 'inboundCourseDeg');
        payload.legSeconds = num('clearance-form', 'legSeconds');
    }
    const kind = val('clearance-form', 'conditionKind');
    if (kind)
        payload.condition = kind === 'time' ? { kind, at: num('clearance-form', 'conditionAt') } : { kind, fixId: val('clearance-form', 'conditionFixId') };
    if (linkedCallId) payload.callId = linkedCallId;
    await command('clearance', payload, selected);
    linkedCallId = ''; renderLinkedCall();
    message(kind ? 'Conditional clearance armed.' : 'Clearance applied; pilot readback transmitting.');
});
function updateTransmitForm() {
    const custom = val('transmit-form','mode') === 'custom';
    field('transmit-form','text').required = custom;
    field('transmit-form','text').closest('label').hidden = !custom;
    text('pilot-transmit-submit', custom ? 'Transmit custom message' : 'Transmit report');
}
field('transmit-form','mode').addEventListener('change',updateTransmitForm);
updateTransmitForm();
bindForm('transmit-form', () => {
    const mode = val('transmit-form', 'mode');
    return command('transmit', { ...(mode === 'custom' ? { text: val('transmit-form', 'text') } : { mode }), durationSeconds: num('transmit-form', 'durationSeconds') }, selected);
});
$('aircraft-condition').addEventListener('input', e => conditionDirty.add(e.target.name));
bindForm('aircraft-condition', async () => {
    const identity = conditionAircraft;
    const payload = {};
    for (const name of conditionDirty)
        payload[name] = name === 'compassUnserviceable' ? field('aircraft-condition', name).checked : num('aircraft-condition', name);
    if (!Object.keys(payload).length)
        return;
    await command('aircraft-condition', payload, selected);
    if (identity === conditionAircraft) {
        for (const [name, value] of Object.entries(payload)) {
            const current = name === 'compassUnserviceable' ? field('aircraft-condition', name).checked : num('aircraft-condition', name);
            if (current === value)
                conditionDirty.delete(name);
        }
        renderSelection();
    }
});
$('interrupt').onclick = safe(() => command('interrupt'));
bindForm('preset-form', async () => {
    const stamp = generation, exerciseId = view?.exerciseId, auth = session;
    const prompt = `Replace the current exercise${chartWorkshop.hasDraft?.() || trafficSetup.hasDraft?.() || environmentDirty.size ? ' and unsaved airspace / traffic entries' : ''}? Download it first if you want to keep this attempt.`;
    if (!await (globalThis.ATCSuiteWorkspace?.confirmAction?.(prompt, {confirmLabel:'Replace exercise'}) ?? confirm(prompt)))
        return;
    if (stamp !== generation || exerciseId !== view?.exerciseId) throw new Error('The exercise changed. Choose sample traffic again.');
    await command('preset', { mode: val('preset-form', 'mode') });
    if (stamp !== generation || auth !== session) return;
    const loaded = (await request('/api/procedural/export')).scenario;
    if (stamp !== generation || auth !== session) return;
    chartWorkshop.discardDraft?.(); environmentDirty.clear();
    trafficSetup.resetFromScenario?.(loaded);
    session.startingTrafficRequired = false;
    sessionStorage.setItem(key, JSON.stringify(session));
    drafts.clear();
    sessionStorage.removeItem('reds-procedural-drafts');
    trailHistory.clear();
    selected = '';
    settingsLoaded = false;
    signatures.clear();
    pan = { x: 0, y: 0 };
    render();
    message('Training exercise loaded, paused.');
});
bindForm('aircraft-form', async () => {
    if ((view?.roster.length || 0) >= 20) throw new Error('The exercise already has 20 aircraft. Remove one before adding another.');
    const p = {};
    for (const k of ['callsign', 'type', 'routeId', 'wakeCategory'])
        p[k] = val('aircraft-form', k);
    for (const k of ['qteDeg', 'rangeNm', 'headingDeg', 'speedKt', 'altitudeFt', 'turnRateDegSec', 'verticalRateFpm'])
        p[k] = num('aircraft-form', k);
    p.spawnTime = (view?.elapsed || 0) + num('aircraft-form', 'spawnDelay');
    await command('aircraft-add', p);
    message('Aircraft added.');
});
bindForm('generate-form', async () => {
    if (!view)
        return;
    const count = num('generate-form', 'count'), interval = num('generate-form', 'interval');
    if (count < 1 || count > 20 || !Number.isInteger(count))
        throw new Error('Choose 1–20 aircraft.');
    if (view.roster.length + count > 20)
        throw new Error(`Only ${Math.max(0, 20 - view.roster.length)} aircraft places remain.`);
    const route = view.routes.find(r => r.id === val('generate-form', 'routeId'));
    if (!route)
        throw new Error('Choose a route first.');
    const fix = view.fixes.find(f => f.id === route.fixIds[0]);
    if (!fix)
        throw new Error('Route start is missing.');
    const start = view.elapsed, exerciseId = view.exerciseId;
    for (let i = 0; i < count; i++) {
        await command('aircraft-add', { type: val('aircraft-form', 'type') || 'TRAINER', xNm: fix.xNm, yNm: fix.yNm, headingDeg: num('aircraft-form', 'headingDeg'), speedKt: num('aircraft-form', 'speedKt'), altitudeFt: num('aircraft-form', 'altitudeFt'), routeId: route.id, spawnTime: start + i * interval }, undefined, exerciseId);
    }
    message(`${count} aircraft generated.`);
});
$('remove-aircraft').onclick = safe(async () => {
    if (selected && confirm(`Remove ${aircraftName(selected)}?`))
        await command('aircraft-remove', { id: selected });
});
bindForm('fix-form', async () => { const name = val('fix-form', 'name').toUpperCase(), matches = view?.fixes.filter(f => f.name.toUpperCase() === name) || []; if (matches.length > 1)
    throw new Error(`Several retained fixes use ${name}. Use a new, unique fix name.`); const existing = matches[0]; await command('fix-upsert', { ...(existing ? { id: existing.id } : {}), name, xNm: num('fix-form', 'xNm'), yNm: num('fix-form', 'yNm') }); message('Reporting fix saved.'); });
bindForm('route-form', async () => {
    const names = val('route-form', 'fixNames').split(/[\s,>→]+/).map(n => n.trim().toUpperCase()).filter(Boolean);
    const original = view?.routes.find(r => r.id === $('route-form').dataset.editId);
    const fixIds = resolveRouteFixIds(names, view?.fixes || [], original);
    if (original && (original.coordinateOrigin || original.publishedSegments?.length) && JSON.stringify(fixIds) !== JSON.stringify(original.fixIds))
        throw new Error('Change route points in Prepare airspace → Draw on chart or Enter coordinates → ATS route. This keeps coordinates and chart limits consistent.');
    const p = { ...original, name: val('route-form', 'name'), kind: val('route-form', 'kind'), fixIds, active: field('route-form', 'active').checked };
    for (const k of ['source', 'reference', 'levelLimits', 'effectiveInfo'])
        p[k] = val('route-form', k);
    for (const k of ['availableFrom', 'availableUntil', 'minAltitudeFt', 'maxAltitudeFt'])
        p[k] = num('route-form', k);
    if ($('route-form').dataset.editId)
        p.id = $('route-form').dataset.editId;
    await command('route-upsert', p, undefined, $('route-form').dataset.exerciseId || view?.exerciseId);
    delete $('route-form').dataset.editId;
    delete $('route-form').dataset.exerciseId;
    message('Route saved.');
});
for (const form of environmentForms) {
    $(form).addEventListener('input', event => {
        const input = event.target;
        if (input.name)
            environmentDirty.add(input.name);
    });
    bindForm(form, async () => {
        const payload = {}, snapshot = new Map();
        $(form).querySelectorAll('input[name]').forEach(input => {
            if (environmentDirty.has(input.name)) {
                payload[input.name] = Number(input.value);
                snapshot.set(input.name, input.value);
            }
        });
        if (!snapshot.size) {
            message('No settings changed.');
            return;
        }
        const exerciseId = view?.exerciseId, stamp = generation;
        await command('environment', payload, undefined, exerciseId);
        if (stamp !== generation || exerciseId !== view?.exerciseId)
            return;
        const confirmed = [...snapshot].every(([name, value]) => view?.environment[name] === Number(value));
        snapshot.forEach((value, name) => { if (field(form, name).value === value && view?.environment[name] === Number(value))
            environmentDirty.delete(name); });
        syncEnvironmentInputs();
        message(confirmed ? 'Exercise settings saved.' : 'Settings accepted. Waiting for the refreshed exercise; your entries are kept.');
    });
}
bindForm('map-form', async () => {
    if (!view?.environment.map.imageId) throw new Error('Choose an image and complete guided alignment first.');
    const map = { imageId: view.environment.map.imageId };
    for (const k of ['widthNm', 'originXPct', 'originYPct', 'rotationDeg', 'opacity'])
        map[k] = num('map-form', k);
    await command('environment', { map, briefing: alignmentBriefing(view.environment.briefing, 'Overlay manually adjusted. Recheck alignment against known chart points.') });
    message('Manual map calibration saved. Verify known points again.');
});
$('remove-map').onclick = safe(() => command('environment', { map: { ...view?.environment.map, imageId: '' } }));
bindForm('criterion-form', async () => {
    const p = {};
    for (const k of ['kind', 'aircraftA', 'aircraftB', 'unit', 'reference', 'applicability', 'evidence', 'assessment', 'notes'])
        p[k] = val('criterion-form', k);
    p.unit = String(p.unit).toLowerCase();
    p.minimum = num('criterion-form', 'minimum');
    p.expiresAt = num('criterion-form', 'expiresAt');
    if ($('criterion-form').dataset.editId)
        p.id = $('criterion-form').dataset.editId;
    await command('criterion-upsert', p, undefined, $('criterion-form').dataset.exerciseId || view?.exerciseId);
    delete $('criterion-form').dataset.editId;
    delete $('criterion-form').dataset.exerciseId;
    message('Separation objective saved.');
});
function download(name, data) { const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })), a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000); }
$('export').onclick = safe(async () => download('reds-procedural-scenario.json', await request('/api/procedural/export')));
$('review-download-setup').onclick = safe(async () => {
    if (view?.elapsed === 0 && (session?.startingTrafficRequired || chartWorkshop.hasDraft?.() || trafficSetup.hasDraft?.() || environmentDirty.size))
        throw new Error('Create the starting traffic and save or discard your airspace entries before downloading the exercise setup.');
    const template = await exerciseSetupArchive.downloadBundle();
    download(`${template.name.replace(/[^A-Za-z0-9_-]+/g, '-').slice(0, 60) || 'exercise'}-setup.json`, template);
    message('Exercise setup downloaded. Reuse it through Prepare airspace → Saved exercises → Import exercise file, then Load.');
});
$('review-download-progress').onclick = safe(async () => download('ats-simbox-exercise-progress.json', await request('/api/procedural/export')));
$('import').addEventListener('change', () => void safe(async () => {
    const exerciseId = view?.exerciseId, stamp = generation, auth = session, input = $('import'), file = input.files?.[0];
    if (!file || !auth)
        return;
    if (file.size > 20 * 1024 * 1024)
        throw new Error('Scenario file is too large.');
    const bundle = JSON.parse(await file.text());
    if (stamp !== generation || auth !== session)
        return;
    if (exerciseId !== view?.exerciseId)
        throw new Error('The exercise changed. Choose the file again.');
    if (bundle.version !== 1 || !bundle.scenario)
        throw new Error('Unsupported scenario version.');
    const prompt = `Restore this scenario and replace the current exercise${chartWorkshop.hasDraft?.() || trafficSetup.hasDraft?.() || environmentDirty.size ? ' and unsaved airspace / traffic entries' : ''}? It will open paused.`;
    if (!await (globalThis.ATCSuiteWorkspace?.confirmAction?.(prompt, {confirmLabel:'Restore exercise'}) ?? confirm(prompt)))
        return;
    if (stamp !== generation || auth !== session || exerciseId !== view?.exerciseId) throw new Error('The exercise changed. Choose the file again.');
    if (bundle.mapAsset) {
        const bytes = Uint8Array.from(atob(bundle.mapAsset.data), c => c.charCodeAt(0));
        const uploaded = await request('/api/procedural/map', new Blob([bytes], { type: bundle.mapAsset.mime }));
        if (stamp !== generation || auth !== session)
            return;
        if (uploaded.imageId !== bundle.mapAsset.id)
            throw new Error('Map checksum does not match.');
    }
    if (exerciseId !== view?.exerciseId)
        throw new Error('The exercise changed. Choose the file again.');
    await command('import', { scenario: bundle.scenario }, undefined, exerciseId);
    if (stamp !== generation || auth !== session)
        return;
    chartWorkshop.discardDraft?.(); trafficSetup.resetFromScenario?.(bundle.scenario); environmentDirty.clear();
    session.startingTrafficRequired = false;
    sessionStorage.setItem(key, JSON.stringify(session));
    drafts.clear();
    sessionStorage.removeItem('reds-procedural-drafts');
    trailHistory.clear();
    selected = '';
    settingsLoaded = false;
    signatures.clear();
    render();
    input.value = '';
    message('Scenario restored, paused.');
})());
$('audio-enable').addEventListener('change', () => {
    const enabled = $('audio-enable').checked;
    if (enabled)
        speak('Pilot readbacks enabled.');
    else {
        clearAudio();
        text('audio-status', 'Captions and D/F work with sound off.');
    }
});
document.addEventListener('keydown', e => {
    if (e.target.closest('input,textarea,select,[contenteditable=true],dialog[open]') || document.activeElement?.closest?.('dialog[open]') || !session || stage !== 'desk')
        return;
    // The boundary editor owns Enter/Delete/Escape. Keep its keyboard actions
    // separate from aircraft instructions and the simulation clock.
    if (session.role === 'instructor' && (chartWorkshop.isSketching?.() || e.target.closest('#boundary-sketch'))) return;
    if (e.key === 'Escape')
        closeDrawer();
    if (e.target === canvas && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home'].includes(e.key)) {
        e.preventDefault();
        if (e.key === 'Home')
            $('centre-scope').click();
        else {
            pan.x += e.key === 'ArrowLeft' ? -70 : e.key === 'ArrowRight' ? 70 : 0;
            pan.y += e.key === 'ArrowUp' ? -70 : e.key === 'ArrowDown' ? 70 : 0;
            draw();
        }
        return;
    }
    if (e.key === 'Escape' && display.fullscreen) {
        display.fullscreen = false;
        document.body.classList.remove('scope-expanded');
        draw();
    }
    if (e.target.closest('button,summary,a,[role=tab],[role=button]'))
        return;
    if (session.role !== 'instructor' || startingTrafficPending() || e.ctrlKey || e.metaKey || e.altKey)
        return;
    if (e.code === 'Space') {
        e.preventDefault();
        void safe(() => view?.running ? command('clock', { action: 'pause' }) : startExercise())();
    }
    if (e.key.toLowerCase() === 't') {
        e.preventDefault();
        void safe(() => command('transmit', { mode: 'df', durationSeconds: 8 }, selected))();
    }
    if (e.key.toLowerCase() === 'g' && !view?.running) {
        e.preventDefault();
        void safe(advanceMinute)();
    }
    const shortcut = e.key.toLowerCase();
    if (['a', 'd', 'x'].includes(shortcut)) {
        e.preventDefault();
        void safe(() => shortcut === 'x' ? command('clearance', { action: 'stop-turn' }, selected) : turnSelected(shortcut === 'a' ? 'left' : 'right'))();
    }
    if (['h', 'p'].includes(shortcut)) {
        e.preventDefault();
        void safe(() => command('transmit', { mode: shortcut === 'h' ? 'heading' : 'position', durationSeconds: 6 }, selected))();
    }
    if (['[', ']'].includes(shortcut) && view?.roster.length) {
        e.preventDefault();
        const index = view.roster.findIndex(a => a.id === selected);
        choose(view.roster[(index + (shortcut === ']' ? 1 : -1) + view.roster.length) % view.roster.length].id);
    }
});
const workshopTraffic = document.createElement('div'); workshopTraffic.id = 'prepare-traffic'; $('setup').append(workshopTraffic);
const trafficSetup = createTrafficSetup({
    container: workshopTraffic, view: () => view,
    canReturn: () => session?.role === 'instructor' && !!view && !session.startingTrafficRequired,
    returnToExercise: () => {
        closeDrawer(false);
        setStage('desk');
        render();
        if (view?.terminated) tab('debrief');
        else $('resume').focus({ preventScroll: true });
    },
    submit: async (payload, isCurrent) => {
        const stamp = generation;
        if (chartWorkshop.hasDraft?.() || environmentDirty.size) throw new Error('Save or discard your airspace entries before creating traffic. Your entries are kept.');
        const exerciseId = view?.exerciseId;
        const replacement = payload.pilotScenario
            ? 'Create this published scenario and replace the current traffic and chart? The session will open paused with a new PIN.'
            : 'Create this exercise and replace the current traffic? The session will open paused with a new PIN.';
        if (!startingTrafficPending() && !await (globalThis.ATCSuiteWorkspace?.confirmAction?.(replacement, {confirmLabel:'Create exercise'}) ?? confirm(replacement)))
            throw new Error('Creation cancelled. Your traffic entries are still available.');
        if (stamp !== generation || exerciseId !== view?.exerciseId || !isCurrent()) throw new Error('The exercise changed. Review your traffic and create again.');
        if (payload.pilotScenario) {
            await command('import', {scenario:payload.pilotScenario,expectedRevision:view?.revision}, undefined, exerciseId);
        } else {
            await command('scenario-setup', payload);
        }
        if (stamp !== generation)
            return;
        if (!isCurrent())
            return;
        if (payload.pilotScenario) {
            trailHistory.clear(); drafts.clear(); selected = ''; settingsLoaded = false; signatures.clear();
            sessionStorage.removeItem('reds-procedural-drafts');
        }
        trafficSetup.markApplied?.();
        trafficSetup.close();
        session.startingTrafficRequired = false; sessionStorage.setItem(key, JSON.stringify(session));
        setStage('desk');
        render();
        tab('session');
        $('work-panel').querySelector('.tab-content:not([hidden])')?.scrollIntoView?.({ block: 'nearest' });
    },
    cancel: () => { trafficSetup.close(); setStage('entry'); closeDrawer(false); },
    airspace: () => { trafficSetup.close(); setStage('desk'); tab('build'); chartWorkshop.openStep?.('airspace'); }
});
$('traffic-setup').onclick = safe(() => showTrafficSetup('airspace'));
$('drawer-close').onclick = closeDrawer;
$('waiting-leave').onclick = leave;
$('student-ready').onclick = safe(() => roomAction('ready'));
$('reset-room').onclick = safe(async () => { if (confirm('Create a new PIN and close current student admissions?'))
    await roomAction('reset'); });
$('copy-pin').onclick = safe(async () => { await navigator.clipboard.writeText(String(room?.pin || '')); message('Session PIN copied.'); });
for (const id of ['terminate', 'terminate-quick']) $(id).onclick = () => {
    if (session?.role !== 'instructor' || view?.terminated || commandBusy) return;
    $('terminate-confirm').returnValue = ''; $('terminate-confirm').showModal(); renderClockControls();
};
$('terminate-confirm').addEventListener('close', safe(async () => {
    renderClockControls();
    if ($('terminate-confirm').returnValue !== 'terminate' || session?.role !== 'instructor' || view?.terminated) return;
    await command('clock', { action: 'terminate' });
    clearAudio(); tab('debrief'); renderClockControls();
}));
for (const id of ['reopen-exercise', 'review-reopen'])
    $(id).onclick = safe(async () => {
        await command('clock', { action: 'reopen' });
        closeDrawer();
        message('Exercise reopened and paused. Select Run to continue.');
    });
$('notice-session').onclick = () => tab('session');
$('notice-review').onclick = () => tab('debrief');
$('back-flow').onclick = safe(async () => {
    if (!$('work-panel').hidden) {
        closeDrawer();
        return;
    }
    if (stage === 'desk' && session?.role === 'instructor') {
        await showTrafficSetup();
        return;
    }
    trafficSetup.close();
    setStage('entry');
});
$('return-desk').onclick = () => { setStage(session?.role === 'student' && room?.status !== 'ready' ? 'waiting' : 'desk'); draw(); };
$('restart-setup').onclick = safe(showTrafficSetup);
$('centre-scope').onclick = () => { const g = geometry(); pan = { x: -(view?.environment.stationXNm || 0) * g.scale, y: (view?.environment.stationYNm || 0) * g.scale }; draw(); };
function fitScope(points) {
    const fitted = fitNavigation(points, canvas.clientWidth, canvas.clientHeight);
    if (!fitted)
        return;
    range = fitted.range;
    pan = fitted.pan;
    syncRange();
    draw();
}
$('fit-routes').onclick = () => {
    if (!view)
        return;
    const ids = new Set(view.routes.filter(r => !hiddenRoutes.has(r.id)).flatMap(r => r.fixIds));
    const fixes = view.fixes.filter(f => ids.has(f.id));
    if (!fixes.length) {
        message('Load an aerodrome or select a route in Declutter first.');
        return;
    }
    if (!display.routes) {
        message('Routes are hidden for both consoles. The instructor can enable Routes & fixes in Declutter.');
        return;
    }
    fitScope([...fixes, { xNm: view.environment.stationXNm || 0, yNm: view.environment.stationYNm || 0 }]);
};
$('local-view').onclick = () => { if (!view)
    return; range = view.environment.rangeNm; syncRange(); $('centre-scope').click(); };
$('approach-view').onclick = () => { display.approach = true; document.querySelectorAll('[data-layer="approach"]').forEach(c => c.checked = true); fitScope(approachPoints()); closeDrawer(); };
$('approach-marks').onclick = () => { display.approach = !display.approach; document.querySelectorAll('[data-layer="approach"]').forEach(c => c.checked = display.approach); draw(); };
$('browser-fullscreen').onclick = safe(async () => { if (document.fullscreenElement)
    await document.exitFullscreen();
else
    await document.documentElement.requestFullscreen(); });
$('declutter').onclick = () => {
    Object.assign(display, { rings: true, ringSpacing: 10, labels: true, labelMode: 'selected', areaLabels: false, routeLabels: true, fixLabels: true, trails: true, vectors: false, runway: true, approach: false, ruler: false });
    ringSpacing.value = String(display.ringSpacing); aircraftLabels.value = display.labelMode;
    showMap = false;
    ruler = [];
    $('map-toggle').setAttribute('aria-pressed', 'false');
    document.querySelectorAll('[data-layer]').forEach(c => c.checked = display[c.dataset.layer]);
    signatures.delete('area-layer-controls');
    signatures.delete('route-layer-controls');
    renderLayerLists();
    draw();
};
const mapWorkshop = createMapWorkshop({ view: () => view, generation: () => generation, command, request, message, showMap: () => { showMap = true; $('map-toggle').setAttribute('aria-pressed', 'true'); draw(); } });
const chartWorkshop = createChartWorkshop({ view: () => view, generation: () => generation, command, request, message,
    openTraffic: () => { void safe(showTrafficSetup)(); }, closeTraffic: () => trafficSetup.close(), hasDraft: () => trafficSetup.hasDraft?.() || environmentDirty.size > 0,
    hasAirspaceDraft: () => environmentDirty.size > 0,
    discardAirspace: () => { environmentDirty.clear(); settingsLoaded = false; signatures.clear(); },
    loaded: scenario => { chartWorkshop.discardDraft?.(); trafficSetup.resetFromScenario?.(scenario); trafficSetup.close(); session.startingTrafficRequired = false; sessionStorage.setItem(key, JSON.stringify(session)); environmentDirty.clear(); settingsLoaded = false; signatures.clear(); setStage('desk'); render(); closeDrawer(); message('Saved exercise loaded, paused. Select Run when ready.'); },
    scope: { canvas, screenToPoint: position, drawChanged: draw, openScope: openBoundaryScope }, changed: () => { settingsLoaded = false; signatures.clear(); trailHistory.clear(); render(); } });
$('scenario-library-open').onclick = () => { tab('build'); chartWorkshop.openLibrary?.(); };
function clearanceFields() {
    const action = val('clearance-form', 'action');
    text('clearance-value-name', action === 'heading' ? 'Heading °T' : action === 'speed' ? 'Speed kt' : val('clearance-form', 'reference') === 'standard' ? 'Flight level' : 'Altitude ft QNH');
    const standard = val('clearance-form', 'reference') === 'standard';
    field('clearance-form', 'value').min = action === 'altitude' && !standard ? String(view?.environment.aerodromeElevationFt ?? 0) : '0';
    field('clearance-form', 'value').max = action === 'heading' ? '360' : action === 'speed' || standard ? '600' : '60000';
    field('clearance-form', 'value').required = ['heading', 'altitude', 'speed'].includes(action);
    for (const [name, show] of Object.entries({ value: ['heading', 'altitude', 'speed'].includes(action), direction: ['heading', 'hold'].includes(action), reference: action === 'altitude', fixId: ['direct', 'hold'].includes(action), routeId: action === 'route' })) {
        field('clearance-form', name).closest('label').hidden = !show;
        field('clearance-form', name).disabled = !show;
    }
    field('clearance-form', 'inboundCourseDeg').closest('details').hidden = action !== 'hold';
    field('clearance-form', 'inboundCourseDeg').closest('details').querySelectorAll('input,select').forEach(input => input.disabled = action !== 'hold');
    const a = view?.aircraft?.find(a => a.id === selected), proposed = val('clearance-form','value');
    const current = action === 'heading' ? `${pad(a?.headingDeg ?? 0)}°T` : action === 'speed' ? `${Math.round(a?.speedKt ?? 0)} kt` : standard
        ? `FL ${Math.round(((a?.altitudeFt ?? 0) + (1013.25 - (view?.environment.qnhHpa ?? 1013.25)) * 27) / 100)}` : `${Math.round(a?.altitudeFt ?? 0)} ft`;
    text('clearance-preview', ['heading','speed','altitude'].includes(action) ? `${a?.callsign || 'Aircraft'} · current ${current} → ${proposed} ${action === 'heading' ? '°T' : action === 'speed' ? 'kt' : val('clearance-form','reference') === 'standard' ? 'FL' : 'ft QNH'}` : '');
}
field('clearance-form','value').addEventListener('input', () => {
    commandDrafts.set(draftCommandKey, field('clearance-form', 'value').value); clearanceFields();
});
function switchCommandDraft() {
    const action = val('clearance-form','action'), reference = val('clearance-form','reference');
    draftCommandKey = `${view?.exerciseId || ''}:${selected}:${action}:${reference}`;
    field('clearance-form','value').value = commandDrafts.get(draftCommandKey) ?? String(selectedTargetValue(action, reference));
    clearanceFields();
}
field('clearance-form', 'action').addEventListener('change', switchCommandDraft);
field('clearance-form', 'reference').addEventListener('change', switchCommandDraft);
clearanceFields();
window.addEventListener('pageshow', e => {
    if (e.persisted && session) {
        clearTimeout(pollTimer);
        void poll(generation);
    }
});
window.addEventListener('pagehide', () => { resetScopePointer(); clearTimeout(pollTimer); clearAudio(); });
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        resetScopePointer();
        clearAudio();
    }
});
setInterval(() => {
    if (session) {
        renderRadio();
        draw();
    }
}, 200);
try {
    const saved = sessionStorage.getItem(key);
    if (saved) {
        const s = JSON.parse(saved);
        if (controllerInvitation && s.role !== 'student') {
            sessionStorage.removeItem(key);
            sessionStorage.removeItem('reds-procedural-drafts');
            sessionStorage.removeItem('reds-procedural-draft-exercise');
        }
        else if (s.token && s.csrf && s.workspace === 'procedural' && ['student', 'instructor'].includes(s.role)) {
            const d = sessionStorage.getItem('reds-procedural-drafts');
            if (d)
                drafts = new Map(JSON.parse(d));
            enter(s);
        }
    }
}
catch {
    sessionStorage.removeItem(key);
}
if (controllerInvitation && !session) focusControllerEntry();
