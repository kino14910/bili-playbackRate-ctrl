const ACCEL_DELAY = 400

let quicker = false
let pressTimer = null
let restoreTimer = null
let toggleKey = 'ArrowRight'
let speed = 3.0
let speedMode = 'custom'
let speedList = [0.5, 1.0, 1.5, 2.0, 4.0, 8.0]

// 当前加速前的真实倍速，null 表示当前没有加速
let accelBaseRate = null
let mouseAccel = false

// 扩展锁定的目标倍速，一直生效：B 站播放器自身也会改写倍速（长按倍速、内部状态恢复），
// 任何外部改写都会被改回这个值，保证松手后不会停在被 B 站写成的倍速上
let lockedRate = null
let lockedVideo = null

let skipTriggerKey = 'v'
let skipSeconds = 90

function getPlaybackConfig() {
  return new Promise(resolve => {
    chrome.storage.sync.get(
      {
        triggerKey: 'ArrowRight',
        customSpeed: 3.0,
        speedMode: 'custom',
        speedList: '0.5, 1.0, 1.5, 2.0, 4.0, 8.0',
        skipTriggerKey: 'd',
        skipSeconds: 90,
      },
      items => {
        const list = items.speedList
          .split(',')
          .map(v => parseFloat(v))
          .filter(v => !isNaN(v))

        resolve({
          key: items.triggerKey,
          speed: items.customSpeed,
          speedMode: items.speedMode,
          speedList: list,
          skipTriggerKey: items.skipTriggerKey,
          skipSeconds: items.skipSeconds,
        })
      },
    )
  })
}

getPlaybackConfig().then(config => {
  toggleKey = config.key
  speed = config.speed
  speedMode = config.speedMode
  speedList = config.speedList
  skipTriggerKey = config.skipTriggerKey
  skipSeconds = config.skipSeconds
})

function getVideo() {
  return document.querySelector('video')
}

function applyRate(video, rate) {
  if (Math.abs(video.playbackRate - rate) > 0.01) video.playbackRate = rate
  // B 站的 setPlaybackRate 会同时改写 defaultPlaybackRate，媒体重载后倍速会回到它
  if (Math.abs(video.defaultPlaybackRate - rate) > 0.01) {
    video.defaultPlaybackRate = rate
  }
}

function lockRate(rate) {
  const video = getVideo()
  if (!video) return
  lockedRate = rate
  lockedVideo = video
  applyRate(video, rate)
}

function unlockRate() {
  lockedRate = null
  lockedVideo = null
}

addEventListener(
  'ratechange',
  e => {
    const video = getVideo()
    if (!video || e.target !== video || lockedRate === null) return
    if (lockedVideo !== video) {
      unlockRate()
      return
    }
    applyRate(video, lockedRate)
  },
  true,
)

function getBaseRate(video) {
  // ratechange 可能尚未处理，播放器的瞬时读数不一定是用户的基准倍速。
  if (lockedVideo === video) return accelBaseRate ?? lockedRate
  return video.playbackRate
}

function startAccel(base) {
  const video = getVideo()
  if (!video) return false

  clearTimeout(pressTimer)
  clearTimeout(restoreTimer)
  pressTimer = null
  restoreTimer = null

  mouseAccel = false
  accelBaseRate = base ?? getBaseRate(video)
  video.play()
  lockRate(speedMode === 'custom' ? speed : accelBaseRate * 2)
  return true
}

function stopAccel() {
  mouseAccel = false
  if (accelBaseRate === null) return

  const base = accelBaseRate
  accelBaseRate = null
  lockRate(base)
}

function cancelAccel() {
  quicker = false
  clearTimeout(pressTimer)
  clearTimeout(restoreTimer)
  pressTimer = null
  restoreTimer = null
  stopAccel()
}

function setUserSpeed(rate) {
  clearTimeout(restoreTimer)
  restoreTimer = null
  mouseAccel = false
  accelBaseRate = null
  lockRate(rate)
}

chrome.storage.onChanged.addListener((changes, namespace) => {
  if (!namespace === 'sync') return
  if (changes.triggerKey || changes.customSpeed || changes.speedMode) {
    getPlaybackConfig().then(config => {
      toggleKey = config.key
      speed = config.speed
      speedMode = config.speedMode
    })
  }

  if (changes.speedList) {
    getPlaybackConfig().then(config => {
      speedList = config.speedList
      initMenu(document.querySelector('.bpx-player-ctrl-playbackrate-menu'))
    })
  }

  if (changes.skipTriggerKey || changes.skipSeconds) {
    getPlaybackConfig().then(config => {
      skipTriggerKey = config.skipTriggerKey
      skipSeconds = config.skipSeconds
    })
  }
})

addEventListener(
  'keydown',
  e => {
    if (e.key !== toggleKey) return
    if (quicker || pressTimer) return

    const video = getVideo()
    if (!video) return

    // B 站也在同一个按键上绑了长按倍速（300ms 就会把倍速改成 3 倍），
    // 必须在按下瞬间取值，否则会把它的 3 倍当成原始倍速
    const base = getBaseRate(video)
    // 快速再次按下时取消上一次松手的恢复，避免在本次长按中途降速。
    clearTimeout(restoreTimer)
    restoreTimer = null
    quicker = true
    pressTimer = setTimeout(() => {
      pressTimer = null
      startAccel(base)
    }, ACCEL_DELAY)
  },
  true,
)

addEventListener(
  'keyup',
  e => {
    if (e.key !== toggleKey) return
    if (!quicker) return

    quicker = false
    clearTimeout(pressTimer)
    pressTimer = null

    restoreTimer = setTimeout(() => {
      restoreTimer = null
      stopAccel()
    }, ACCEL_DELAY)
  },
  true,
)

function isPlayerArea(target) {
  const video = getVideo()
  if (!video) return false
  const player =
    video.closest('.bpx-player-container') ||
    video.closest('.bilibili-player-video') ||
    video.parentElement
  return player && player.contains(target)
}

// 全部在 window 捕获阶段拦截：内容脚本在 document_start 注入，先于页面 JS 注册，
// 这样 stopImmediatePropagation 才能挡在 B 站播放器自己的右键逻辑之前
addEventListener(
  'pointerdown',
  e => {
    if (e.button !== 2) return
    if (!isPlayerArea(e.target)) return
    e.stopImmediatePropagation()
  },
  true,
)

addEventListener(
  'mousedown',
  e => {
    if (e.button !== 2) return
    if (!isPlayerArea(e.target)) return
    if (!getVideo()) return

    e.stopImmediatePropagation()
    e.preventDefault()

    mouseAccel = startAccel()
  },
  true,
)

addEventListener(
  'mouseup',
  e => {
    if (e.button !== 2 || !mouseAccel) return

    e.stopImmediatePropagation()
    e.preventDefault()

    stopAccel()
  },
  true,
)

// 松手时指针已在窗口外时收不到 mouseup，用这些事件兜底恢复倍速
addEventListener(
  'mouseleave',
  () => {
    if (mouseAccel) stopAccel()
  },
  true,
)

addEventListener('blur', cancelAccel)

document.addEventListener('visibilitychange', () => {
  if (document.hidden) cancelAccel()
})

addEventListener(
  'contextmenu',
  e => {
    if (!mouseAccel) return
    e.stopImmediatePropagation()
    e.preventDefault()
  },
  true,
)

// ========== 一键跳过功能 ==========

function injectSnackbarStyles() {
  if (document.getElementById('bili-skip-snackbar-style')) return
  const style = document.createElement('style')
  style.id = 'bili-skip-snackbar-style'
  style.textContent = `
    .bili-skip-snackbar {
      position: fixed;
      bottom: 80px;
      left: 50%;
      transform: translateX(-50%) translateY(20px);
      background: #323232;
      color: #fff;
      padding: 12px 24px;
      border-radius: 8px;
      font-size: 14px;
      font-family: "Google Sans", system-ui, sans-serif;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
      z-index: 100000;
      opacity: 0;
      transition: opacity 0.25s ease, transform 0.25s ease;
      pointer-events: none;
      user-select: none;
    }
    .bili-skip-snackbar.show {
      opacity: 1;
      transform: translateX(-50%) translateY(0);
    }
  `
  document.head.appendChild(style)
}

function showSnackbar(text) {
  injectSnackbarStyles()
  let el = document.getElementById('bili-skip-snackbar')
  if (!el) {
    el = document.createElement('div')
    el.id = 'bili-skip-snackbar'
    el.className = 'bili-skip-snackbar'
    document.body.appendChild(el)
  }
  el.textContent = text
  el.classList.remove('show')
  // 触发 reflow 以重启动画
  void el.offsetWidth
  el.classList.add('show')
  clearTimeout(el._timer)
  el._timer = setTimeout(() => el.classList.remove('show'), 2000)
}

addEventListener('keydown', e => {
  if (e.key !== skipTriggerKey) return

  const video = getVideo()
  if (!video) return

  const newTime = Math.min(video.currentTime + skipSeconds, video.duration || Infinity)
  video.currentTime = newTime

  showSnackbar(`⏩ 已跳过 ${skipSeconds}s`)
})

function waitMenu() {
  const menu = document.querySelector('.bpx-player-ctrl-playbackrate-menu')

  if (!menu) {
    requestAnimationFrame(waitMenu)
    return
  }

  initMenu(menu)
}

function initMenu(menu) {
  // while (menu.firstChild) {
  //   menu.removeChild(menu.firstChild)
  // }
  menu.innerHTML = ''

  const list = speedList.map(v => ({
    val: v,
    name: v.toFixed(1) + 'x',
  }))

  list.forEach(item => {
    const li = document.createElement('li')
    li.className = 'bpx-player-ctrl-playbackrate-menu-item'
    li.dataset.value = item.val
    li.textContent = item.name
    li.onclick = () => setUserSpeed(item.val)
    menu.insertAdjacentElement('afterbegin', li)
  })
}

waitMenu()
