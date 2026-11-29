/* ATS SIM BOX. Copyright (c) 2026 Balaram Reddy. CPAL-1.0. See LICENSE. */
(() => {
  'use strict';
  const appearanceKey = 'ats-simbox-appearance';
  const audioKey = 'ats-simbox-audio-preferences-v1';
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  const root = document.documentElement;
  const parseTheme = value => ['light', 'dark'].includes(value) ? value : 'system';

  function read(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, value); } catch { /* Settings still apply to this window. */ }
  }
  function parseAudio(value) {
    let data;
    try { data = JSON.parse(value); } catch { /* Use defaults for an older or invalid preference. */ }
    return {
      microphoneId: typeof data?.microphoneId === 'string' ? data.microphoneId : '',
      pilotVolume: Number.isFinite(data?.pilotVolume) ? Math.max(0, Math.min(1, data.pilotVolume)) : 1
    };
  }
  let preference = parseTheme(read(appearanceKey));
  let audio = parseAudio(read(audioKey));
  let themeFrame = 0;
  let panel, opener, moved = [];

  function applyTheme() {
    const theme = preference === 'system' ? (system.matches ? 'dark' : 'light') : preference;
    if (root.dataset.theme !== theme) {
      if (root.dataset.theme) {
        root.setAttribute('data-theme-switching', '');
        cancelAnimationFrame(themeFrame);
        themeFrame = requestAnimationFrame(() => {
          themeFrame = requestAnimationFrame(() => root.removeAttribute('data-theme-switching'));
        });
      }
      root.dataset.theme = theme;
      window.dispatchEvent(new CustomEvent('ats-appearance-change', { detail: theme }));
    }
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#172b3a' : '#64b4e6');
    for (const option of panel?.querySelectorAll('[name=ats-appearance]') || []) option.checked = option.value === preference;
  }
  function syncAudio() {
    if (panel) {
      const percent = Math.round(audio.pilotVolume * 100);
      panel.querySelector('#ats-pilot-volume').value = percent;
      panel.querySelector('#ats-pilot-percent').value = percent + '%';
      const mic = panel.querySelector('#ats-microphone');
      if (Array.from(mic.options).some(option => option.value === audio.microphoneId)) mic.value = audio.microphoneId;
    }
    window.dispatchEvent(new CustomEvent('ats-audio-settings-change', { detail: { ...audio } }));
  }
  function updateAudio(patch) {
    audio = { ...audio, ...patch };
    write(audioKey, JSON.stringify(audio));
    syncAudio();
  }
  applyTheme();
  system.addEventListener('change', () => { if (preference === 'system') applyTheme(); });
  window.addEventListener('storage', event => {
    if (event.key === appearanceKey || event.key === null) {
      preference = parseTheme(read(appearanceKey));
      applyTheme();
    }
    if (event.key === audioKey || event.key === null) {
      audio = parseAudio(read(audioKey));
      syncAudio();
      if (panel?.open) listMicrophones();
    }
  });

  let micRequest = 0;
  async function listMicrophones() {
    const request = ++micRequest;
    const select = panel.querySelector('#ats-microphone');
    const status = panel.querySelector('#ats-mic-status');
    const enable = panel.querySelector('#ats-mic-access');
    let devices = [];
    let failed = false;
    try {
      if (navigator.mediaDevices?.enumerateDevices) devices = await navigator.mediaDevices.enumerateDevices();
    } catch { failed = true; }
    if (request !== micRequest || !panel.open) return;
    const inputs = devices.filter(device => device.kind === 'audioinput' && device.deviceId && device.deviceId !== 'default');
    select.replaceChildren(new Option('System default', ''));
    inputs.forEach((device, index) => select.add(new Option(device.label || 'Microphone ' + (index + 1), device.deviceId)));
    if (audio.microphoneId && !inputs.some(device => device.deviceId === audio.microphoneId)) {
      select.add(new Option('Previously selected microphone (unavailable)', audio.microphoneId));
    }
    select.value = audio.microphoneId;
    enable.hidden = !navigator.mediaDevices?.getUserMedia || inputs.some(device => device.label);
    status.textContent = !navigator.mediaDevices?.getUserMedia ? 'This browser cannot select a microphone.'
      : failed ? 'Device list unavailable. You can use the system default.'
      : !enable.hidden ? 'Allow access to list the microphones on this device.' : '';
  }

  function makePanel() {
    panel = document.createElement('dialog');
    panel.id = 'ats-settings';
    panel.className = 'ats-settings-panel';
    panel.setAttribute('aria-labelledby', 'ats-settings-title');
    panel.innerHTML = `
      <div class="ats-settings-heading"><h2 id="ats-settings-title">Settings</h2><button type="button" class="ats-settings-close" aria-label="Close settings" autofocus>×</button></div>
      <div class="ats-settings-body">
        <fieldset><legend>Appearance</legend>
          <div class="ats-theme-options">
            <label><input type="radio" name="ats-appearance" value="system"><span>System</span></label>
            <label><input type="radio" name="ats-appearance" value="light"><span>Light</span></label>
            <label><input type="radio" name="ats-appearance" value="dark"><span>Dark</span></label>
          </div>
        </fieldset>
        <fieldset><legend>Audio</legend>
          <label for="ats-microphone">Microphone</label>
          <select id="ats-microphone" aria-describedby="ats-mic-status"><option value="">System default</option></select>
          <p id="ats-mic-status" role="status"></p>
          <button id="ats-mic-access" type="button" hidden>Allow microphone access</button>
          <div class="ats-volume-label"><label for="ats-pilot-volume">Pilot voice volume</label><output id="ats-pilot-percent" for="ats-pilot-volume"></output></div>
          <input type="range" id="ats-pilot-volume" min="0" max="100" step="1">
        </fieldset>
        <fieldset id="ats-screen-settings" hidden><legend>On this screen</legend><div id="ats-screen-actions"></div></fieldset>
        <fieldset id="ats-screen-help" hidden><legend>Help</legend><div class="ats-help-actions"><button type="button" data-call-help=".suite-guide-chat__launcher">Ask Saarthi</button><button type="button" data-call-help="#suite-tour-open">Guided tour</button></div></fieldset>
        <fieldset><legend>Account</legend><p id="ats-sign-in-status">Sign-in · Dev in progress</p></fieldset>
      </div>`;
    document.body.append(panel);
    panel.querySelector('.ats-settings-close').addEventListener('click', close);
    panel.addEventListener('click', event => {
      if (event.target === panel) {
        const box = panel.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) close();
      }
      const button = event.target.closest('[data-call-help]');
      if (button) {
        const action = document.querySelector(button.dataset.callHelp);
        close();
        action?.click();
      }
    });
    panel.addEventListener('click', event => {
      if (event.target.closest('[data-ats-dismiss-settings]')) close();
    }, true);
    // An exercise can bind push-to-talk and aircraft commands to document keys.
    for (const type of ['keydown', 'keyup']) panel.addEventListener(type, event => event.stopPropagation());
    panel.addEventListener('cancel', event => { event.preventDefault(); close(); });
    panel.addEventListener('change', event => {
      if (event.target.name === 'ats-appearance') {
        preference = parseTheme(event.target.value);
        write(appearanceKey, preference);
        applyTheme();
      }
      if (event.target.id === 'ats-microphone') updateAudio({ microphoneId: event.target.value });
    });
    const volume = panel.querySelector('#ats-pilot-volume');
    volume.addEventListener('input', () => updateAudio({ pilotVolume: Number(volume.value) / 100 }));
    const access = panel.querySelector('#ats-mic-access');
    access.addEventListener('click', async () => {
      access.disabled = true;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        try { if (panel.open) await listMicrophones(); }
        finally { stream.getTracks().forEach(track => track.stop()); }
      } catch {
        panel.querySelector('#ats-mic-status').textContent = 'Microphone access is unavailable. Check this site’s microphone permission.';
      } finally { access.disabled = false; }
    });
    navigator.mediaDevices?.addEventListener?.('devicechange', () => { if (panel.open) listMicrophones(); });
  }
  function close() {
    if (!panel?.open) return;
    panel.close();
    // Return each original control to its exact place with its listeners intact.
    for (const { placeholder, node } of moved) placeholder.replaceWith(node);
    moved = [];
    opener?.setAttribute('aria-expanded', 'false');
    if (opener?.isConnected) opener.focus({ preventScroll: true });
  }
  function open(trigger = document.activeElement) {
    if (!panel) makePanel();
    if (panel.open) return;
    opener = trigger;
    const actions = panel.querySelector('#ats-screen-actions');
    const toolbar = trigger?.closest?.('.ats-masthead,.ats-desk-header');
    const sources = toolbar ? toolbar.querySelectorAll('[data-ats-desk-tools]') : document.querySelectorAll('[data-ats-desk-tools]');
    for (const source of sources) {
      if (!toolbar && (!source.parentElement?.getClientRects().length || source.parentElement.closest('[hidden], [inert]'))) continue;
      for (const node of [...source.children]) {
        if (node.hidden) continue;
        const placeholder = document.createComment('settings control');
        node.before(placeholder);
        actions.append(node);
        moved.push({ node, placeholder });
      }
    }
    panel.querySelector('#ats-screen-settings').hidden = moved.length === 0;
    let helpCount = 0;
    for (const button of panel.querySelectorAll('[data-call-help]')) {
      const action = document.querySelector(button.dataset.callHelp);
      button.hidden = !action || action.disabled || action.hidden;
      if (!button.hidden) helpCount++;
    }
    panel.querySelector('#ats-screen-help').hidden = helpCount === 0;
    applyTheme();
    panel.showModal();
    trigger?.setAttribute('aria-expanded', 'true');
    const percent = Math.round(audio.pilotVolume * 100);
    panel.querySelector('#ats-pilot-volume').value = percent;
    panel.querySelector('#ats-pilot-percent').value = percent + '%';
    listMicrophones();
  }
  window.ATSSuiteSettings = Object.freeze({ open, getAudio: () => ({ ...audio }) });
  function decorateHeader() {
    // Inline icons inherit ink in both themes and remain available offline.
    const icons = {
      guide: '<path d="M3 5h5a5 5 0 0 1 4 2 5 5 0 0 1 4-2h5v14h-5a5 5 0 0 0-4 2 5 5 0 0 0-4-2H3z"/><path d="M12 7v14"/>',
      settings: '<path d="m9 3 .7-1h4.6l.7 2.1 1.8 1 2.2-.4 2.2 3.9-1.4 1.7v2.1l1.4 1.7-2.2 3.9-2.2-.4-1.8 1-.7 2.1H9.7L9 18.6l-1.8-1-2.2.4-2.2-3.9 1.4-1.7v-2.1L2.8 8.6 5 4.7l2.2.4 1.8-1z"/><circle cx="12" cy="11.4" r="3"/>'
    };
    for (const link of document.querySelectorAll('.ats-masthead-actions .ats-guide-link,.ats-masthead-actions .ats-settings-trigger')) {
      const text = link.textContent.trim();
      link.setAttribute('aria-label', text);
      link.setAttribute('title', text);
      link.textContent = '';
      link.insertAdjacentHTML('afterbegin', '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true" focusable="false">' + icons[link.matches('.ats-guide-link') ? 'guide' : 'settings'] + '</svg>');
      const label = document.createElement('span');
      label.textContent = text;
      link.append(label);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', decorateHeader, { once: true });
  else decorateHeader();
  document.addEventListener('click', event => {
    const button = event.target.closest?.('[data-ats-settings-open]');
    if (button) open(button);
  });
})();
