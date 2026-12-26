// Drives headless Chromium over its debugging port, and serves a folder. No packages needed (Node 22 or newer).
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {rmSync} from 'node:fs';
import {mkdtemp, readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {extname, join, normalize} from 'node:path';

const TYPE = {'.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.txt': 'text/plain', '.xml': 'application/xml'};

export async function serve(root, prefix = '/') {
  const server = createServer(async (q, a) => {
    let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    if (p.startsWith(prefix)) p = '/' + p.slice(prefix.length); else p = '/missing';
    if (p.endsWith('/')) p += 'index.html';
    try {
      const body = await readFile(join(root, normalize(p)));
      a.writeHead(200, {'content-type': TYPE[extname(p)] ?? 'application/octet-stream'}).end(body);
    } catch { a.writeHead(404).end('missing'); }
  });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  return {url: `http://127.0.0.1:${server.address().port}${prefix}`, stop: () => server.close()};
}

export async function browser() {
  const dir = await mkdtemp(join(tmpdir(), 'pyramids-chrome-'));
  const child = spawn(process.env.CHROME ?? 'chromium', ['--headless=new', '--no-first-run', '--hide-scrollbars',
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--remote-debugging-port=0', `--user-data-dir=${dir}`, 'about:blank'],
  {stdio: ['ignore', 'ignore', 'pipe']});
  // Remove the browser's own temporary folder, or every run leaves about 12 MB behind.
  process.on('exit', () => { child.kill('SIGKILL'); try { rmSync(dir, {recursive: true, force: true, maxRetries: 5, retryDelay: 100}); } catch { /* still in use */ } });
  const url = await new Promise((ok, no) => {
    let s = '';
    child.stderr.on('data', d => { s += d; const m = /DevTools listening on (\S+)/.exec(s); if (m) ok(m[1]); });
    child.on('exit', () => no(new Error('Chromium stopped: ' + s)));
  });
  const ws = new WebSocket(url), wait = new Map(), pages = new Map();
  let n = 0;
  await new Promise(ok => { ws.onopen = ok; });
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => {
    wait.set(++n, [ok, no]); ws.send(JSON.stringify({id: n, method, params, sessionId}));
  });
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id) { const [ok, no] = wait.get(m.id); wait.delete(m.id); m.error ? no(new Error(m.error.message)) : ok(m.result); } else pages.get(m.sessionId)?.(m);
  };
  return {
    async page({width = 1200, height = 900, dark = false, js = true, touch = false, block = []} = {}) {
      const {targetId} = await send('Target.createTarget', {url: 'about:blank', newWindow: true});
      const {sessionId} = await send('Target.attachToTarget', {targetId, flatten: true});
      const s = (m, p) => send(m, p, sessionId), errors = [], requests = [];
      let loaded = null;
      pages.set(sessionId, m => {
        const p = m.params;
        if (m.method === 'Page.loadEventFired') loaded?.();
        if (m.method === 'Runtime.exceptionThrown') errors.push(p.exceptionDetails.exception?.description ?? p.exceptionDetails.text);
        if (m.method === 'Network.requestWillBeSent') requests.push(p.request.url);
        if (m.method === 'Network.responseReceived' && p.response.status >= 400 && !p.response.url.endsWith('/favicon.ico')) errors.push(`${p.response.status} ${p.response.url}`);
      });
      await Promise.all([s('Page.enable'), s('Runtime.enable'), s('Network.enable')]);
      await s('Emulation.setFocusEmulationEnabled', {enabled: true});  // or hidden windows stop drawing
      await s('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor: 1, mobile: touch});
      if (touch) await s('Emulation.setTouchEmulationEnabled', {enabled: true});
      await s('Emulation.setEmulatedMedia', {features: [{name: 'prefers-color-scheme', value: dark ? 'dark' : 'light'}]});
      if (block.length) await s('Network.setBlockedURLs', {urls: block});
      if (!js) await s('Emulation.setScriptExecutionDisabled', {value: true});
      const self = {
        errors, requests,
        async open(to) {
          const p = new Promise((ok, no) => { const t = setTimeout(() => no(new Error('No load within 30 s: ' + to)), 30000); loaded = () => { clearTimeout(t); ok(); }; });
          await s('Page.navigate', {url: to}); await p;
        },
        async run(f, ...args) {
          const r = await s('Runtime.evaluate', {expression: `(${f})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true});
          if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
          return r.result.value;
        },
        async until(f, ms = 20000) {
          for (const end = Date.now() + ms; Date.now() < end;) { if (await self.run(f)) return true; await new Promise(ok => setTimeout(ok, 100)); }
          return false;
        },
        // a real key press, held until the given check is done
        async key(key, code, hold = async () => {}) {
          const k = {key, code, windowsVirtualKeyCode: {Escape: 27, Enter: 13}[key] ?? 0};
          await s('Input.dispatchKeyEvent', {type: 'keyDown', ...k}); await hold(); await s('Input.dispatchKeyEvent', {type: 'keyUp', ...k});
        },
        async shot(o = {}) { return Buffer.from((await s('Page.captureScreenshot', o)).data, 'base64'); },
        close: () => send('Target.closeTarget', {targetId}),
      };
      return self;
    },
    stop() { ws.close(); child.kill(); },
  };
}
