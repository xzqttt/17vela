const $ = selector => document.querySelector(selector)
const menu = $('#menu')
const links = $('#links')

function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open))
  links.classList.toggle('open', open)
}

menu.onclick = () => setMenu(menu.getAttribute('aria-expanded') !== 'true')

links.addEventListener('click', event => {
  if (event.target.closest('a')) setMenu(false)
})

document.addEventListener('click', event => {
  if (!menu.contains(event.target) && !links.contains(event.target)) setMenu(false)
})

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    setMenu(false)
    menu.focus()
  }
})

const video = $('video')
const chapters = [...document.querySelectorAll('[data-time]')]

const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
const scrollBehavior = () => (reducedMotionQuery.matches ? 'auto' : 'smooth')

function playAt(time) {
  video.currentTime = time
  video.play().catch(() => { /* Native controls and the MP4 link remain available. */ })
  video.scrollIntoView({ behavior: scrollBehavior(), block: 'center' })
}

$('#watch').onclick = event => {
  event.preventDefault()
  playAt(0)
}

chapters.forEach(button => {
  button.onclick = () => playAt(Number(button.dataset.time))
})

video.ontimeupdate = () => {
  const current = chapters.filter(button => Number(button.dataset.time) <= video.currentTime).pop()
  for (const button of chapters) {
    if (button === current) button.setAttribute('aria-current', 'step')
    else button.removeAttribute('aria-current')
  }
}

const wechatTip = $('#wechat-tip')
if (wechatTip && /MicroMessenger/i.test(navigator.userAgent)) {
  wechatTip.hidden = false
}

const download = $('#download')
const progress = $('progress')
const statusLine = $('#status')
const copyBtn = $('#copy')
const copyWinBtn = $('#copy-win')
const copyIosBtn = $('#copy-ios')
const osTabs = [...document.querySelectorAll('.os-tab')]

const IOS_TESTFLIGHT_URL = 'https://testflight.apple.com/join/5by2KfBJ'
const VALID_OS = new Set(['macos', 'windows', 'ios', 'android'])
const testflightRe = /^https:\/\/testflight\.apple\.com\/join\/[A-Za-z0-9]+$/

let apk
let releaseData
let copyState = 'idle'
let copyWinState = 'idle'
let copyIosState = 'idle'
let copyTimer = 0
let copyWinTimer = 0
let copyIosTimer = 0
let statusState = { kind: 'empty', pct: 0, speed: '0.0' }
const safeUrlRe = /^https:\/\/[a-z0-9.-]+\/[a-zA-Z0-9_./-]+$/

function detectVisitorOS() {
  const plat = (navigator.userAgentData?.platform || navigator.platform || '').toLowerCase()
  const ua = (navigator.userAgent || '').toLowerCase()
  if (ua.includes('android')) return 'android'
  if (/iphone|ipad|ipod/.test(ua) || (plat.includes('mac') && navigator.maxTouchPoints > 1)) return 'ios'
  if (plat.includes('win') || ua.includes('windows')) return 'windows'
  if (plat.includes('mac') || ua.includes('macintosh') || ua.includes('mac os')) return 'macos'
  return 'other'
}

function getInitialOs() {
  try {
    const param = new URLSearchParams(location.search).get('os')?.toLowerCase()
    if (param && VALID_OS.has(param)) return param
  } catch {}
  const detected = detectVisitorOS()
  return VALID_OS.has(detected) ? detected : 'macos'
}

let selectedOs = getInitialOs()

function getIosLink() {
  const href = $('#download-ios')?.getAttribute('href') || ''
  return testflightRe.test(href) ? href : IOS_TESTFLIGHT_URL
}

function applyHeroOs(data) {
  for (const tab of osTabs) {
    tab.setAttribute('aria-pressed', String(tab.dataset.os === selectedOs))
  }

  const primary = $('#hero-primary')
  const label = $('#hero-primary-label')
  const verEl = $('#hero-version')
  const metaEl = $('#hero-meta')
  const allLink = $('#hero-all-platforms')
  if (!primary || !label) return

  primary.onclick = null
  primary.removeAttribute('download')
  primary.removeAttribute('target')
  primary.removeAttribute('rel')
  if (verEl) verEl.textContent = ''
  if (metaEl) metaEl.textContent = ''

  const mac = data?.platforms?.macos
  const win = data?.platforms?.windows
  const iosLink = getIosLink()

  if (selectedOs === 'macos') {
    if (mac?.url && safeUrlRe.test(mac.url) && mac.bytes) {
      primary.href = mac.url
      primary.setAttribute('download', '')
      label.textContent = localize('Download for macOS', '下载 macOS 桌面端')
      const macVer = mac.version || data.version
      if (verEl && macVer) verEl.textContent = 'v' + macVer
      if (metaEl) {
        metaEl.textContent = 'v' + macVer + ' · ' + (mac.bytes / 1048576).toFixed(1) + ' MiB · macOS 14+ · Apple Silicon'
      }
    } else {
      primary.href = '#macos-card'
      label.textContent = localize('Get macOS desktop', '获取 macOS 桌面端')
      if (metaEl) metaEl.textContent = 'macOS 14+ · Apple Silicon'
    }
    if (allLink) allLink.hidden = false
  } else if (selectedOs === 'windows') {
    if (win?.url && safeUrlRe.test(win.url) && win.bytes) {
      primary.href = win.url
      primary.setAttribute('download', '')
      label.textContent = localize('Download for Windows', '下载 Windows 安装包')
      const winVer = win.version || data.version
      if (verEl && winVer) verEl.textContent = 'v' + winVer
      if (metaEl) {
        metaEl.textContent = 'v' + winVer + ' · ' + (win.bytes / 1048576).toFixed(1) + ' MiB · Windows 10/11 · x64'
      }
    } else {
      primary.href = '#windows-card'
      label.textContent = localize('Get Windows installer', '获取 Windows 安装包')
      if (metaEl) metaEl.textContent = 'Windows 10/11 · x64'
    }
    if (allLink) allLink.hidden = false
  } else if (selectedOs === 'ios') {
    primary.href = iosLink
    primary.setAttribute('target', '_blank')
    primary.setAttribute('rel', 'noopener noreferrer')
    label.textContent = localize('Install via TestFlight', '通过 TestFlight 安装')
    if (verEl && data?.version) verEl.textContent = 'v' + data.version
    if (metaEl) {
      const prefix = data?.version
        ? 'v' + data.version + (data.version_code ? ' (Build ' + data.version_code + ')' : '') + ' · '
        : ''
      metaEl.textContent = prefix + localize(
        'iPhone & iPad · iOS 16+ · Apple TestFlight',
        'iPhone 与 iPad · iOS 16+ · Apple TestFlight 公测'
      )
    }
    if (allLink) allLink.hidden = false
  } else if (selectedOs === 'android') {
    primary.href = '#android-card'
    label.textContent = localize('Download Android APK', '下载 Android APK')
    if (verEl && data?.version) verEl.textContent = 'v' + data.version
    if (metaEl) {
      const prefix = data?.version && apk?.bytes
        ? 'v' + data.version + (data.version_code ? ' (' + data.version_code + ')' : '') + ' · ' + (apk.bytes / 1048576).toFixed(1) + ' MiB · '
        : ''
      metaEl.textContent = prefix + localize(
        'Android 9+ · SHA-256 verified',
        'Android 9+ · 分片校验下载'
      )
    }
    if (allLink) allLink.hidden = false
    primary.onclick = event => {
      event.preventDefault()
      $('#android-card')?.scrollIntoView({ behavior: scrollBehavior(), block: 'center' })
      if (!download.disabled && apk) download.click()
    }
  }
}

function selectHeroOs(os) {
  if (!VALID_OS.has(os)) return
  selectedOs = os
  applyHeroOs(releaseData)
}

for (const tab of osTabs) {
  tab.onclick = () => selectHeroOs(tab.dataset.os)
}

function applyOsRecommendations(data) {
  const visitorOs = detectVisitorOS()
  const hideQr = visitorOs === 'android' || visitorOs === 'ios'
  for (const el of [$('#hero-scan-open'), $('#mobile-qr-box'), $('#ios-qr-box')]) {
    if (el) el.hidden = hideQr
  }

  const cards = {
    android: $('#android-card'),
    ios: $('#ios-card'),
    macos: $('#macos-card'),
    windows: $('#windows-card'),
  }
  for (const [key, card] of Object.entries(cards)) {
    if (!card) continue
    const match = key === visitorOs
    card.dataset.recommended = match ? 'true' : 'false'
    const badge = card.querySelector('.rec-badge')
    if (badge) badge.hidden = !match
  }

  applyHeroOs(data)
}

function renderCopyButton() {
  if (copyState === 'copied') copyBtn.textContent = localize('Copied', '已复制')
  else if (copyState === 'manual') copyBtn.textContent = localize('Select & copy', '请手动复制')
  else copyBtn.textContent = localize('Copy', '复制')
  if (copyWinBtn) {
    if (copyWinState === 'copied') copyWinBtn.textContent = localize('Copied', '已复制')
    else if (copyWinState === 'manual') copyWinBtn.textContent = localize('Select & copy', '请手动复制')
    else copyWinBtn.textContent = localize('Copy', '复制')
  }
  if (copyIosBtn) {
    if (copyIosState === 'copied') copyIosBtn.textContent = localize('Copied', '已复制')
    else if (copyIosState === 'manual') copyIosBtn.textContent = localize('Select & copy', '请手动复制')
    else copyIosBtn.textContent = localize('Copy link', '复制邀请链接')
  }
}

function renderStatus() {
  switch (statusState.kind) {
    case 'manifest_error':
      statusLine.textContent = localize(
        'Release unavailable. Tap Download APK to retry.',
        '暂时无法获取版本信息，请点「下载 APK」重试。'
      )
      break
    case 'no_crypto':
      statusLine.textContent = localize(
        'Use HTTPS to verify this download.',
        '请通过 HTTPS 打开官网以完成校验下载。'
      )
      break
    case 'downloading':
      statusLine.textContent = localize('Downloading…', '正在下载…')
      break
    case 'progress':
      statusLine.textContent = statusState.pct + '% · ' + statusState.speed + ' MiB/s'
      break
    case 'verified':
      statusLine.textContent = localize(
        'SHA-256 verified. Check your browser downloads.',
        'SHA-256 校验通过，请查看浏览器下载记录。'
      )
      break
    case 'download_error':
      statusLine.textContent = localize(
        'Download or verification failed. Tap Download APK to retry.',
        '下载或校验失败，请点「下载 APK」重试。'
      )
      break
    default:
      statusLine.textContent = ''
  }
}

function renderReleaseNotes(raw) {
  const box = $('#release-notes')
  const body = $('#release-notes-body')
  if (!box || !body || typeof raw !== 'string' || !raw.trim()) return

  const blocks = raw.trim().split(/\n\s*\n(?=v\d+\.\d+\.\d+[：:])/).slice(0, 2)
  if (!blocks.length) return

  body.textContent = ''
  for (const block of blocks) {
    const lines = block.split('\n').map(line => line.trim()).filter(Boolean)
    if (!lines.length) continue

    const heading = document.createElement('span')
    heading.className = 'rn-version'
    heading.textContent = lines[0].replace(/[：:]\s*$/, '')
    body.append(heading)

    if (lines.length > 1) {
      const list = document.createElement('ul')
      list.className = 'rn-list'
      for (const item of lines.slice(1)) {
        const li = document.createElement('li')
        li.textContent = item.replace(/^\d+\.\s*/, '')
        list.append(li)
      }
      body.append(list)
    }
  }
  box.hidden = !body.childElementCount
}

async function fetchFile(url, options = {}) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(45000) })
  if (!response.ok) throw new Error('HTTP ' + response.status)
  return response
}

async function loadRelease() {
  download.disabled = true
  try {
    const data = await (await fetchFile('manifest.json', { cache: 'no-store' })).json()
    const files = data.companion.assets
    const base = new URL(data.companion.versioned_manifest)
    const safe = /^https:\/\/[a-z0-9.-]+\/[a-zA-Z0-9_./-]+$/
    const dir = new URL('.', base).href
    if (!safe.test(dir) || !['arm64', 'amd64'].every(arch => files.includes(dir + '17vela-macos-' + arch))
      || !data.apk?.bytes || !data.apk.sha256 || !data.apk.chunks?.length) throw new Error('manifest')

    apk = data.apk
    releaseData = data
    $('#version').textContent = 'v' + data.version
    $('#meta').textContent = '· v' + data.version + ' (' + data.version_code + ') · ' + (apk.bytes / 1048576).toFixed(1) + ' MiB'
    const iosMeta = $('#ios-meta')
    if (iosMeta) iosMeta.textContent = '· v' + data.version + ' (Build ' + data.version_code + ') · Apple TestFlight'
    const heroVer = $('#hero-version')
    if (heroVer) heroVer.textContent = 'v' + data.version
    $('#hash code').textContent = apk.sha256
    $('#hash').hidden = false
    const mac = data.platforms?.macos
    const macBtn = $('#download-macos')
    if (macBtn && mac?.url && safe.test(mac.url) && mac.bytes && mac.sha256) {
      macBtn.href = mac.url
      macBtn.hidden = false
      const macMeta = $('#macos-meta')
      if (macMeta) macMeta.textContent = '· v' + (mac.version || data.version) + ' · ' + (mac.bytes / 1048576).toFixed(1) + ' MiB'
      const macHash = $('#macos-hash')
      if (macHash) {
        macHash.querySelector('code').textContent = mac.sha256
        macHash.hidden = false
      }
    }
    const win = data.platforms?.windows
    const winBtn = $('#download-windows')
    if (winBtn && win?.url && safe.test(win.url) && win.bytes && win.sha256) {
      winBtn.href = win.url
      winBtn.hidden = false
      const winMeta = $('#windows-meta')
      if (winMeta) winMeta.textContent = '· v' + (win.version || data.version) + ' · ' + (win.bytes / 1048576).toFixed(1) + ' MiB'
      const winHash = $('#windows-hash')
      if (winHash) {
        winHash.querySelector('code').textContent = win.sha256
        winHash.hidden = false
      }
    }
    const winBinPrimary = dir + '17vela-windows-amd64.exe'
    const winBinLegacy = dir + 'herdr-mobile-windows-amd64.exe'
    const legacyFiles = Array.isArray(data.companion.legacy_assets) ? data.companion.legacy_assets : []
    const winBinUrl = files.includes(winBinPrimary)
      ? winBinPrimary
      : (files.includes(winBinLegacy) || legacyFiles.includes(winBinLegacy))
        ? winBinLegacy
        : ''
    const winShell = $('#shell-win')
    const winCmds = $('#commands-win')
    if (winShell && winCmds && winBinUrl) {
      winCmds.textContent = [
        '$dir = "$env:LOCALAPPDATA\\Programs\\17Vela\\bin"',
        'New-Item -ItemType Directory -Force $dir | Out-Null',
        'Invoke-WebRequest "' + winBinUrl + '" -OutFile "$dir\\17vela.exe"',
        '& "$dir\\17vela.exe" start --routes lan',
        '& "$dir\\17vela.exe" pair',
      ].join('\n')
      winShell.hidden = false
      if (copyWinBtn) copyWinBtn.disabled = false
    }
    $('#commands').textContent = [
      'arch=$(uname -m)',
      '[ "$arch" = x86_64 ] && arch=amd64',
      'bin="$HOME/.local/bin/17vela"',
      'mkdir -p "$HOME/.local/bin" &&',
      'curl -fSL "' + dir + '17vela-macos-$arch" -o "$bin.new" &&',
      'chmod +x "$bin.new" && mv "$bin.new" "$bin" &&',
      'ln -sf "$bin" "$HOME/.local/bin/vela" &&',
      '"$bin" start --routes lan &&',
      '"$bin" pair',
    ].join('\n')
    copyBtn.disabled = false
    renderReleaseNotes(data.release_notes || data.apk?.release_notes)
    applyOsRecommendations(data)
    statusState = { kind: 'empty', pct: 0, speed: '0.0' }
    renderStatus()
  } catch {
    statusState = { kind: 'manifest_error', pct: 0, speed: '0.0' }
    renderStatus()
  } finally {
    download.disabled = false
  }
}

if (copyIosBtn) {
  copyIosBtn.onclick = async () => {
    clearTimeout(copyIosTimer)
    const link = getIosLink()
    try {
      await navigator.clipboard.writeText(link)
      copyIosState = 'copied'
    } catch {
      const target = $(`[lang="${language}"] .ios-url-code`) || $('.ios-url-code')
      if (target) window.getSelection()?.selectAllChildren(target)
      copyIosState = 'manual'
    }
    renderCopyButton()
    copyIosTimer = setTimeout(() => {
      copyIosState = 'idle'
      renderCopyButton()
    }, 2200)
  }
}
copyBtn.disabled = true
if (copyWinBtn) {
  copyWinBtn.disabled = true
  copyWinBtn.onclick = async () => {
    const source = $('#commands-win')
    clearTimeout(copyWinTimer)
    try {
      await navigator.clipboard.writeText(source.textContent)
      copyWinState = 'copied'
    } catch {
      window.getSelection().selectAllChildren(source)
      copyWinState = 'manual'
    }
    renderCopyButton()
    copyWinTimer = setTimeout(() => {
      copyWinState = 'idle'
      renderCopyButton()
    }, 2200)
  }
}
copyBtn.onclick = async () => {
  const source = $('#commands')
  clearTimeout(copyTimer)
  try {
    await navigator.clipboard.writeText(source.textContent)
    copyState = 'copied'
  } catch {
    window.getSelection().selectAllChildren(source)
    copyState = 'manual'
  }
  renderCopyButton()
  copyTimer = setTimeout(() => {
    copyState = 'idle'
    renderCopyButton()
  }, 2200)
}

async function matches(buffer, expected) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', buffer))
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('') === expected
}

async function getPart(chunk) {
  for (let attempt = 0; ; attempt++) {
    try {
      const url = new URL(chunk.path, location.href)
      url.searchParams.set('v', chunk.sha256.slice(0, 12))
      const response = await fetchFile(url, { cache: attempt ? 'reload' : 'force-cache' })
      const buffer = await response.arrayBuffer()
      if (buffer.byteLength !== chunk.bytes || !await matches(buffer, chunk.sha256)) throw new Error('SHA-256')
      return buffer
    } catch (error) {
      if (attempt === 2) throw error
      await new Promise(resolve => setTimeout(resolve, 400 * (attempt + 1)))
    }
  }
}

download.onclick = async () => {
  if (!apk) await loadRelease()
  if (!apk) return
  if (!crypto.subtle) {
    statusState = { kind: 'no_crypto', pct: 0, speed: '0.0' }
    renderStatus()
    return
  }
  download.disabled = true
  progress.hidden = false
  progress.value = 0
  statusState = { kind: 'downloading', pct: 0, speed: '0.0' }
  renderStatus()

  let cursor = 0
  let loaded = 0
  let stopped = false
  const parts = new Array(apk.chunks.length)
  const start = performance.now()

  async function worker() {
    while (!stopped && cursor < parts.length) {
      const i = cursor++
      const buffer = await getPart(apk.chunks[i])
      if (stopped) return
      parts[i] = buffer
      loaded += buffer.byteLength
      progress.value = loaded * 100 / apk.bytes
      const speed = (loaded / 1048576 / Math.max(0.1, (performance.now() - start) / 1000)).toFixed(1)
      statusState = { kind: 'progress', pct: Math.round(progress.value), speed }
      renderStatus()
    }
  }

  try {
    await Promise.all(Array.from({ length: Math.min(6, parts.length) }, worker))
    const file = new Blob(parts, { type: 'application/vnd.android.package-archive' })
    if (file.size !== apk.bytes || !await matches(await file.arrayBuffer(), apk.sha256)) throw new Error('SHA-256')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(file)
    link.download = apk.filename || '17Vela.apk'
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(link.href), 60000)
    statusState = { kind: 'verified', pct: 100, speed: '0.0' }
    renderStatus()
  } catch {
    stopped = true
    statusState = { kind: 'download_error', pct: 0, speed: '0.0' }
    renderStatus()
  } finally {
    download.disabled = false
    progress.hidden = true
  }
}

applyOsRecommendations(null)
loadRelease()

const scanSheet = $('#scan-sheet')
const scanClose = $('#scan-close')
const scanAndroidLink = $('#scan-android-link')
let lastScanTrigger = null
let skipScanFocusRestore = false
if (scanSheet) {
  for (const button of document.querySelectorAll('[aria-controls="scan-sheet"]')) {
    button.onclick = () => {
      lastScanTrigger = button
      skipScanFocusRestore = false
      setMenu(false)
      if (!scanSheet.open) scanSheet.showModal()
    }
  }
  scanSheet.addEventListener('close', () => {
    if (!skipScanFocusRestore && lastScanTrigger && typeof lastScanTrigger.focus === 'function') {
      lastScanTrigger.focus()
    }
    skipScanFocusRestore = false
  })
  if (scanClose) scanClose.onclick = () => scanSheet.close()
  scanSheet.onclick = event => {
    if (event.target !== scanSheet) return
    const box = scanSheet.getBoundingClientRect()
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) {
      scanSheet.close()
    }
  }
  if (scanAndroidLink) {
    scanAndroidLink.onclick = event => {
      event.preventDefault()
      skipScanFocusRestore = true
      scanSheet.close()
      selectHeroOs('android')
      $('#android-card')?.scrollIntoView({ behavior: scrollBehavior(), block: 'center' })
      if (!download.disabled) download.focus({ preventScroll: true })
    }
  }
}

// Keep the guide usable as native disclosure panels without JavaScript.
const search = $('#find-feature')
const topics = [...document.querySelectorAll('[data-topic]')]
const groups = [...document.querySelectorAll('[data-group]')].map(panel => ({
  panel,
  title: panel.querySelector('summary').textContent.toLowerCase(),
  entries: [...panel.querySelectorAll('dl > div')].map(row => ({ row, text: row.textContent.toLowerCase() }))
}))
let topic = 'all'

function filterFeatures() {
  const words = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean)
  let total = 0
  let categories = 0
  for (const { panel, title, entries } of groups) {
    const included = topic === 'all' || panel.dataset.group === topic
    const direct = entries.some(({ text }) => words.every(word => text.includes(word)))
    let matchesCount = 0
    for (const { row, text } of entries) {
      row.hidden = !included || !words.every(word => text.includes(word) || (!direct && title.includes(word)))
      if (!row.hidden) matchesCount++
    }
    panel.hidden = !matchesCount
    if (matchesCount) categories++
    total += matchesCount
  }
  for (const { panel } of groups) {
    panel.open = !panel.hidden && (words.length > 0 || categories === 1)
  }
  for (const button of topics) button.setAttribute('aria-pressed', String(button.dataset.topic === topic))
  $('#no-results').hidden = total !== 0
  $('#feature-count').textContent = localize(
    categories + (categories === 1 ? ' topic' : ' topics') + ' · ' + total + (total === 1 ? ' task' : ' tasks'),
    categories + ' 组功能 · ' + total + ' 项操作'
  )
}

function selectTopic(id) {
  topic = id
  search.value = ''
  filterFeatures()
}

for (const button of topics) button.onclick = () => selectTopic(button.dataset.topic)
search.oninput = () => {
  topic = 'all'
  filterFeatures()
}

function showLinkedFeature() {
  const group = groups.find(({ panel }) => '#' + panel.id === location.hash)
  if (!group) return
  selectTopic('all')
  group.panel.open = true
  group.panel.scrollIntoView()
}

window.addEventListener('hashchange', showLinkedFeature)

document.addEventListener('locale', () => {
  menu.setAttribute('aria-label', localize('Menu', '导航菜单'))
  const tabsWrap = $('.os-tabs')
  if (tabsWrap) tabsWrap.setAttribute('aria-label', localize('Select platform', '选择平台'))
  if (scanClose) scanClose.setAttribute('aria-label', localize('Close QR code', '关闭二维码'))
  for (const track of video.textTracks) track.mode = track.language === language ? 'showing' : 'disabled'
  video.setAttribute('aria-label', localize('17Vela 30-second product walkthrough across desktop and mobile', '17Vela 桌面端与移动端 30 秒产品演示'))
  $('.phone img').alt = localize('17Vela mobile showing Claude Code approval and Codex running', '17Vela 移动端：Claude Code 等待授权，Codex 正在运行')
  search.placeholder = localize('Search Git, screenshots, tokens…', '搜索 Git、截图、额度…')
  search.setAttribute('aria-label', localize('Search all features', '搜索全部功能'))
  renderCopyButton()
  renderStatus()
  applyOsRecommendations(releaseData)
  const opened = groups.filter(({ panel }) => panel.open)
  filterFeatures()
  for (const { panel } of opened) panel.open = true
})

$('#feature-tools').hidden = false
showLinkedFeature()
