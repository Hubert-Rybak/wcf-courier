// Start the compiled Blood app and a separate document/literal SOAP server.
import { chromium } from 'playwright-core'
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'

const calls = []
const server = createServer(async (req, res) => {
  let body = ''
  for await (const chunk of req) body += chunk
  calls.push({ url: req.url, headers: req.headers, body })
  res.setHeader('content-type', 'text/xml; charset=utf-8')
  if (req.url.endsWith('?wsdl'))
    return res.end(`<definitions xmlns="http://schemas.xmlsoap.org/wsdl/" xmlns:tns="urn:calc" xmlns:soap="http://schemas.xmlsoap.org/wsdl/soap/" targetNamespace="urn:calc">
    <types><schema xmlns="http://www.w3.org/2001/XMLSchema"><import namespace="urn:calc" schemaLocation="?xsd=xsd0"/></schema></types>
    <message name="Args"><part name="parameters" element="tns:Sum"/></message>
    <portType name="ICalc"><operation name="Add"><input message="tns:Args"/></operation></portType>
    <binding name="Basic" type="tns:ICalc"><soap:binding/><operation name="Add"><soap:operation soapAction="urn:calc/add"/></operation></binding>
    <service name="Calculator"><port binding="tns:Basic"><soap:address location="${endpoint}"/></port></service>
  </definitions>`)
  if (req.url.endsWith('?xsd=xsd0'))
    return res.end(`<schema targetNamespace="urn:calc" elementFormDefault="qualified" xmlns="http://www.w3.org/2001/XMLSchema">
    <element name="Sum"><complexType><sequence><element name="a" type="int" default="3"/><element name="b" type="int" default="2"/></sequence></complexType></element></schema>`)
  if (req.headers['content-type'].startsWith('application/soap+xml')) {
    res.statusCode = 500
    return res.end(
      '<s:Envelope xmlns:s="http://www.w3.org/2003/05/soap-envelope"><s:Body><s:Fault><s:Reason><s:Text>Test fault</s:Text></s:Reason></s:Fault></s:Body></s:Envelope>',
    )
  }
  res.setHeader('X-Value', 'ok: yes')
  res.end(
    '<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body><AddResult>5</AddResult></s:Body></s:Envelope>',
  )
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const endpoint = `http://127.0.0.1:${server.address().port}/Calc.svc`
const port = '3987'
const home = 'http://127.0.0.1:' + port
const app = spawn(process.env.COURIER_BIN || './courier', [], {
  env: { ...process.env, COURIER_PORT: port },
  stdio: 'inherit',
})
let browser, page
try {
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(home)).ok) break
    } catch {}
    await delay(50)
  }
  assert.equal((await fetch(home + '/api/send', { method: 'POST' })).status, 403)
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' })
  page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  page.setDefaultTimeout(4500)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(home)
  const click = (selector) => page.locator(selector).click()
  const checkText = (id, text) => page.locator(id).getByText(text, { exact: false }).first().waitFor()
  await checkText('#resEditor', 'Alex Morgan')
  await click('#import')
  await page.locator('#modalBody input[type=text]').fill(endpoint)
  await click('#confirm')
  await checkText('#reqEditor', 'Sum')
  assert.deepEqual(
    calls.map((c) => c.url),
    ['/Calc.svc?wsdl', '/Calc.svc?xsd=xsd0'],
  )
  assert.equal(await page.inputValue('#action'), 'urn:calc/add')
  assert.equal(await page.inputValue('#endpoint'), endpoint)
  await click('[data-req=headers]')
  await page.getByText('Add header', { exact: true }).click()
  await page.getByPlaceholder('Header name').fill('X-Test')
  await page.getByPlaceholder('Value', { exact: true }).fill('ok')
  await click('[data-req=auth]')
  await page.selectOption('#auth select', 'Basic')
  await page.getByPlaceholder('Username').fill('test')
  await page.getByPlaceholder('Password').fill('temp-password')
  await click('[data-req=body]')
  await click('#send')
  await checkText('#resEditor', 'AddResult')
  const call = calls.at(-1)
  assert.equal(call.headers.soapaction, '"urn:calc/add"')
  assert.equal(call.headers['content-type'], 'text/xml; charset=utf-8')
  assert.equal(call.headers['x-test'], 'ok')
  assert.equal(call.headers.authorization, 'Basic ' + Buffer.from('test:temp-password').toString('base64'))
  assert.match(call.body, /<a>3<\/a>\n +<b>2<\/b>/)
  assert.ok((await page.locator('#resEditor .cm-line').count()) > 1)
  await click('[data-res=raw]')
  assert.equal(await page.locator('#resEditor .cm-line').count(), 1)
  await click('[data-res=headers]')
  await checkText('#resHeaders', 'ok: yes')
  await page.selectOption('#version', '1.2')
  await page.keyboard.press('Control+Enter')
  await checkText('#resEditor', 'Test fault')
  assert.match(await page.innerText('#metrics'), /500/)
  const modern = calls.at(-1)
  assert.equal(modern.headers.soapaction, undefined)
  assert.equal(modern.headers['content-type'], 'application/soap+xml; charset=utf-8; action="urn:calc/add"')
  assert.match(modern.body, /2003\/05\/soap-envelope/)
  await click('#history')
  assert.equal(await page.locator('#tree .recent').count(), 2)
  await click('#save')
  await page.getByPlaceholder('Request name').fill('Saved test')
  await click('#confirm')
  await checkText('#tree', 'Saved test')
  assert.doesNotMatch(await page.evaluate(() => JSON.stringify(localStorage)), /temp-password|Basic /)
  await page.reload()
  await checkText('#requests', 'Saved test')
  assert.equal(await page.inputValue('#version'), '1.2')
  await click('#new')
  const body = page.locator('#reqEditor .cm-content')
  await body.click()
  await page.keyboard.press('Control+a')
  await page.keyboard.insertText('<root><value>é &amp; 中文</value></root>')
  await click('#format')
  await checkText('#toast', 'XML formatted')
  assert.equal(await body.locator('.cm-line').count(), 3)
  await page.setViewportSize({ width: 390, height: 844 })
  await click('#panel')
  await click('#collections')
  await page.locator('#tree .item button').getByText('GetCustomer', { exact: true }).click()
  await click('#send')
  await checkText('#resEditor', 'Alex Morgan')
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390)
  assert.deepEqual(errors, [])
  console.log('Passed WSDL, HTTP/SOAP, headers, auth, fault, editors, storage, history and mobile checks.')
} catch (e) {
  if (page) console.log(await page.locator('body').innerText())
  throw e
} finally {
  await browser?.close()
  server.close()
  app.kill()
}
