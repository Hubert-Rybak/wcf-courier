// Run the packaged Blood commands over pipes without opening a window.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { resolve } from 'node:path'
import { test } from 'node:test'

assert.ok(process.argv[2], 'Usage: node tests/desktop-core.mjs /path/to/courier')
const binary = resolve(process.argv[2])

async function invoke(command, input, failure) {
  const child = spawn(binary, ['--desktop', command], { windowsHide: true, timeout: 15000 })
  let stdout = ''
  let stderr = ''
  child.stdout.setEncoding('utf8').on('data', (text) => (stdout += text))
  child.stderr.setEncoding('utf8').on('data', (text) => (stderr += text))
  child.stdin.end(typeof input === 'string' ? input : JSON.stringify(input))
  const [code, signal] = await once(child, 'close')
  assert.equal(signal, null)
  if (failure) {
    assert.equal(code, 1)
    assert.equal(stdout, '')
    assert.match(stderr, failure)
    return
  }
  assert.equal(code, 0, stderr)
  assert.equal(stderr, '')
  return command === 'format' ? stdout : JSON.parse(stdout)
}

test('offline sample, WSDL discovery, lookup and fault use the desktop sample origin', async () => {
  const samples = await invoke('samples')
  const endpoint = 'http://courier.localhost/CustomerService.svc'
  const contract = await invoke('import', { url: endpoint + '?wsdl', documents: [] })
  assert.equal(contract.endpoint, endpoint)
  const sample = samples.find((item) => item.name === contract.name)
  const operation = contract.operations.find((op) => op.name === 'GetCustomer')
  assert.equal(operation.action, sample.operations.find((op) => op.name === 'GetCustomer').action)
  for (const [id, status, expected] of [
    [1043, 200, 'Jordan Lee'],
    [0, 500, 'customerId must be a positive integer.'],
  ]) {
    const { action, version, body } = operation
    const reply = await invoke('send', {
      endpoint,
      action,
      version,
      body: body.replace('1042', String(id)),
      headers: [],
      timeout: 5,
    })
    assert.equal(reply.status, status)
    assert.ok(reply.body.includes(expected))
  }
})

test('format returns only the XML bytes and handles UTF-8 across pipe reads', async () => {
  const text = 'Zażółć 世界'.repeat(5000)
  const result = await invoke('format', { body: `<root><name>${text}</name></root>`, indent: 2 })
  assert.equal(result, `<root>\n  <name>${text}</name>\n</root>`)
})

test('invalid input fails on stderr without writing a partial response', async () => {
  await invoke('unknown', undefined, /Unknown Courier command/)
  await invoke('import', '{}', /Invalid import/)
  await invoke('send', '{', /Invalid request/)
  await invoke('format', { body: '<root>\n</oops>', indent: 2 }, /Cannot format XML near line 2/)
  await invoke('format', ' '.repeat(16 * 1024 * 1024 + 1), /16 MiB/)
})

test('real loopback endpoints use curl and preserve SOAP 1.2 fault responses', async (t) => {
  const calls = []
  const service = createServer((req, res) => {
    let body = ''
    req.setEncoding('utf8')
    req.on('data', (chunk) => (body += chunk))
    req.on('end', () => {
      calls.push([req.method, req.headers['content-type'], body])
      res.writeHead(500, { 'Content-Type': 'application/soap+xml' }).end('<Fault/>')
    })
  })
  service.listen(0, '127.0.0.1')
  await once(service, 'listening')
  t.after(() => service.close())
  const endpoint = `http://127.0.0.1:${service.address().port}/CustomerService.svc`
  const body = '<Envelope><Body>Żółć</Body></Envelope>'
  const reply = await invoke('send', { endpoint, action: 'urn:test', version: '1.2', body, headers: [], timeout: 5 })
  assert.equal(reply.status, 500, reply.error)
  assert.equal(reply.body, '<Fault/>')
  assert.deepEqual(calls, [['POST', 'application/soap+xml; charset=utf-8; action="urn:test"', body]])
})

test('WCF imports resolve same-origin schemas and leave pasted documents offline', async (t) => {
  const calls = []
  const wsdl = (schema) => `<definitions xmlns="http://schemas.xmlsoap.org/wsdl/" xmlns:tns="urn:calc"
      xmlns:soap="http://schemas.xmlsoap.org/wsdl/soap/" targetNamespace="urn:calc">
    <types><schema xmlns="http://www.w3.org/2001/XMLSchema">
      <import namespace="urn:calc" schemaLocation="${schema}"/>
    </schema></types>
    <message name="Args"><part name="parameters" element="tns:Sum"/></message>
    <portType name="ICalc"><operation name="Add"><input message="tns:Args"/></operation></portType>
    <binding name="Basic" type="tns:ICalc">
      <soap:binding/><operation name="Add"><soap:operation soapAction="urn:calc/add"/></operation>
    </binding>
    <service name="Calculator"><port binding="tns:Basic"><soap:address location="${endpoint}"/></port></service>
  </definitions>`
  const xsd = `<schema targetNamespace="urn:calc" elementFormDefault="qualified" xmlns="http://www.w3.org/2001/XMLSchema">
    <element name="Sum"><complexType><sequence><element name="a" type="int" default="3"/></sequence></complexType></element>
  </schema>`
  const service = createServer((req, res) => {
    calls.push(req.url)
    res.setHeader('content-type', 'text/xml')
    if (req.url === '/Calc.svc?wsdl') return res.end(wsdl('?xsd=xsd0'))
    if (req.url === '/Calc.svc?xsd=xsd0') return res.end(xsd)
    if (req.url === '/Other.svc?wsdl') return res.end(wsdl('http://127.0.0.1:1/a.xsd'))
    res.writeHead(404).end()
  })
  service.listen(0, '127.0.0.1')
  await once(service, 'listening')
  t.after(() => service.close())
  const home = `http://127.0.0.1:${service.address().port}`
  const endpoint = home + '/Calc.svc'
  const contract = await invoke('import', { url: endpoint, documents: [] })
  assert.equal(contract.endpoint, endpoint, contract.error)
  assert.equal(contract.operations[0].action, 'urn:calc/add')
  assert.match(contract.operations[0].body, /<a>3<\/a>/)
  const blocked = await invoke('import', { url: home + '/Other.svc', documents: [] })
  assert.match(blocked.error, /Cross-origin/)
  await invoke('import', { url: '', documents: [wsdl(endpoint + '?xsd=xsd0')] })
  assert.deepEqual(calls, ['/Calc.svc?wsdl', '/Calc.svc?xsd=xsd0', '/Other.svc?wsdl'])
})
