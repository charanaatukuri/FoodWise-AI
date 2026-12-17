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
  assert.equal((await get('http://127.0.0.1:8000/health/ready')).data.capabilities.realOcr, 'ready')
  assert.ok((await get('http://127.0.0.1:8080/v3/api-docs')).paths['/api/food/scan'].post)
  assert.ok((await get('http://127.0.0.1:8000/openapi.json')).paths['/internal/ocr/raster'].post)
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

  async function selectFixture(imagePath = validImagePath) {
    const { root: documentNode } = await send('DOM.getDocument')
    const { nodeId } = await send('DOM.querySelector', { nodeId: documentNode.nodeId, selector: '#photos' })
    await send('DOM.setFileInputFiles', { nodeId, files: [imagePath] })
  }

  try {
    await send('Page.navigate', { url: root + '/scan/ingredients' })
    await until(() => browser('document.body.innerText.includes("Choose your language")'), 'language screen')
    for (const [key, windowsVirtualKeyCode] of [['Tab', 9], ['Enter', 13]]) {
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode })
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode })
    }
    assert.equal(await browser('document.activeElement.id'), 'main')
    await browser('Array.from(document.querySelectorAll("button")).find(button => button.textContent === "తెలుగు").click()')
    await until(() => browser('document.documentElement.lang === "te" && !!document.querySelector("#photos")'),
      'Telugu upload screen')
    assert.equal(await browser('location.pathname'), '/scan/ingredients')
    await until(() => browser('document.activeElement === document.querySelector("main h1")'), 'destination heading focus')
    await browser('document.querySelector("form").requestSubmit()')
    await until(() => browser('document.activeElement.id === "photos" && document.activeElement.getAttribute("aria-invalid") === "true"'),
      'invalid selection focus')
    const png = await browser('document.createElement("canvas").toDataURL("image/png").split(",")[1]')
    await writeFile(validImagePath, Buffer.from(png, 'base64'), { flag: 'wx' })
    const webp = await browser('document.createElement("canvas").toDataURL("image/webp").split(",")[1]')
    const webpResponse = await upload(new Blob([Buffer.from(webp, 'base64')], { type: 'image/webp' }), 'label.webp')
    assert.equal(webpResponse.status, 200)
    await selectFixture()
    await browser(`(() => {
      const originalFetch = window.fetch
      window.scanRequests = 0
      window.fetch = (url, options) => {
        if (url !== "/api/food/scan") return originalFetch(url, options)
        window.scanRequests++
        return window.scanRequests === 1 ? Promise.resolve(new Response(null, { status: 503 })) : originalFetch(url, options)
      }
      document.querySelector("form button").focus()
      document.querySelector("form").requestSubmit()
    })()`)
    await until(() => browser('!!document.querySelector("[role=alert]") && document.activeElement === document.querySelector("form button")'),
      'service error and retry focus')
    await browser('document.querySelector("form").requestSubmit(); document.querySelector("form").requestSubmit()')
    await until(() => browser('document.querySelector(".ocr-result")?.innerText.includes("గుర్తించిన వచనం")'),
      'Telugu recognition result')
    await until(() => browser('document.activeElement === document.querySelector(".ocr-result h2")'), 'result heading focus')
    assert.equal(await browser('window.scanRequests'), 2)
    assert.equal(await browser('document.querySelector(".ocr-result").closest("[role=status]") === null'), true)

    await browser(`(() => {
      const originalFetch = window.fetch
      window.fetch = (url, options) => {
        if (url !== "/api/food/scan") return originalFetch(url, options)
        window.fetch = originalFetch
        return new Promise((resolve, reject) => {
          options.signal.addEventListener("abort", () => {
            window.uploadAborted = true
            reject(options.signal.reason)
          }, { once: true })
        })
      }
      document.querySelector("form").requestSubmit()
    })()`)
    await until(() => browser('document.querySelector("form").getAttribute("aria-busy") === "true"'), 'active upload')
    await browser('document.querySelector(\'nav a[href="/assisted"]\').click()')
    await until(() => browser('window.uploadAborted && location.pathname === "/assisted" && document.activeElement === document.querySelector("main h1")'),
      'aborted upload and assisted heading focus')
    await browser('document.querySelector("#assisted-language").click()')
    await until(() => browser('document.activeElement === document.querySelector("main h1") && !!document.querySelector("button[lang=hi]")'),
      'language chooser focus')
    await browser('document.querySelector("button[lang=hi]").click()')
    await until(() => browser('document.documentElement.lang === "hi" && location.pathname === "/assisted" && document.activeElement.id === "assisted-language"'),
      'language switch returns focus to its opener')
    await browser('document.querySelector(\'main a[href="/scan/ingredients"]\').click()')
    await until(() => browser('!!document.querySelector("#photos") && document.activeElement === document.querySelector("main h1")'),
      'scanner heading focus after assisted navigation')
    assert.equal(await browser('!!document.querySelector(".ocr-result, [role=alert]")'), false)
    for (const [locale, expected] of [
      ['hi', 'सेवा अभी व्यस्त है। थोड़ी देर में फिर कोशिश करें।'],
      ['en', 'The service is temporarily busy. Try again shortly.'],
      ['te', 'సేవ ప్రస్తుతం బిజీగా ఉంది. కొద్దిసేపటికి మళ్లీ ప్రయత్నించండి.'],
    ]) {
      if (await browser('document.documentElement.lang') !== locale) {
        await browser('document.querySelector("#header-language").click()')
        const selector = JSON.stringify('button[lang="' + locale + '"]')
        await until(() => browser('!!document.querySelector(' + selector + ')'), 'language options')
        await browser('document.querySelector(' + selector + ').click()')
        await until(() => browser('!!document.querySelector("#photos")'), 'scanner after language switch')
      }
      await selectFixture()
      await browser(`(() => {
        const originalFetch = window.fetch
        window.fetch = (url, options) => {
          if (url !== "/api/food/scan") return originalFetch(url, options)
          window.fetch = originalFetch
          return Promise.resolve(new Response(null, { status: 429 }))
        }
        document.querySelector("form button").click()
      })()`)
      await until(() => browser('document.querySelector("[role=alert]")?.textContent === ' + JSON.stringify(expected)),
        'localized busy alert: ' + locale)
    }
    await browser('document.querySelector("form button").click()')
    await until(() => browser('document.activeElement === document.querySelector(".ocr-result h2")'), 'manual retry after 429')
    if (process.env.FOODWISE_SMOKE_LABEL) {
      await selectFixture(resolve(process.env.FOODWISE_SMOKE_LABEL))
      await browser('document.querySelector("form").requestSubmit()')
      await until(() => browser('document.querySelector(".ocr-result .analysis-result") && ["E331", "E332", "choking hazard"].every(term => document.querySelector(".ocr-result").innerText.includes(term))'), 'genuine label text and analysis')
      console.log('PASS: genuine English label and OCR analysis rendered in Chrome')
    }
    console.log('PASS: Chrome guest entry, Telugu UI, upload through React/Spring/FastAPI and WebP support')
    console.log('PASS: skip link, destination and result focus, validation, retry, duplicate prevention, upload cancellation and language switch')
    console.log('PASS: localized English, Telugu and Hindi 429 alerts and successful manual retry')
  } finally {
    socket.close()
  }

  await checkError(await upload(new Blob(['not an image'], { type: 'text/plain' }), 'label.txt'),
    415, 'UNSUPPORTED_IMAGE_TYPE')
  await checkError(await upload(new Blob([new Uint8Array(5 * 1024 * 1024 + 1)], { type: 'image/png' }), 'large.png'),
    413, 'IMAGE_TOO_LARGE')
  const aggregate = new FormData()
  const part = new Blob([new Uint8Array(4 * 1024 * 1024 + 1)], { type: 'image/png' })
  for (let index = 0; index < 4; index++) aggregate.append('images', part, 'label.png')
  aggregate.append('metadata', new Blob(['{"ocrLanguage":"auto"}'], { type: 'application/json' }))
  const encoded = new Request(root + '/api/food/scan', { method: 'POST', body: aggregate })
  await checkError(await fetch(encoded.url, {
    method: 'POST', headers: encoded.headers, body: encoded.body, duplex: 'half',
  }), 413, 'IMAGE_TOO_LARGE')
  console.log('PASS: invalid media and individual and aggregate upload limits')
}
