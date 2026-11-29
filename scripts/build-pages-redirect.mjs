import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const destination = 'https://voice-qgh-reds.netlify.app/';
const projectPath = '/qgh-voice';

// This function also runs inside each published redirect page. Assigning only
// pathname/search/hash keeps the destination origin fixed for all old links.
function destinationFor(address, home, prefix) {
  const old = new URL(address);
  const next = new URL(home);
  const inProject = old.pathname === prefix || old.pathname.startsWith(prefix + '/');
  next.pathname = inProject ? old.pathname.slice(prefix.length) || '/' : old.pathname;
  next.search = old.search;
  next.hash = old.hash;
  return next;
}

// Use only this project's installed static data while an old desk finishes.
// Online room requests and URLs that contain session inputs go to the network.
function existingAsset(request, url, prefix) {
  const relative = url.pathname.slice(prefix.length + 1);
  if (!url.pathname.startsWith(prefix + '/') || /^(?:api|auth|rest|rpc)\//i.test(relative)
      || !/\.(?:js|mjs|css|wasm|json|png|webp|svg|woff2?|ttf|gz|onnx|bin|data)$/i.test(relative)) return null;
  for (const [key, value] of url.searchParams) {
    if (!['v', 'release'].includes(key) || url.searchParams.getAll(key).length !== 1
        || !/^[0-9][a-z\d.+-]{0,64}$/i.test(value)) return null;
  }
  const cacheScope = prefix.slice(1).replace(/[^a-z\d]+/gi, '-');
  const prefixes = ['qgh-simulator-' + cacheScope + '-v', 'reds-atc-suite-' + cacheScope + '-instructor-led-v'];
  if (relative.startsWith('pilot-voices/') || relative.startsWith('vendor/pilot-tts/')) {
    prefixes.push('qgh-pilot-voices-' + cacheScope + '-');
  }
  const voicePack = /^(?:instructor-led\/)?(?:voice-models\/qgh-vosk-en-us-small-0\.15\.tar\.gz|vendor\/vosk-browser-0\.0\.8\.js)$/.test(relative);
  return (async () => {
    for (const name of (await caches.keys()).reverse()) {
      if (!prefixes.some(start => name.startsWith(start)) && !(voicePack && name === 'qgh-offline-voice-pack-v1')) continue;
      const cache = await caches.open(name);
      const hit = await cache.match(request) || (url.search && await cache.match(url.origin + url.pathname));
      if (hit) return hit;
    }
    return fetch(request);
  })();
}

const entryPages = [
  'index.html', 'qgh.html', 'single.html', 'tactical.html', 'user-guide.html', 'training-centre.html',
  'instructor-led/index.html', 'instructor-led/instructor.html', 'instructor-led/student.html',
  'instructor-led/training-guide.html', 'procedural-beta/index.html', 'procedural-beta/procedural.html',
  'procedural-beta/procedural-guide.html',
];

function redirectPage(fallback) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>ATS SIM BOX has moved</title>
  <noscript><meta http-equiv="refresh" content="0;url=${fallback}"></noscript>
</head>
<body>
  <main>
    <h1>ATS SIM BOX has moved</h1>
    <p><a id="continue" href="${fallback}">Continue to ATS SIM BOX</a></p>
  </main>
  <script>
    const target = (${destinationFor.toString()})(location.href, '${destination}', '${projectPath}');
    document.getElementById('continue').href = target.href;
    if (location.href !== target.href) location.replace(target.href);
  </script>
</body>
</html>
`;
}

export async function buildRedirectSite(output) {
  await mkdir(output, {recursive: true});
  for (const path of entryPages) {
    const fallback = new URL(path.replace(/(^|\/)index\.html$/, '$1'), destination).href;
    const file = resolve(output, path);
    await mkdir(dirname(file), {recursive: true});
    await writeFile(file, redirectPage(fallback));
  }

  // The fallback resolves unknown deep links using their actual browser URL.
  const fallbackPage = redirectPage(destination);
  await writeFile(resolve(output, '404.html'), fallbackPage);

  // Previously installed shortcuts may launch through a cache-first worker.
  // Replace both historical workers at the same URLs. Serving the redirect as
  // HTML lets the browser preserve fragments, which fetch requests don't carry.
  const worker = `${existingAsset.toString()}
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  const scope = new URL(self.registration.scope);
  if (url.origin !== scope.origin) return;
  // An already open exercise can finish using its installed offline resources.
  if (event.request.mode !== 'navigate') {
    if (event.clientId) {
      const asset = existingAsset(event.request, url, '${projectPath}');
      if (asset) event.respondWith(asset);
    }
    return;
  }
  if (!url.pathname.startsWith(scope.pathname)) return;
  event.respondWith(new Response(${JSON.stringify(fallbackPage)}, {
    headers: {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'}
  }));
});
`;
  await Promise.all(['service-worker.js', 'instructor-led/service-worker.js'].map(path =>
    writeFile(resolve(output, path), worker)
  ));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const output = fileURLToPath(new URL('../artifacts/github-pages-redirect/', import.meta.url));
  await buildRedirectSite(output);
}
