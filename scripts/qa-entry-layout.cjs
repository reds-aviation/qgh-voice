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

// Run against scripts/serve-preview.mjs with Playwright installed or on NODE_PATH.
const { chromium } = require(process.env.QGH_PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const base = process.env.QGH_QA_URL || 'http://127.0.0.1:4271/';
const routes = ['index.html', 'training-centre.html', 'qgh.html', 'instructor-led/index.html', 'procedural-beta/index.html'];

function inspectLayout() {
  const controls = ['.ats-masthead-brand', '.ats-guide-link', '.ats-settings-trigger']
    .map(selector => document.querySelector('header.ats-masthead ' + selector));
  const [brand, guide, settings] = controls;
  const brandEnd = brand.querySelector('span').getBoundingClientRect().right;
  const link = guide.getBoundingClientRect();
  if (brandEnd > link.left || link.right > settings.getBoundingClientRect().left) return 'overlapping header actions';
  for (const element of controls) {
    const {x, y, width, height} = element.getBoundingClientRect();
    if (!element.contains(document.elementFromPoint(x + width / 2, y + height / 2))) return 'obstructed ' + element.className;
  }
  if (document.documentElement.scrollWidth > innerWidth) return 'horizontal page overflow';
  if (document.querySelector('#exerciseConnection, #session-mode, option[value="online"]')) return 'retired connection choice';
  return null;
}

async function main() {
  const browser = await chromium.launch({channel: process.env.QGH_QA_BROWSER || 'msedge'});
  try {
    const page = await browser.newPage({hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block'});
    const missing = [];
    page.on('response', response => {
      if (response.request().resourceType() === 'image' && response.status() >= 400) missing.push(response.url());
    });
    for (const route of routes) {
      await page.goto(new URL(route, base).href);
      await page.evaluate(() => document.fonts.ready);
      for (const colorScheme of ['light', 'dark']) {
        await page.emulateMedia({colorScheme});
        await page.waitForSelector('html[data-theme="' + colorScheme + '"]');
        for (const width of [320, 360, 390, 421, 521, 561, 1366]) {
          await page.setViewportSize({width, height: width === 320 ? 568 : 768});
          const label = [route, colorScheme, width].join(' ');
          assert.equal(await page.evaluate(inspectLayout), null, label);
          if (width === 320) {
            const header = page.locator('header.ats-masthead');
            assert.ok(await header.getByRole('link', {name: 'Training Guide'}).isVisible(), label);
            const settings = header.getByRole('button', {name: 'Settings'});
            await settings.tap();
            await page.locator('#ats-settings[open]').waitFor();
            await page.keyboard.press('Escape');
            await page.locator('#ats-settings').waitFor({state: 'hidden'});
            assert.ok(await settings.evaluate(button => button === document.activeElement), label);
          }
        }
      }
    }
    assert.deepEqual(missing, []);
    console.log('Entry layout, accessible navigation, settings focus and image requests passed.');
  } finally {
    await browser.close();
  }
}

main().catch(error => {console.error(error); process.exitCode = 1;});
