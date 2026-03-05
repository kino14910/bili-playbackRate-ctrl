const DEFAULT_CONFIG = {
  triggerKey: 'ArrowRight',
  customSpeed: 3.0,
  speedMode: 'custom', // 'custom' 或 'double'
  speedList: '0.5, 1.0, 1.5, 2.0, 4.0, 8.0',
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
    document.querySelector(
      `input[name="speedMode"][value="${items.speedMode}"]`,
    ).checked = true
  })
}

document.addEventListener('DOMContentLoaded', restoreOptions)
document.getElementById('save').addEventListener('click', saveOptions)
