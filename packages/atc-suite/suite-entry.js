/*
The contents of this file are subject to the Common Public Attribution License Version 1.0 (the "License"); you may not use this file except in compliance with the License. You may obtain a copy of the License at https://opensource.org/license/cpal_1-0. The License is based on the Mozilla Public License Version 1.1 but Sections 14 and 15 have been added to cover use of software over a computer network and provide for limited attribution for the Original Developer. In addition, Exhibit A has been modified to be consistent with Exhibit B.
Software distributed under the License is distributed on an "AS IS" basis, WITHOUT WARRANTY OF ANY KIND, either express or implied. See the License for the specific language governing rights and limitations under the License.
The Original Code is ATS SIM BOX.
The Original Developer is the Initial Developer.
The Initial Developer of the Original Code is Balaram Reddy. All portions of the code written by Balaram Reddy are Copyright (c) 2026 Balaram Reddy. All Rights Reserved.
Contributor(s): None designated in this initial notice.
No alternative licence is designated for this CPAL version. Historical MIT releases retain the permissions described in COPYRIGHT.md.
*/

(function () {
  'use strict';
  const instructor = document.getElementById('openInstructorSetup');
  const form = document.getElementById('entryJoinForm');
  const pin = document.getElementById('entryJoinPin');
  if (!instructor || !form || !pin) return;
  // The fragment prefills the controller window without sending a PIN to the
  // server or changing the cache key for the offline entry page.
  function prefillPin() {
    const fragment = new URLSearchParams((location.hash || '').slice(1));
    const params = new URLSearchParams(location.search);
    const value = fragment.get('pin') ?? params.get('pin');
    if (!/^\d{6}$/.test(value || '')) return;
    pin.value = value;
    document.getElementById('controllerposition')?.scrollIntoView?.({block: 'nearest'});
  }
  prefillPin();
  globalThis.addEventListener?.('hashchange', prefillPin);

  const urlFor = (page, requestPin = '') => {
    const url = new URL(page, location.href);
    url.searchParams.set('connection', 'local');
    if (requestPin) { url.searchParams.set('pin', requestPin); url.searchParams.set('join', '1'); }
    return url.href;
  };
  instructor.href = urlFor('instructor.html');
  pin.addEventListener('input', () => { pin.value = pin.value.replace(/\D/g, '').slice(0, 6); });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    location.assign(urlFor('student.html', pin.value));
  });
})();
