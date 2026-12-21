/*
The contents of this file are subject to the Common Public Attribution License Version 1.0 (the "License"); you may not use this file except in compliance with the License. You may obtain a copy of the License at https://opensource.org/license/cpal_1-0. The License is based on the Mozilla Public License Version 1.1 but Sections 14 and 15 have been added to cover use of software over a computer network and provide for limited attribution for the Original Developer. In addition, Exhibit A has been modified to be consistent with Exhibit B.
Software distributed under the License is distributed on an "AS IS" basis, WITHOUT WARRANTY OF ANY KIND, either express or implied. See the License for the specific language governing rights and limitations under the License.
The Original Code is ATS SIM BOX.
The Original Developer is the Initial Developer.
The Initial Developer of the Original Code is Balaram Reddy. All portions of the code written by Balaram Reddy are Copyright (c) 2026 Balaram Reddy. All Rights Reserved.
Contributor(s): None designated in this initial notice.
No alternative licence is designated for this CPAL version. Historical MIT releases retain the permissions described in COPYRIGHT.md.
*/

import {readFile, writeFile, copyFile} from 'node:fs/promises';
import {resolve} from 'node:path';

// Keep each desk’s own header class for its existing setup/live visibility rules.
function normalizeHeader(html, prefix, surface) {
  const guideAnchor = ({qgh:'qgh',single:'qgh',tactical:'qgh',instructor:'instructor','host-setup':'instructor',join:'instructor',procedural:'procedural'})[surface];
  return html.replace(/(<header\b[^>]*class="[^"]*(?:entry-header|app-header|tactical-app-header|site-header|topbar|common-header)[^"]*"[^>]*>)([\s\S]*?)<\/header>/, (_, opening, oldContents) => {
    const tools = [];
    // Preserve original IDs, destinations and module listeners for context-specific actions.
    for (const match of oldContents.matchAll(/<(a|button)\b[^>]*>[\s\S]*?<\/\1>/gi)) {
      const action = match[0];
      const label = action.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (surface === 'host-setup' && action.includes('class="wordmark"')) {
        tools.push('<a data-ats-dismiss-settings href="index.html">Choose your position</a>');
        continue;
      }
      if (/training\s+(guide|centre)|suite\s+home|atc\s+suite|ATS\s+SIM\s+BOX/i.test(label)) continue;
      tools.push(action.replace(/^<(a|button)\b/, '<$1 data-ats-dismiss-settings').replace(/>CHANGE QGH TYPE</g, '>Change QGH type<'));
    }
    const help = `<div class="ats-help-dock" data-ats-help-dock></div>`;
    const guideURL = prefix + 'training-centre.html' + (guideAnchor ? '#' + guideAnchor : '');
    return opening.replace(/class="/, 'class="ats-masthead ') +
      `<a class="ats-masthead-brand" href="${prefix}index.html" aria-label="ATS SIM BOX home"><img src="${prefix}iaf-roundel.png" width="40" height="40" alt=""><span>ATS SIM BOX</span></a>
      <nav class="ats-masthead-actions" aria-label="Suite navigation"><a class="ats-guide-link" href="${guideURL}"${guideAnchor ? ' target="_blank" rel="noopener"' : ''}>Training Guide</a><button type="button" class="ats-settings-trigger" data-ats-settings-open aria-haspopup="dialog">Settings</button></nav>
      ${tools.length ? '<div data-ats-desk-tools hidden>' + tools.join('') + '</div>' : ''}${help}</header>`;
  });
}

// Preserve the relative URL, review ID and navigation behaviour of each existing home link.
function styleSuiteHomeLinks(html) {
  const house = '<svg aria-hidden="true" focusable="false" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m3 10 9-7.5 9 7.5M5.5 9v11h4.25v-6.5h4.5V20h4.25V9"/></svg>';
  return html.replace(/<a\b([^>]*)>\s*(?:(?:ATS\s+)?Suite\s+home|ATC\s+suite)\s*<\/a>/gi, (link, attributes) => {
    if (!/\bhref="(?:\.\/|(?:\.\.\/)?index\.html)"/i.test(attributes)) return link;
    return `<a${attributes} data-suite-home title="ATS SIM BOX home">${house}Home</a>`;
  });
}

// This is a Pages presentation layer. Flight controls and exercise canvases keep
// their original styles; the selectors follow each existing setup/desk state.
export async function buildEntryTheme(output, root, version) {
  for (const asset of ['flow-theme.css', 'iaf-theme.css', 'qgh-cloudbreak.webp', 'exercise-motion.js', 'suite-appearance.js', 'suite-appearance.css', 'appearance-dark.css', 'desk-header.js', 'desk-header.css']) {
    await copyFile(resolve(root, 'packages/site-landing', asset), resolve(output, asset));
  }
  const pages = [
    ['qgh.html', 'qgh'], ['single.html', 'single'], ['tactical.html', 'tactical'],
    ['instructor-led/index.html', 'instructor'], ['instructor-led/instructor.html', 'host-setup'],
    ['instructor-led/student.html', 'join'], ['procedural-beta/index.html', 'procedural'],
    ['procedural-beta/procedural.html', 'procedural'], ['training-centre.html', 'guide'],
    ['user-guide.html', 'guide'], ['instructor-led/training-guide.html', 'guide'],
    ['procedural-beta/procedural-guide.html', 'guide'],
  ];
  for (const [page, surface] of pages) {
    const prefix = page.includes('/') ? '../' : '';
    const path = resolve(output, page);
    let html = await readFile(path, 'utf8');
    // These entry rules own the final layout for both training families.
    // Keep their existing version query while moving them after the Pages theme.
    let entryStyle = '';
    if (['instructor', 'join', 'procedural'].includes(surface)) {
      html = html.replace(/<link\b[^>]*href="suite-entry\.css(?:\?[^\"]*)?"[^>]*>\s*/g, link => {
        if (entryStyle) throw new Error(`Duplicate suite entry stylesheet: ${page}`);
        entryStyle = link.trim();
        return '';
      });
      if (!entryStyle) throw new Error(`Missing suite entry stylesheet: ${page}`);
    }
    // Published Pages uses the shared tour; keep legacy engine assets for old recordings/builds.
    if(['qgh','single','tactical'].includes(surface))html=html.replace(/<script[^>]+src="guided-familiarisation\.js[^\"]*"[^>]*><\/script>\s*/g,'').replace(/<link[^>]+href="guided-familiarisation\.css[^\"]*"[^>]*>\s*/g,'');
    html = html.replace('<body', `<body data-suite-surface="${surface}"`)
      .replace('</head>', `<link rel="stylesheet" href="${prefix}flow-theme.css?release=${version}">${entryStyle}<link rel="stylesheet" href="${prefix}iaf-theme.css?release=${version}"></head>`);
    const chromeColour = '<meta name="theme-color" content="#64b4e6">';
    const previousChrome = /<meta\s+name="theme-color"\s+content="[^"]*"[^>]*>/i;
    html = previousChrome.test(html)
      ? html.replace(previousChrome, chromeColour)
      : html.replace('</head>', chromeColour + '</head>');
    if (surface === 'qgh') {
      html = html.replace('<title>QGH Simulator</title>', '<title>ATS SIM BOX · QGH</title>')
        .replace('<h1>QGH SIMULATOR</h1>', '<h1>ATS SIM BOX</h1>')
        .replace('SELECT QGH TYPE', 'INDIVIDUAL PRACTICE')
        .replace('<h2 id="entryTitle">Choose your exercise</h2>', '<h1 id="entryTitle">QGH</h1><p class="flow-subtitle">Cloud-breaking procedure</p>')
        .replace('Practise one aircraft, or manage a small tactical flight. Each path opens its own setup before the exercise begins.', 'Practise the QGH cloud-breaking procedure. Choose a single aircraft or tactical flight, then prepare your exercise.')
        .replace('<nav class="entry-options"', '<div class="flow-section-label">CHOOSE YOUR EXERCISE<span></span></div><nav class="entry-options"')
        .replace('“Order in the air begins with clarity on the ground.”', 'QGH · CLOUD-BREAKING PROCEDURE · INDIVIDUAL PRACTICE');
    } else if (surface === 'instructor') {
      html = html.replace('One shared airspace.<br>Three training perspectives.', 'Train together.<br>Build confidence.')
        .replace('INSTRUCTOR · CONTROLLER TRAINING', 'QGH &amp; SRA · INSTRUCTOR-LED')
        .replace('Configure 1–24 aircraft. The instructor controls the exercise; the trainee works from the selected sensor picture.', 'QGH cloud-breaking, SRE/vectoring and SRA. One instructor shapes the traffic; one controller works the procedure.')
        .replace('<span>QGH / D/F</span>', '<span>QGH · CLOUD BREAKING</span>');
    } else if (surface === 'procedural') {
      html = html.replace('INSTRUCTOR LED · PROCEDURAL CONTROL', 'PROCEDURAL CONTROL · INSTRUCTOR-LED')
        .replace('One airspace.<br>Your exercise.', 'One airspace.<br>Every decision matters.')
        .replace('Set the traffic. Share the PIN. Work the procedure.', 'Aerodrome, approach and area control in one shared exercise. Set the traffic. Work the procedure.')
        .replace('Build the exercise.', 'Instructor setup')
        .replace('Join with the session PIN.', 'Controller position');
      // The shared entry already supplies this label. Older entry markup still
      // needs the presentation-layer label, but a second copy crowds the form.
      if (!/prepare your position/i.test(html)) {
        html = html.replace('<div class="entry-desks">', '<div class="flow-section-label">PREPARE YOUR POSITION<span></span></div><div class="entry-desks">');
      }
    }
    // Operational guides stay public; the owner’s hardware handbook is private.
    if (['qgh', 'instructor', 'procedural', 'guide'].includes(surface)) {
      html = html.replace('</body>', `<div class="flow-footer" role="region" aria-label="About the simulator"><span>ATS SIM BOX</span><span>INDEPENDENT TRAINING SIMULATOR</span></div></body>`);
    }
    if (['qgh','single','tactical','instructor','host-setup','join','procedural'].includes(surface)) {
      html = html.replace('</head>', `<script defer src="${prefix}exercise-motion.js"></script></head>`);
    }
    html = html.replace('</head>', `<link rel="stylesheet" href="${prefix}suite-appearance.css"><link rel="stylesheet" href="${prefix}appearance-dark.css"><script src="${prefix}suite-appearance.js"></script></head>`);
    if (['single', 'tactical', 'host-setup', 'join', 'procedural'].includes(surface)) {
      html = html.replace('</head>', `<link rel="stylesheet" href="${prefix}desk-header.css"><script defer src="${prefix}desk-header.js"></script></head>`);
    }
    html=styleSuiteHomeLinks(normalizeHeader(html, prefix, surface));
    await writeFile(path, html);
  }
}
