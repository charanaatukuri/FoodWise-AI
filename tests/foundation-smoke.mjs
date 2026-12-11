import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const root = 'http://127.0.0.1:5173'
const validImagePath = resolve(process.argv[2])
const debugPort = process.argv[3] || '9222'
const until = async (operation, description) => {
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      const value = await operation()
      if (value) return value
    } catch {
      // Vite, the Java gateway and Chrome can take a moment to become available.
    }
    await new Promise(resolve => setTimeout(resolve, 300))
  }
  throw new Error('Timed out: ' + description)
}

async function get(url, status = 200) {
  const response = await fetch(url)
  assert.equal(response.status, status)
  return response.json()
}

async function upload(blob, name) {
  const body = new FormData()
  body.append('images', blob, name)
  body.append('metadata', new Blob(['{"ocrLanguage":"auto"}'], { type: 'application/json' }))
  return fetch(root + '/api/food/scan', { method: 'POST', body })
}

async function checkError(response, status, code) {
  assert.equal(response.status, status)
  const payload = await response.json()
  assert.equal(payload.error.code, code)
  assert.equal(payload.requestId, response.headers.get('x-request-id'))
}

if (process.argv.includes('--without-ai')) {
  assert.equal((await get('http://127.0.0.1:8080/api/health/live')).data.status, 'up')
  assert.equal((await get(root + '/api/health/ready', 503)).data.capabilities.ocr, 'unavailable')
  const { readFile } = await import('node:fs/promises')
  await checkError(await upload(new Blob([await readFile(validImagePath)], { type: 'image/png' }), 'label.png'),
    503, 'OCR_UNAVAILABLE')
  console.log('PASS: controlled readiness and upload errors while FastAPI is offline')
} else {
  await until(async () => (await get(root + '/api/health/ready')).data.capabilities.ocr === 'ready',
    'Spring readiness through Vite')
  assert.equal((await get('http://127.0.0.1:8080/api/health/live')).data.status, 'up')
  assert.equal((await get('http://127.0.0.1:8000/health/live')).data.status, 'up')
  assert.equal((await get('http://127.0.0.1:8000/health/ready')).data.capabilities.realOcr, 'disabled')
  assert.ok((await get('http://127.0.0.1:8080/v3/api-docs')).paths['/api/food/scan'].post)
  assert.ok((await get('http://127.0.0.1:8000/openapi.json')).paths['/internal/v1/ocr'].post)
  console.log('PASS: all health checks and both OpenAPI documents')

  const page = await until(async () => (await get('http://127.0.0.1:' + debugPort + '/json/list'))
    .find(item => item.type === 'page'), 'Chrome DevTools page')
  const socket = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true })
    socket.addEventListener('error', reject, { once: true })
  })
  let nextId = 0
  const pending = new Map()
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data)
    const call = pending.get(message.id)
    if (call) {
      pending.delete(message.id)
      if (message.error) call.reject(new Error(message.error.message))
      else call.resolve(message.result)
    }
  })

  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++nextId
      pending.set(id, { resolve, reject })
      socket.send(JSON.stringify({ id, method, params }))
    })
  }

  async function browser(expression) {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true })
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text)
    return result.result.value
  }

  try {
    await send('Page.navigate', { url: root + '/scan/ingredients' })
    await until(() => browser('document.body.innerText.includes("Choose your language")'), 'language screen')
    await browser('Array.from(document.querySelectorAll("button")).find(button => button.textContent === "తెలుగు").click()')
    await until(() => browser('document.documentElement.lang === "te" && !!document.querySelector("#photos")'),
      'Telugu upload screen')
    const png = await browser('document.createElement("canvas").toDataURL("image/png").split(",")[1]')
    await writeFile(validImagePath, Buffer.from(png, 'base64'))
    const webp = await browser('document.createElement("canvas").toDataURL("image/webp").split(",")[1]')
    const webpResponse = await upload(new Blob([Buffer.from(webp, 'base64')], { type: 'image/webp' }), 'label.webp')
    assert.equal(webpResponse.status, 200)
    const { root: documentNode } = await send('DOM.getDocument')
    const { nodeId } = await send('DOM.querySelector', { nodeId: documentNode.nodeId, selector: '#photos' })
    await send('DOM.setFileInputFiles', { nodeId, files: [validImagePath] })
    await browser('document.querySelector("form").requestSubmit()')
    await until(() => browser('document.querySelector(".mock")?.innerText.includes("నమూనా ఫలితం")'),
      'clearly labeled Telugu mock result')
    console.log('PASS: Chrome guest entry, Telugu UI, upload through React/Spring/FastAPI and WebP support')
  } finally {
    socket.close()
  }

  await checkError(await upload(new Blob(['not an image'], { type: 'text/plain' }), 'label.txt'),
    415, 'UNSUPPORTED_IMAGE_TYPE')
  await checkError(await upload(new Blob([new Uint8Array(5 * 1024 * 1024 + 1)], { type: 'image/png' }), 'large.png'),
    413, 'IMAGE_TOO_LARGE')
  console.log('PASS: invalid media and oversized upload rejected')
}
