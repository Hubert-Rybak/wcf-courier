// Run with Node 22+ against the extracted package, without installing npm dependencies.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'

assert.ok(process.argv[2], 'Usage: node tests/release.mjs /path/to/Courier')
const cwd = resolve(process.argv[2])
const executable = resolve(cwd, process.platform === 'win32' ? 'courier.exe' : 'courier')

async function listen(server) {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  return server.address().port
}

test('extracted Courier serves its workspace and sends SOAP using system curl', { timeout: 30000 }, async (t) => {
  // Use an independent SOAP listener so the test cannot pass via the in-process demo dispatch.
  const calls = []
  const reply = '<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body><OK/></s:Body></s:Envelope>'
  const service = createServer((req, res) => {
    let body = ''
    req.setEncoding('utf8')
    req.on('data', (chunk) => (body += chunk))
    req.on('end', () => {
      calls.push({ method: req.method, action: req.headers.soapaction, body })
      res.setHeader('Content-Type', 'text/xml; charset=utf-8')
      res.end(reply)
    })
  })
  const servicePort = await listen(service)
  t.after(() => {
    service.close()
    service.closeAllConnections()
  })

  const reservation = createServer()
  const port = await listen(reservation)
  await new Promise((done) => reservation.close(done))
  const home = 'http://127.0.0.1:' + port
  const app = spawn(executable, [], {
    cwd,
    env: { ...process.env, COURIER_PORT: String(port), CODEX_PREVIEW_HOST: '' },
    stdio: 'inherit',
  })
  await once(app, 'spawn')
  t.after(async () => {
    if (app.exitCode !== null || app.signalCode !== null) return
    const exited = once(app, 'exit', { signal: AbortSignal.timeout(3000) })
    app.kill('SIGKILL')
    await exited
  })

  async function get(path, options = {}) {
    const signal = AbortSignal.any([t.signal, AbortSignal.timeout(8000)])
    const res = await fetch(home + path, { ...options, signal })
    assert.equal(res.status, 200, path + ' returned HTTP ' + res.status)
    return res
  }

  const deadline = Date.now() + 10000
  let html
  while (true) {
    assert.equal(app.exitCode ?? app.signalCode, null, 'Courier exited before startup')
    try {
      html = await (await get('/')).text()
      break
    } catch (error) {
      if (Date.now() >= deadline || error.cause?.code !== 'ECONNREFUSED') throw error
      await delay(100)
    }
  }
  assert.match(html, /<title>Courier/)
  assert.match(html, /src="\/app\.js"/)
  assert.match(html, /href="\/app\.css"/)
  assert.match(await (await get('/logo.svg')).text(), /<svg/)
  const script = await get('/app.js')
  assert.match(script.headers.get('content-type'), /javascript/)
  assert.ok((await script.text()).includes('X-Courier'), 'Missing Courier client code')
  const css = await (await get('/app.css')).text()
  const fonts = new Set(css.match(/[\w-]+\.woff2/g))
  assert.ok(fonts.size >= 2, 'Expected both editor and interface fonts')
  for (const font of fonts) {
    const bytes = await (await get('/' + font)).arrayBuffer()
    assert.equal(Buffer.from(bytes).toString('ascii', 0, 4), 'wOF2', font)
  }

  const samples = await (await get('/samples')).json()
  const { body, version, action } = samples
    .find((group) => group.name === 'CustomerService')
    .operations.find((op) => op.name === 'GetCustomer')
  async function send(endpoint) {
    const result = await get('/api/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Courier': '1' },
      body: JSON.stringify({ endpoint, body, version, action, headers: [], timeout: 5 }),
    })
    const response = await result.json()
    assert.equal(response.status, 200, response.error || response.body)
    return response.body
  }
  assert.match(await send(home + '/CustomerService.svc'), /<Name>Alex Morgan<\/Name>/)
  assert.equal(await send('http://127.0.0.1:' + servicePort + '/Test.svc'), reply)
  assert.deepEqual(calls, [{ method: 'POST', action: '"' + action + '"', body }])
})
