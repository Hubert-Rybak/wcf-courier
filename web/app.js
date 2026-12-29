import './styles.css'
import { editor } from './editor'
import {
  createElement,
  Library,
  History,
  Search,
  Plus,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  Ellipsis,
  CodeXml,
  X,
  Upload,
  CircleHelp,
  Settings,
  Send,
  Save,
  Copy,
  WrapText,
  Maximize,
  Minimize,
  AlignLeft,
  Lock,
  Clock,
  HardDrive,
  Download,
  PanelLeft,
  Keyboard,
  Trash2,
  CircleAlert,
  LoaderCircle,
} from 'lucide'

const $ = (s) => document.querySelector(s)
const $$ = (s) => [...document.querySelectorAll(s)]
const icon = (i) => createElement(i, { 'aria-hidden': 'true' })
const node = (tag, cls, text) => {
  const n = document.createElement(tag)
  n.className = cls
  if (text !== undefined) n.textContent = text
  return n
}
function button(label, i, click, cls = 'icon') {
  const b = node('button', cls)
  b.type = 'button'
  b.title = label
  b.setAttribute('aria-label', label)
  if (i) b.append(icon(i))
  if (cls !== 'icon') b.append(node('span', '', label))
  b.onclick = click
  return b
}
function bind(id, i, fn) {
  const b = $('#' + id)
  b.replaceChildren(icon(i))
  b.setAttribute('aria-label', b.title)
  b.onclick = fn
}
const icons = {
  Library,
  History,
  Search,
  Plus,
  ChevronDown,
  Import: Upload,
  Send,
  Save,
  Format: AlignLeft,
  Lock,
  PanelLeft,
  CodeXml,
  Keyboard,
}
$$('[data-icon]').forEach((n) => n.replaceWith(icon(icons[n.dataset.icon])))
let notice
function toast(text) {
  clearTimeout(notice)
  $('#toast').textContent = text
  $('#toast').hidden = false
  notice = setTimeout(() => ($('#toast').hidden = true), 3200)
}
async function api(path, data) {
  const res = await fetch('/api/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Courier': '1' },
    body: JSON.stringify(data),
  })
  if (!res.ok) throw Error((await res.text()) || `HTTP ${res.status}`)
  if (path === 'format') return res.text()
  const result = await res.json()
  if (result.error) throw Error(result.error)
  return result
}
function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem('courier:' + key)) ?? fallback
  } catch {
    return fallback
  }
}
function persist(key, value) {
  try {
    localStorage.setItem('courier:' + key, JSON.stringify(value))
  } catch {
    toast('Storage full or unavailable. Changes are only in memory.')
  }
}
const uid = () => crypto.randomUUID()
const prefs = read('prefs', {
  indent: 2,
  timeout: 30,
  light: false,
  wrap: matchMedia('(max-width:720px)').matches,
  font: 0,
})
const collections = read('collections', [])
const tabs = [],
  records = []
let active,
  showHistory = false,
  reqMode = 'body',
  resMode = 'pretty'
const request = editor(
  $('#reqEditor'),
  false,
  (body) => {
    active.body = body
    dirty()
  },
  prefs,
)
const response = editor($('#resEditor'), true, null, prefs)
const small = matchMedia('(max-width:960px)')
function togglePanel() {
  $('#shell').classList.toggle(small.matches ? 'drawer' : 'collapsed')
}
function hideDrawer() {
  $('#shell').classList.remove('drawer')
}
bind('panel', PanelLeft, togglePanel)
$('#toggle').onclick = togglePanel
$('#shade').onclick = hideDrawer

function apply() {
  const root = document.documentElement
  root.classList.toggle('light', prefs.light)
  if (prefs.font) root.style.setProperty('--code', prefs.font + 'px')
  else root.style.removeProperty('--code')
  $('#indent').textContent = 'Spaces: ' + prefs.indent
  $('#wrap').classList.toggle('on', prefs.wrap)
  request.configure()
  response.configure()
}
apply()
function dirty() {
  active.dirty = true
  $('.tab.active')?.classList.add('dirty')
}
function selectTab(t) {
  hideDrawer()
  if (active) active.state = request.snapshot()
  $('#cursor').textContent = ''
  active = t
  $('#endpoint').value = t.endpoint
  $('#action').value = t.action
  $('#version').value = t.version
  request.load(t.body, t.state)
  if ($('#panes').className === 'res') expand('res')
  reqMode = 'body'
  resMode = 'pretty'
  drawRequest()
  drawResponse()
  drawTabs()
  drawTree()
  document.title = t.name + ' · Courier'
}
function openTab(entry) {
  const existing = tabs.find((t) => t.id === entry.id)
  if (existing) {
    selectTab(existing)
    return
  }
  const t = { headers: [], ...structuredClone(entry), auth: { kind: 'None' }, dirty: false }
  tabs.push(t)
  selectTab(t)
}
const soap11 = 'http://schemas.xmlsoap.org/soap/envelope/'
const soap12 = 'http://www.w3.org/2003/05/soap-envelope'
function newRequest() {
  openTab({
    id: uid(),
    name: 'Untitled',
    endpoint: '',
    version: '1.1',
    action: '',
    body: `<s:Envelope xmlns:s="${soap11}">\n  <s:Header/>\n  <s:Body>\n    <Operation xmlns="http://tempuri.org/">\n      <value></value>\n    </Operation>\n  </s:Body>\n</s:Envelope>`,
  })
  $('#endpoint').focus()
}
function closeTab(t) {
  if (t.dirty && !confirm('Discard unsaved changes to ' + t.name + '?')) return
  const i = tabs.indexOf(t)
  tabs.splice(i, 1)
  if (!tabs.length) newRequest()
  else if (active === t) selectTab(tabs[Math.min(i, tabs.length - 1)])
  else drawTabs()
}
function drawTabs() {
  $('#requests').replaceChildren()
  tabs.forEach((t) => {
    const tab = node('div', 'tab' + (active === t ? ' active' : '') + (t.dirty ? ' dirty' : ''))
    tab.append(
      button(t.name, CodeXml, () => selectTab(t), ''),
      button('Close ' + t.name, X, () => closeTab(t)),
    )
    tab.ondblclick = () => save(t)
    $('#requests').append(tab)
  })
  $('.tab.active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
bind('plus', Plus, newRequest)
bind('new', Plus, newRequest)
bind('clear', Trash2, () => {
  if (confirm('Clear the request history for this session?')) {
    records.length = 0
    drawTree()
  }
})
function setHistory(mode) {
  showHistory = mode
  $('#filter').value = ''
  $('#collections').classList.toggle('selected', !mode)
  $('#history').classList.toggle('selected', mode)
  $('#clear').hidden = !mode
  $('#new').hidden = mode
  $('#asideFoot').hidden = mode
  drawTree()
}
$('#collections').onclick = () => setHistory(false)
$('#history').onclick = () => setHistory(true)
$('#filter').oninput = drawTree
function drawTree() {
  const tree = $('#tree')
  tree.replaceChildren()
  const query = $('#filter').value.toLowerCase().trim()
  const matches = (x) => x.toLowerCase().includes(query)
  if (showHistory) {
    for (const entry of records) {
      if (!matches(entry.name + ' ' + entry.endpoint)) continue
      const row = node('div', 'item recent')
      const b = button(entry.name, History, () => openTab(entry), '')
      b.append(node('time', '', entry.when))
      row.append(b)
      tree.append(row)
    }
  } else
    for (const c of collections) {
      const ops = c.operations.filter((op) => matches(c.name + ' ' + op.name + ' ' + op.endpoint))
      if (!ops.length && !matches(c.name)) continue
      const expanded = query || !c.closed
      const group = node('div', 'group')
      const b = button(
        c.name,
        expanded ? FolderOpen : Folder,
        () => {
          c.closed = !!expanded
          $('#filter').value = ''
          drawTree()
          persist('collections', collections)
        },
        '',
      )
      b.prepend(icon(expanded ? ChevronDown : ChevronRight))
      b.setAttribute('aria-expanded', String(!!expanded))
      group.append(
        b,
        button('Manage ' + c.name, Ellipsis, () => collectionDialog(c)),
      )
      tree.append(group)
      if (!expanded) continue
      const branch = node('div', 'branch')
      for (const op of ops) {
        const row = node('div', 'item' + (active?.id === op.id ? ' active' : ''))
        row.append(
          button(op.name, CodeXml, () => openTab(op), ''),
          button('Manage ' + op.name, Ellipsis, () => manage(op, c)),
        )
        branch.append(row)
      }
      tree.append(branch)
    }
  if (!tree.childElementCount)
    tree.append(
      node(
        'div',
        'empty',
        query
          ? 'No matching requests'
          : showHistory
            ? 'Requests sent in this session appear here.'
            : 'Create a collection or import a WSDL.',
      ),
    )
}

// Request fields and credentials
for (const key of ['action', 'endpoint'])
  $('#' + key).oninput = (e) => {
    active[key] = e.target.value
    dirty()
    if (key === 'action') drawRequest()
  }
$('#version').onchange = (e) => {
  active.version = e.target.value
  request.replace(
    active.body.replace(
      active.version === '1.2' ? soap11 : soap12,
      active.version === '1.2' ? soap12 : soap11,
    ),
  )
  dirty()
  drawRequest()
}
function autoHeaders(t) {
  return t.version === '1.1'
    ? [
        ['Content-Type', 'text/xml; charset=utf-8'],
        ['SOAPAction', '"' + t.action + '"'],
      ]
    : [
        [
          'Content-Type',
          'application/soap+xml; charset=utf-8' + (t.action ? '; action="' + t.action + '"' : ''),
        ],
      ]
}
function field(key, value, change, type = 'text') {
  const input = node('input', '')
  input.type = type
  input.placeholder = key
  input.setAttribute('aria-label', key)
  input.autocomplete = 'off'
  input.value = value || ''
  input.spellcheck = false
  if (change) input.oninput = () => change(input.value)
  return input
}
function label(title, input) {
  const l = node('label', '', title)
  l.append(input)
  return l
}
function select(choices, current, change) {
  const s = node('select', '')
  choices.forEach((x) => s.add(new Option(x, x)))
  s.value = current
  s.onchange = () => change?.(s.value)
  return s
}
function countHeaders() {
  $('#count').textContent =
    autoHeaders(active).length +
    active.headers.filter((h) => h.enabled && h.name).length +
    (active.auth.kind === 'None' ? 0 : 1)
}
function drawRequest() {
  $$('[data-req]').forEach((b) => b.classList.toggle('selected', b.dataset.req === reqMode))
  $('#reqTools').hidden = $('#reqEditor').hidden = reqMode !== 'body'
  $('#headers').hidden = reqMode !== 'headers'
  $('#auth').hidden = reqMode !== 'auth'
  countHeaders()
  $('#headers').replaceChildren()
  $('#auth').replaceChildren()
  if (reqMode === 'headers') {
    for (const [name, value] of autoHeaders(active)) {
      const row = node('div', 'hrow')
      row.append(icon(Lock))
      for (const text of [name, value]) {
        const f = field(name, text)
        f.readOnly = true
        row.append(f)
      }
      $('#headers').append(row)
    }
    active.headers.forEach((h, i) => {
      const row = node('div', 'hrow')
      const check = field('Enable header', '', () => {}, 'checkbox')
      check.checked = h.enabled
      check.onchange = () => {
        h.enabled = check.checked
        countHeaders()
        dirty()
      }
      row.append(
        check,
        field('Header name', h.name, (v) => {
          h.name = v
          countHeaders()
          dirty()
        }),
        field('Value', h.value, (v) => {
          h.value = v
          dirty()
        }),
        button('Remove header', X, () => {
          active.headers.splice(i, 1)
          dirty()
          drawRequest()
        }),
      )
      $('#headers').append(row)
    })
    $('#headers').append(
      button(
        'Add header',
        Plus,
        () => {
          active.headers.push({ name: '', value: '', enabled: true })
          drawRequest()
          $('#headers .hrow:last-of-type input:nth-child(2)').focus()
        },
        '',
      ),
    )
  }
  if (reqMode === 'auth') {
    const a = active.auth
    $('#auth').append(
      label(
        'Authorization',
        select(['None', 'Basic', 'Bearer token'], a.kind, (v) => {
          a.kind = v
          drawRequest()
        }),
      ),
    )
    if (a.kind === 'Basic')
      $('#auth').append(
        label(
          'Username',
          field('Username', a.user, (v) => (a.user = v)),
        ),
        label(
          'Password',
          field('Password', a.pass, (v) => (a.pass = v), 'password'),
        ),
      )
    if (a.kind === 'Bearer token')
      $('#auth').append(
        label(
          'Token',
          field('Token', a.token, (v) => (a.token = v), 'password'),
        ),
      )
    $('#auth').append(
      node(
        'p',
        '',
        'Auth values stay in this tab and are cleared when it closes. Use HTTPS for credentials.',
      ),
    )
  }
}
$$('[data-req]').forEach(
  (b) =>
    (b.onclick = () => {
      reqMode = b.dataset.req
      drawRequest()
    }),
)
bind('wrap', WrapText, () => {
  prefs.wrap = !prefs.wrap
  persist('prefs', prefs)
  apply()
})
function expand(mode) {
  const panes = $('#panes')
  panes.className = panes.className === mode ? '' : mode
  for (const [m, id] of [
    ['req', '#expandRequest'],
    ['res', '#expandResponse'],
  ]) {
    const on = panes.className === m
    $(id).replaceChildren(icon(on ? Minimize : Maximize))
    $(id).title = on ? 'Restore split view' : m === 'req' ? 'Expand request' : 'Expand response'
  }
}
bind('expandRequest', Maximize, () => expand('req'))
bind('expandResponse', Maximize, () => expand('res'))
$('#split').onpointerdown = (e) => {
  e.target.setPointerCapture(e.pointerId)
  const { top, height } = $('#panes').getBoundingClientRect()
  e.target.onpointermove = (me) =>
    $('#panes').style.setProperty(
      '--ratio',
      Math.min(78, Math.max(22, (100 * (me.clientY - top)) / height)) + '%',
    )
  e.target.onlostpointercapture = () => (e.target.onpointermove = null)
}
$('#split').ondblclick = () => $('#panes').style.removeProperty('--ratio')
const format = (body) => api('format', { body, indent: prefs.indent })
$('#format').onclick = async () => {
  const t = active,
    original = t.body
  try {
    const formatted = await format(original)
    if (t === active && t.body === original) {
      if (formatted !== original) request.replace(formatted)
      toast('XML formatted')
    }
  } catch (e) {
    toast(e.message)
  }
}
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text)
    toast('Copied to clipboard')
  } catch {
    toast('Clipboard unavailable. Select the text and copy manually.')
  }
}
bind('copyRequest', Copy, () => copy(active.body))

// Responses and session history
const reasons = {
  200: 'OK',
  201: 'Created',
  202: 'Accepted',
  204: 'No Content',
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  500: 'Internal Server Error',
  503: 'Service Unavailable',
}
function shownBody() {
  const r = active.reply
  if (!r) return ''
  if (resMode === 'headers') return r.headers.map((h) => h.name + ': ' + h.value).join('\n')
  return resMode === 'pretty' ? r.pretty : r.body
}
function drawResponse() {
  const r = active.reply
  $('#metrics').replaceChildren()
  $('#resHeaders').replaceChildren()
  $('#send').disabled = !!active.pending
  $('#send span').textContent = active.pending ? 'Sending' : 'Send'
  $('#copyResponse').disabled = $('#download').disabled = !r
  $('#resEditor').hidden = !r || resMode === 'headers'
  $('#resHeaders').hidden = !r || resMode !== 'headers'
  $('#message').hidden = !!r
  $$('[data-res]').forEach((b) => b.classList.toggle('selected', b.dataset.res === resMode))
  if (!r) {
    const text = active.pending
      ? 'Waiting for response…'
      : active.error || 'Send a request to see the response'
    $('#message').className = active.error ? 'error' : ''
    $('#message').replaceChildren(
      icon(active.error ? CircleAlert : active.pending ? LoaderCircle : Send),
      node('span', '', text),
    )
    response.load('')
    return
  }
  const status = node(
    'span',
    'status' + (r.status >= 300 ? ' fail' : ''),
    r.status + ' ' + (r.reason || reasons[r.status] || ''),
  )
  const duration = node('span', '', r.ms + ' ms')
  duration.prepend(icon(Clock))
  const size = node('span', '', r.size >= 1024 ? (r.size / 1024).toFixed(1) + ' KB' : r.size + ' B')
  size.prepend(icon(HardDrive))
  $('#metrics').append(status, duration, size)
  if (resMode === 'headers') {
    for (const h of r.headers) {
      const row = node('div', '')
      row.append(node('span', '', h.name), node('span', '', h.value))
      $('#resHeaders').append(row)
    }
  } else response.load(shownBody())
}
$$('[data-res]').forEach(
  (b) =>
    (b.onclick = () => {
      resMode = b.dataset.res
      drawResponse()
    }),
)
bind('copyResponse', Copy, () => copy(shownBody()))
bind('download', Download, () => {
  const a = node('a', '')
  a.href = URL.createObjectURL(new Blob([shownBody()], { type: 'text/plain;charset=utf-8' }))
  a.download = active.name + (resMode === 'headers' ? '-headers.txt' : '.xml')
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
})
function snapshot(t) {
  const { name, action, version, body, endpoint } = t
  return {
    name,
    action,
    version,
    body,
    endpoint,
    headers: structuredClone(
      t.headers.filter((h) => h.name && !/authorization|cookie|secret|token|key|password/i.test(h.name)),
    ),
  }
}
async function send(initial = false) {
  const t = active
  if (!t || t.pending) return
  if (!t.endpoint.trim()) {
    toast('Enter a service endpoint')
    $('#endpoint').focus()
    return
  }
  if (!t.body.trim()) {
    toast('Enter a SOAP envelope')
    return
  }
  const a = t.auth
  const headers = t.headers
    .filter((h) => h.enabled && h.name.trim())
    .map((h) => ({ name: h.name.trim(), value: h.value }))
  if (headers.some((h) => /^(content-type|soapaction)$/i.test(h.name)))
    return toast('Use the SOAP version and SOAPAction fields above.')
  if (a.kind === 'Bearer token') headers.push({ name: 'Authorization', value: 'Bearer ' + (a.token || '') })
  if (a.kind === 'Basic') {
    const bytes = new TextEncoder().encode((a.user || '') + ':' + (a.pass || ''))
    headers.push({
      name: 'Authorization',
      value: 'Basic ' + btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join('')),
    })
  }
  const entry = snapshot(t)
  t.pending = true
  t.reply = null
  t.error = ''
  resMode = 'pretty'
  if ($('#panes').className === 'req') expand('req')
  drawResponse()
  try {
    const start = performance.now()
    const result = await api('send', {
      endpoint: t.endpoint.trim(),
      version: t.version,
      action: t.action.trim(),
      body: t.body,
      headers,
      timeout: prefs.timeout,
    })
    result.ms = Math.round(performance.now() - start)
    result.size = new TextEncoder().encode(result.body).length
    result.pretty = result.body
    if (result.body.trimStart().startsWith('<')) {
      try {
        result.pretty = await format(result.body)
      } catch {
        /* Preserve non-XML and malformed replies. */
      }
    }
    t.reply = result
  } catch (e) {
    t.error = e.message
  } finally {
    t.pending = false
    if (!initial) {
      records.unshift({
        ...entry,
        id: uid(),
        when: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        reply: t.reply,
        error: t.error,
      })
      let size = 0
      const limit = records.findIndex(
        (x) => (size += x.body.length + (x.reply?.body.length || 0) + (x.reply?.pretty.length || 0)) > 12e6,
      )
      records.splice(limit < 0 ? 50 : Math.min(50, Math.max(1, limit)))
      if (showHistory) drawTree()
    }
    if (t === active) drawResponse()
  }
}
$('#send').onclick = () => send()

// Dialogs share keyboard submission, validation and error display.
const dialog = $('dialog'),
  modal = $('#modalBody')
function close() {
  dialog.close()
}
bind('close', X, close)
$('#cancel').onclick = close
function show(title, contents, action = 'Done', submit = () => {}) {
  $('dialog h2').textContent = title
  modal.replaceChildren(...contents)
  $('#modalError').textContent = ''
  $('#confirm').textContent = action
  $('#confirm').disabled = false
  $('#cancel').hidden = action === 'Done'
  $('form').onsubmit = async (e) => {
    e.preventDefault()
    const handler = e.target.onsubmit
    $('#confirm').disabled = true
    $('#modalError').textContent = ''
    try {
      await submit()
      if (handler === $('form').onsubmit) close()
    } catch (err) {
      $('#modalError').textContent = err.message
    } finally {
      $('#confirm').disabled = false
    }
  }
  dialog.showModal()
  modal.querySelector('input,textarea,select')?.focus()
}
function save(t) {
  const existing = collections.find((c) => c.operations.some((op) => op.id === t.id))
  const name = field('Request name', t.name)
  const group = select(
    collections.map((c) => c.name),
    existing?.name || collections[0]?.name,
  )
  const inputs = [label('Request name', name)]
  if (collections.length) inputs.push(label('Collection', group))
  inputs.push(
    node(
      'p',
      '',
      'Saved in this browser, including the body and custom headers. Auth fields and common credential headers are excluded.',
    ),
  )
  show('Save request', inputs, 'Save', () => {
    if (!name.value.trim()) throw Error('Enter a request name.')
    if (!collections.length) collections.push({ name: 'My requests', operations: [] })
    const dest = collections[group.selectedIndex] || collections[0]
    t.name = name.value.trim()
    if (active === t) document.title = t.name + ' · Courier'
    const op = { ...snapshot(t), id: t.id }
    if (dest === existing) dest.operations[dest.operations.findIndex((o) => o.id === t.id)] = op
    else {
      if (existing) existing.operations = existing.operations.filter((o) => o.id !== t.id)
      dest.operations.push(op)
    }
    dest.closed = false
    t.dirty = false
    drawTabs()
    setHistory(false)
    toast('Request saved')
    persist('collections', collections)
  })
}
$('#save').onclick = () => save(active)
function manage(op, c) {
  show(op.name, [
    button(
      'Edit details',
      Save,
      () => {
        openTab(op)
        save(active)
      },
      '',
    ),
    button(
      'Duplicate request',
      Copy,
      () => {
        close()
        openTab({ ...op, id: uid(), name: op.name + ' copy' })
        dirty()
      },
      '',
    ),
    button(
      'Delete request',
      Trash2,
      () => {
        if (!confirm('Delete ' + op.name + ' from ' + c.name + '?')) return
        c.operations.splice(c.operations.indexOf(op), 1)
        close()
        drawTree()
        persist('collections', collections)
      },
      '',
    ),
  ])
}
function collectionDialog(c) {
  const name = field('Collection name', c?.name)
  const inputs = [label('Collection name', name)]
  if (c)
    inputs.push(
      button(
        'Delete collection',
        Trash2,
        () => {
          if (!confirm('Delete ' + c.name + ' and all its saved requests?')) return
          collections.splice(collections.indexOf(c), 1)
          close()
          drawTree()
          persist('collections', collections)
        },
        '',
      ),
    )
  show(c ? 'Edit collection' : 'New collection', inputs, c ? 'Save' : 'Create', () => {
    const title = name.value.trim()
    if (!title) throw Error('Enter a collection name.')
    if (collections.some((o) => o !== c && o.name === title)) throw Error('This name is already in use.')
    if (c) c.name = title
    else collections.push({ name: title, operations: [] })
    setHistory(false)
    persist('collections', collections)
  })
}
$('#addCollection').onclick = () => collectionDialog()
function collection(service) {
  const base = service.name || 'Imported service'
  let name = base,
    n = 1
  while (collections.some((c) => c.name === name)) name = base + ' (' + ++n + ')'
  return {
    name,
    operations: service.operations.map((op) => ({ ...op, id: uid(), endpoint: service.endpoint || '' })),
  }
}
function importDialog() {
  const url = field('https://example.com/Service.svc?wsdl', '')
  const files = field('WSDL and XSD files', '', null, 'file')
  files.multiple = true
  files.accept = '.xml,.wsdl,.xsd'
  const text = node('textarea', '')
  text.placeholder = 'Paste WSDL XML'
  const tabs = node('nav', 'tabs')
  let mode = 0
  const inputs = [
    label('WSDL URL', url),
    label('WSDL and optional schema files', files),
    label('WSDL document', text),
  ]
  function switchTo(i) {
    mode = i
    inputs.forEach((input, j) => {
      input.hidden = i !== j
      tabs.children[j].classList.toggle('selected', i === j)
    })
    inputs[i].lastChild.focus()
  }
  ;['URL', 'Files', 'Paste XML'].forEach((x, i) => tabs.append(button(x, null, () => switchTo(i), '')))
  switchTo(0)
  const tip = node(
    'p',
    '',
    'Import a WSDL 1.1 document to create a collection of editable requests. For WCF, try ?singleWsdl to include linked schemas.',
  )
  show('Import WSDL', [tabs, ...inputs, tip], 'Import', async () => {
    let address = url.value.trim()
    if (mode === 0 && !address) throw Error('Enter a WSDL URL.')
    if (/\.svc$/i.test(address)) address += '?wsdl'
    const documents =
      mode === 0
        ? []
        : mode === 1
          ? await Promise.all([...files.files].map((f) => f.text()))
          : [text.value.trim()]
    if (mode !== 0 && !documents[0]) throw Error('Choose a file or paste a WSDL document.')
    $('#confirm').textContent = 'Importing…'
    try {
      const data = await api('import', { url: mode === 0 ? address : '', documents })
      if (!dialog.open || !modal.contains(tabs)) return
      if (!data.operations.length) throw Error('No SOAP operations found.')
      const c = collection(data)
      collections.unshift(c)
      setHistory(false)
      openTab(c.operations[0])
      toast(`Imported ${c.operations.length} operations`)
      persist('collections', collections)
    } finally {
      if (modal.contains(tabs)) $('#confirm').textContent = 'Import'
    }
  })
}
$('#import').onclick = importDialog
function settings() {
  const theme = select(['Dark', 'Light'], prefs.light ? 'Light' : 'Dark')
  const indent = select(['2', '4'], String(prefs.indent))
  const size = select(['Auto', '12', '13', '14', '15', '16', '18'], String(prefs.font || 'Auto'))
  const timeout = field('Seconds', prefs.timeout, null, 'number')
  timeout.min = 1
  timeout.max = 120
  timeout.required = true
  show(
    'Settings',
    [
      label('Theme', theme),
      label('Editor font size', size),
      label('Spaces per indent', indent),
      label('Request timeout in seconds', timeout),
    ],
    'Apply',
    () => {
      Object.assign(prefs, {
        light: theme.value === 'Light',
        indent: +indent.value,
        timeout: +timeout.value,
        font: parseInt(size.value) || 0,
      })
      persist('prefs', prefs)
      apply()
    },
  )
}
function help() {
  show('Using Courier', [
    node(
      'p',
      '',
      'Choose a sample request and click Send. Try customerId 1043 for a different customer or 0 for a SOAP fault. The included services are stateless.',
    ),
    node(
      'p',
      '',
      'Use Import WSDL for your own service, or create a request with +. Check the endpoint, action and envelope before sending. SOAP 1.2 puts the action in Content-Type.',
    ),
    node(
      'p',
      '',
      'The service must be reachable from the machine running Courier. Only SOAP over HTTP and HTTPS is supported.',
    ),
    node('strong', '', 'Keyboard shortcuts'),
    ...[
      ['Ctrl / ⌘ + Enter', 'Send'],
      ['Ctrl / ⌘ + S', 'Save'],
      ['Alt + N', 'New request'],
      ['Alt + Shift + F', 'Format XML'],
      ['/', 'Search requests'],
    ].map(([key, title]) => {
      const row = node('div', 'row')
      row.append(node('kbd', '', key), node('span', '', title))
      return row
    }),
  ])
}
bind('help', CircleHelp, help)
bind('settings', Settings, settings)
$('#indent').onclick = settings
$('#keys').onclick = help
document.addEventListener('keydown', (e) => {
  if (dialog.open || !active) return
  const mod = e.ctrlKey || e.metaKey
  if (mod && e.key === 'Enter') send()
  else if (mod && e.key.toLowerCase() === 's') save(active)
  else if (e.altKey && e.key.toLowerCase() === 'n') newRequest()
  else if (e.altKey && e.shiftKey && e.key.toLowerCase() === 'f') $('#format').click()
  else if (e.key === '/' && !e.target.closest('input,textarea,select,[contenteditable=true]')) {
    if (!$('#filter').offsetWidth) togglePanel()
    $('#filter').focus()
  } else if (e.key === 'Escape') {
    hideDrawer()
    if ($('#panes').className) expand($('#panes').className)
  } else return
  e.preventDefault()
})
async function start() {
  if (!read('collections', null)) {
    const samples = await (await fetch('/samples')).json()
    samples.forEach((s, i) => {
      const c = collection({ ...s, endpoint: `http://localhost:${location.port || 3000}/${s.name}.svc` })
      c.closed = i > 1
      collections.push(c)
    })
    openTab(collections[0].operations[0])
    openTab(collections[1].operations[0])
    selectTab(tabs[0])
    // Only the built-in, stateless example is ever invoked automatically.
    await send(true)
  } else {
    const first = collections.find((c) => c.operations.length)?.operations[0]
    if (first) openTab(first)
    else newRequest()
  }
}
start().catch((e) => {
  newRequest()
  toast(e.message)
})
