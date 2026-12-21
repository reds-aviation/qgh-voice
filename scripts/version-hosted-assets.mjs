/*
The contents of this file are subject to the Common Public Attribution License Version 1.0 (the "License"); you may not use this file except in compliance with the License. You may obtain a copy of the License at https://opensource.org/license/cpal_1-0. The License is based on the Mozilla Public License Version 1.1 but Sections 14 and 15 have been added to cover use of software over a computer network and provide for limited attribution for the Original Developer. In addition, Exhibit A has been modified to be consistent with Exhibit B.
Software distributed under the License is distributed on an "AS IS" basis, WITHOUT WARRANTY OF ANY KIND, either express or implied. See the License for the specific language governing rights and limitations under the License.
The Original Code is ATS SIM BOX.
The Original Developer is the Initial Developer.
The Initial Developer of the Original Code is Balaram Reddy. All portions of the code written by Balaram Reddy are Copyright (c) 2026 Balaram Reddy. All Rights Reserved.
Contributor(s): None designated in this initial notice.
No alternative licence is designated for this CPAL version. Historical MIT releases retain the permissions described in COPYRIGHT.md.
*/

import {readFile, readdir, writeFile} from 'node:fs/promises';
import {relative, resolve} from 'node:path';
import {createHash} from 'node:crypto';

const assetExtension = /\.(?:css|m?js|wasm|json)$/i;
const stableWorker = /(?:^|\/)(?:service-worker|browser-worker)\.js$/;
const integrityManaged = /^(?:pilot-voices\/|vendor\/(?:pilot-tts\/|vosk-browser-[\d.]+\.js$))/;

export const headerAssetPaths = Object.freeze([
  'suite-appearance.css', 'suite-appearance.js', 'appearance-dark.css',
  'suite-landing.css', 'suite-landing-register.js', 'flow-theme.css',
  'iaf-theme.css', 'desk-header.css', 'desk-header.js', 'voice.css'
]);

// The hosted interface can change between native app releases. A previous
// service worker must yield these new URLs to the network until it activates.
export async function createHostedHeaderRevision(outputRoot, revision) {
  safeRevision(revision);
  const hash = createHash('sha256');
  for (const path of ['index.html', ...headerAssetPaths]) {
    hash.update(path).update('\0').update(await readFile(resolve(outputRoot,path))).update('\0');
  }
  return safeRevision(revision + '-ui-' + hash.digest('hex').slice(0,12));
}

function safeRevision(revision) {
  if (!/^[a-z0-9][a-z0-9.+-]{0,79}$/i.test(revision)) throw new Error('Invalid hosted asset revision.');
  return revision;
}

async function hostedFiles(root) {
  const files = [];
  async function inventory(directory) {
    for (const entry of await readdir(directory, {withFileTypes:true})) {
      const path = resolve(directory, entry.name);
      if (entry.isDirectory()) await inventory(path);
      else if (entry.isFile()) files.push(relative(root, path).replaceAll('\\', '/'));
    }
  }
  await inventory(root);
  return files.sort();
}

// Navigation can deliver new HTML while the previous worker still controls
// the window. Give the page and its whole module graph a build-specific key,
// even when the installed application version hasn't changed.
export async function createHostedRuntimeRevision(outputRoot, revision) {
  safeRevision(revision);
  const root = resolve(outputRoot), hash = createHash('sha256');
  for (const path of await hostedFiles(root)) {
    if (!assetExtension.test(path) && !path.endsWith('.html')) continue;
    if (integrityManaged.test(path) || headerAssetPaths.includes(path) || /(?:^|\/)service-worker\.js$/.test(path)) continue;
    hash.update(path).update('\0').update(await readFile(resolve(root, path))).update('\0');
  }
  return safeRevision(revision + '-web-' + hash.digest('hex').slice(0,12));
}

// Existing workers and their room names are lifetime identities, not hot-swap
// targets. Their imports/WASM are qualified when a fresh worker is loaded.
export async function versionHostedAssets(outputRoot, revision, headerRevision = revision) {
  safeRevision(revision);
  safeRevision(headerRevision);
  const root = resolve(outputRoot), files = await hostedFiles(root);
  const assets = new Set(files.filter(path => assetExtension.test(path) && !integrityManaged.test(path)));
  function qualify(reference, emitter) {
    if (/^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(reference)) return reference;
    const url = new URL(reference, 'https://suite-build.invalid/' + emitter);
    const target = url.pathname.slice(1);
    if (!assets.has(target) || stableWorker.test(target)) return reference;
    url.searchParams.set('release', headerAssetPaths.includes(target) ? headerRevision : revision);
    return reference.split(/[?#]/, 1)[0] + url.search + url.hash;
  }
  for (const file of files) {
    if (!/\.(?:html|css|m?js)$/i.test(file) || /(?:^|\/)service-worker\.js$/.test(file) || integrityManaged.test(file)) continue;
    const path = resolve(root, file), original = await readFile(path, 'utf8');
    let updated;
    if (file.endsWith('.html')) {
      updated = original.replace(/\b(src|href)=(['"])([^'"\r\n]+)\2/g, (all, attribute, quote, value) => {
        const qualified = qualify(value.replaceAll('&amp;', '&'), file);
        return `${attribute}=${quote}${qualified.replaceAll('&', '&amp;')}${quote}`;
      });
    } else {
      updated = original.replace(/(['"])([^'"\r\n]+?\.(?:m?js|css|wasm|json)(?:[?#][^'"\r\n]*)?)\1/g, (all, quote, value, offset) => {
        // Built UMD files remain loadable by Node as well as browser scripts.
        if (/\brequire\s*\(\s*$/.test(original.slice(Math.max(0, offset - 30), offset))) return all;
        return quote + qualify(value, file) + quote;
      });
    }
    if (updated !== original) await writeFile(path, updated, 'utf8');
  }
}

// The path/method/origin allowlist runs before this query check. Only the exact
// current revision can use its query-free offline shell entry; an older worker
// must let a new release reach the network rather than supply old cached code.
export function releaseQueryGuard(revision, headerRevision = revision, suiteRelativeRoot = './') {
  safeRevision(revision);
  safeRevision(headerRevision);
  if (!['./','../'].includes(suiteRelativeRoot)) throw new Error('Invalid suite worker root.');
  const selectRevision = headerRevision === revision ? `const suiteRevision = '${revision}';` : `const assetName = requestUrl.pathname.slice(requestUrl.pathname.lastIndexOf('/') + 1);
  const sharedHeader = ${JSON.stringify(headerAssetPaths)}.includes(assetName)
    && requestUrl.pathname === new URL('${suiteRelativeRoot}' + assetName, self.registration.scope).pathname;
  const suiteRevision = sharedHeader ? '${headerRevision}' : '${revision}';`;
  return `${selectRevision}
  const isSuiteAsset = !PAGE_SHELL_PATHS.has(requestUrl.pathname)
    && /\\.(?:css|m?js|wasm|json)$/i.test(requestUrl.pathname)
    && !/(?:^|\\/)(?:service-worker|browser-worker)\\.js$/.test(requestUrl.pathname)
    && !/(?:^|\\/)(?:pilot-voices\\/|vendor\\/pilot-tts\\/)/.test(requestUrl.pathname)
    && requestUrl.searchParams.get('release') === suiteRevision
    && [...requestUrl.searchParams.keys()].length === new Set(requestUrl.searchParams.keys()).size
    && [...requestUrl.searchParams.keys()].every(key => ['v', 'release'].includes(key))
    && (!requestUrl.searchParams.has('v') || requestUrl.searchParams.get('v') === APP_VERSION);`;
}
