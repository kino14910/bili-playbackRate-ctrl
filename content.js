let prePlaybackRate = 1
let quicker = false
let pressTimer = null
let toggleKey = 'ArrowRight'
let speed = 3.0
let speedMode = 'custom'
let speedList = [0.5, 1.0, 1.5, 2.0, 4.0, 8.0]

let rightClickActive = false
let rightClickPreRate = 1

function getPlaybackConfig() {
  return new Promise(resolve => {
    chrome.storage.sync.get(
      {
        triggerKey: 'ArrowRight',
        customSpeed: 3.0,
        speedMode: 'custom',
        speedList: '0.5, 1.0, 1.5, 2.0, 4.0, 8.0',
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
})

function getVideo() {
  return document.querySelector('video')
}

function setSpeed(rate) {
  const video = getVideo()
  if (video) video.playbackRate = rate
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
})

addEventListener('keydown', e => {
  if (e.key !== toggleKey) return
  if (quicker || pressTimer) return

  prePlaybackRate = getVideo().playbackRate
  quicker = true

  pressTimer = setTimeout(() => {
    getVideo().play()
    setSpeed(speedMode === 'custom' ? speed : prePlaybackRate * 2)
  }, 400)
})

addEventListener('keyup', e => {
  if (e.key !== toggleKey) return
  if (!quicker) return

  quicker = false

  setTimeout(() => {
    setSpeed(prePlaybackRate)
    clearTimeout(pressTimer)
    pressTimer = null
  }, 400)
})

function isPlayerArea(target) {
  const video = getVideo()
  if (!video) return false
  const player =
    video.closest('.bpx-player-container') ||
    video.closest('.bilibili-player-video') ||
    video.parentElement
  return player && player.contains(target)
}

document.addEventListener(
  'mousedown',
  e => {
    if (e.button !== 2) return
    if (!isPlayerArea(e.target)) return

    const video = getVideo()
    if (!video) return

    e.stopImmediatePropagation()
    e.preventDefault()

    rightClickPreRate = video.playbackRate
    rightClickActive = true

    video.play()
    setSpeed(speedMode === 'custom' ? speed : rightClickPreRate * 2)
  },
  true,
)

document.addEventListener(
  'mouseup',
  e => {
    if (e.button !== 2) return
    if (!rightClickActive) return

    e.stopImmediatePropagation()
    e.preventDefault()

    rightClickActive = false
    setSpeed(rightClickPreRate)
  },
  true,
)

document.addEventListener(
  'contextmenu',
  e => {
    if (rightClickActive) {
      e.stopImmediatePropagation()
      e.preventDefault()
    }
  },
  true,
)

addEventListener('blur', () => {
  if (rightClickActive) {
    rightClickActive = false
    setSpeed(rightClickPreRate)
  }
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
    li.onclick = () => setSpeed(item.val)
    menu.insertAdjacentElement('afterbegin', li)
  })
}

waitMenu()
