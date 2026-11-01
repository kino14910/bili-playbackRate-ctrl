const DEFAULT_CONFIG = {
  triggerKey: 'ArrowRight',
  customSpeed: 3.0,
  speedMode: 'custom', // 'custom' 或 'double'
  speedList: '0.5, 1.0, 1.5, 2.0, 4.0, 8.0',
  skipTriggerKey: 'd',
  skipSeconds: 90,
  theme: 'blue', // 'blue' 或 'pink'
}

const THEMES = ['blue', 'pink']
let currentTheme = DEFAULT_CONFIG.theme

function applyTheme(theme) {
  currentTheme = THEMES.includes(theme) ? theme : DEFAULT_CONFIG.theme
  document.documentElement.dataset.theme = currentTheme
  THEMES.forEach(name => {
    document
      .getElementById(`theme-${name}`)
      .setAttribute('aria-pressed', String(name === currentTheme))
  })
}

function switchTheme(theme) {
  if (theme === currentTheme) return
  applyTheme(theme)
  chrome.storage.sync.set({ theme: currentTheme })
}

function saveOptions() {
  const config = {
    triggerKey:
      document.getElementById('triggerKey').value.trim() ||
      DEFAULT_CONFIG.triggerKey,
    customSpeed:
      parseFloat(document.getElementById('customSpeed').value) ||
      DEFAULT_CONFIG.customSpeed,
    speedMode: document.querySelector('input[name="speedMode"]:checked').value,
    speedList:
      document.getElementById('speedList').value.trim() ||
      DEFAULT_CONFIG.speedList,
    skipTriggerKey:
      document.getElementById('skipTriggerKey').value.trim() ||
      DEFAULT_CONFIG.skipTriggerKey,
    skipSeconds:
      parseInt(document.getElementById('skipSeconds').value, 10) ||
      DEFAULT_CONFIG.skipSeconds,
    theme: currentTheme,
  }

  chrome.storage.sync.set(config, () => {
    document.getElementById('status').textContent = '✅ 设置已保存'
    setTimeout(() => (document.getElementById('status').textContent = ''), 2000)
  })
}

function restoreOptions() {
  chrome.storage.sync.get(DEFAULT_CONFIG, items => {
    document.getElementById('triggerKey').value = items.triggerKey
    document.getElementById('customSpeed').value = items.customSpeed
    document.getElementById('speedList').value = items.speedList
    document.getElementById('skipTriggerKey').value = items.skipTriggerKey
    document.getElementById('skipSeconds').value = items.skipSeconds
    document.querySelector(
      `input[name="speedMode"][value="${items.speedMode}"]`,
    ).checked = true
    applyTheme(items.theme)
  })
}

document.addEventListener('DOMContentLoaded', restoreOptions)
document.getElementById('save').addEventListener('click', saveOptions)
document
  .getElementById('theme-blue')
  .addEventListener('click', () => switchTheme('blue'))
document
  .getElementById('theme-pink')
  .addEventListener('click', () => switchTheme('pink'))
