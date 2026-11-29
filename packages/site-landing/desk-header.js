/* ATS SIM BOX · shared live exercise header. The simulator owns each control and clock. */
(() => {
  'use strict';
  const byId = id => id ? document.getElementById(id) : null;
  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }
  function install(root, frame, mode) {
    if (!frame || frame.querySelector('.ats-desk-header')) return;
    const procedural = mode === 'Procedural';
    const student = mode === 'Controller';
    const instructor = mode === 'Instructor';
    const paired = procedural || student || instructor;
    const single = mode === 'Single QGH';
    const title = byId(procedural ? 'exercise-title' : instructor ? 'modeKicker' : student ? 'studentModeTitle' : single ? 'consoleTitle' : 'tConsoleTitle');
    const button = (label, style) => {
      const node = element('button', style, label);
      node.type = 'button';
      return node;
    };
    const head = element('section', 'ats-desk-header');
    head.setAttribute('aria-label', 'Exercise header');
    const brand = element('div', 'desk-brand');
    const logo = element('img');
    logo.alt = '';
    logo.src = new URL((paired ? '../' : './') + 'iaf-roundel.png', document.baseURI).href;
    const brandCopy = element('div');
    brandCopy.append(element('strong', '', 'ATS SIM BOX'), element('small', '', mode));
    brand.append(logo, brandCopy);
    const context = element('div', 'desk-context');
    if (title) { title.classList.add('desk-title'); context.append(title); }
    const actions = element('div', 'desk-actions');
    const tools = element('div');
    tools.setAttribute('data-ats-desk-tools', '');
    tools.hidden = true;
    const addTool = (node, dismiss = false) => {
      if (!node) return;
      if (dismiss) node.setAttribute('data-ats-dismiss-settings', '');
      tools.append(node);
    };
    const clock = procedural ? byId('clock') : instructor ? byId('instructorClock') : student ? byId('studentClock') : null;
    const state = byId(procedural ? 'clock-state' : instructor ? 'exerciseState' : student ? 'studentExerciseState' : single ? 'badge' : 'tConsoleBadge');
    if (clock) {
      const timer = element('span', 'desk-timer');
      timer.setAttribute('aria-label', 'Exercise time');
      timer.append(clock);
      context.append(timer);
    }
    if (state) { state.classList.add('desk-state'); context.append(state); }
    if (paired) {
      addTool(byId(procedural ? 'workspace-options-toggle' : instructor ? 'workspaceOptionsToggle' : 'studentOptionsToggle'), true);
      const rail = procedural ? root.querySelector('#edge-actions .ats-core-tools') : byId('instructorTools');
      if (rail) {
        const startup = byId(procedural ? 'open-start-setup' : 'openStartSetup');
        if (startup) rail.append(startup);
        if (procedural) rail.append(byId('incoming-calls-open'));
      }
      if (student) addTool(byId('togglePilotAudio'));
      if (procedural) addTool(byId('role'));
      addTool(byId(procedural ? 'step' : instructor ? 'quickAdvanceMinute' : student ? 'reconnectStudent' : ''));
      if (instructor) addTool(byId('clockSettings'));
      addTool(frame.querySelector('.ats-meeting-join'));
      const logout = byId('workspaceLogout');
      if (logout) {
        const leave = button('Leave exercise');
        leave.addEventListener('click', () => logout.click());
        addTool(leave, true);
      }
    } else {
      const selection = byId('qghTypeSelection');
      if (selection) {
        const change = button('Change exercise');
        change.addEventListener('click', () => selection.click());
        addTool(change, true);
      }
      const guide = element('a', '', 'Training Guide');
      guide.href = 'training-centre.html#qgh';
      guide.target = '_blank';
      guide.rel = 'noopener';
      addTool(guide);
      if (!single && byId('tTrackMeta')) context.append(byId('tTrackMeta'));
    }
    // Resolve before moving the lifecycle group; it also contains the end action.
    const end = byId(procedural ? 'terminate-quick' : instructor ? 'terminateExercise' : student ? '' : single ? 'terminate' : 'tTerminate');
    if (procedural || instructor) {
      const group = byId(procedural ? 'clock-controls' : 'instructorRunActions');
      group.classList.add('desk-run-actions');
      actions.append(group);
    }
    const help = element('span', 'desk-help');
    const link = element('a', 'desk-help-link', 'Help');
    link.href = (paired ? '../' : '') + 'training-centre.html#' + (procedural ? 'procedural' : paired ? 'instructor' : 'qgh');
    link.target = '_blank';
    link.rel = 'noopener';
    help.append(link);
    const settings = button('Settings', 'ats-settings-trigger');
    settings.setAttribute('data-ats-settings-open', '');
    settings.setAttribute('aria-haspopup', 'dialog');
    actions.append(help, settings);
    if (end) {
      const danger = element('span', 'desk-end-group');
      end.classList.add('desk-end');
      if (!procedural) end.textContent = 'End exercise';
      danger.append(end);
      actions.append(danger);
    }
    const connection = byId(procedural ? 'connection' : student ? 'connectionState' : '');
    const picture = student && byId('pictureFreshness');
    const healthDetails = new Map();
    for (const node of [connection, picture]) {
      if (!node) continue;
      const health = element('span', 'desk-health');
      health.append(node);
      context.append(health);
      const detail = element('p');
      tools.append(detail);
      healthDetails.set(node, detail);
    }
    function sync() {
      const phase = state?.textContent.trim().toLowerCase() || '';
      if (head.dataset.phase !== phase) head.dataset.phase = phase;
      for (const [node, detail] of healthDetails) {
        const issue = /lost|unavailable|disconnect|reconnect|stale|frozen|stalled|error/i.test(node.textContent);
        if (node.parentElement.hidden === issue) node.parentElement.hidden = !issue;
        if (detail.textContent !== node.textContent) detail.textContent = node.textContent;
      }
    }
    if (typeof MutationObserver === 'function') {
      const observe = new MutationObserver(sync);
      for (const node of [state, connection, picture]) if (node) observe.observe(node, {childList:true, characterData:true, subtree:true});
    }
    sync();
    head.append(brand, context, actions, tools);
    frame.classList.add('ats-desk-frame');
    frame.prepend(head);
    document.dispatchEvent(new Event('atsdeskheaderready'));
  }
  function init() {
    for (const [id, selector, mode] of [
      ['desk','.exercisebar','Procedural'], ['activeWorkspace','.workspace-head','Instructor'],
      ['studentWorkspace','.student-head','Controller'], ['console','.console-head','Single QGH'],
      ['tConsole','.tactical-console-head','Tactical QGH']
    ]) {
      const root = byId(id);
      if (!root) continue;
      const mount = () => install(root, root.querySelector(selector), mode);
      if (id === 'console' || id === 'tConsole' || root.dataset.atsLayout) mount();
      else {
        const pending = new MutationObserver(() => {
          if (root.dataset.atsLayout) { pending.disconnect(); mount(); }
        });
        pending.observe(root, {attributes:true, attributeFilter:['data-ats-layout']});
      }
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true});
  else init();
})();
