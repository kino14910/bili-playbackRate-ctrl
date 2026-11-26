const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const source = fs.readFileSync(path.join(__dirname, '..', 'content.js'), 'utf8')

function fakeClock() {
  let now = 0, nextId = 0
  const pending = new Map()
  return {
    setTimeout(fn, delay) {
      pending.set(++nextId, { due: now + delay, fn })
      return nextId
    },
    clearTimeout: id => pending.delete(id),
    advance(ms) {
      const end = now + ms
      while (pending.size) {
        const [id, timer] = [...pending].sort((a, b) => a[1].due - b[1].due)[0]
        if (timer.due > end) break
        pending.delete(id)
        now = timer.due
        timer.fn()
      }
      now = end
    },
  }
}

function loadPlayer(base) {
  const clock = fakeClock()
  const listeners = new Map()
  const video = {
    playbackRate: base, defaultPlaybackRate: base,
    closest: () => ({ contains: target => target === video }),
    play() {},
  }
  const window = {
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, [])
      listeners.get(type).push(fn)
    },
    document: { querySelector: s => s === 'video' ? video : null, addEventListener() {} },
    chrome: { storage: {
      sync: { get: (defaults, cb) => cb({ ...defaults, speedMode: 'double' }) },
      onChanged: { addListener() {} },
    } },
    setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout,
    requestAnimationFrame() {},
  }
  window.window = window
  vm.runInNewContext(source, window, { filename: 'content.js', microtaskMode: 'afterEvaluate' })
  return {
    video, advance: clock.advance,
    rates: () => [video.playbackRate, video.defaultPlaybackRate],
    dispatch(type, fields) {
      const event = { type, target: video, preventDefault() {}, stopImmediatePropagation() {}, ...fields }
      for (const fn of listeners.get(type) || []) fn(event)
    },
  }
}

test('a second right-button hold uses the base rate despite a pending page ratechange', () => {
  const { video, rates, dispatch } = loadPlayer(1.25)
  const right = { button: 2 }
  dispatch('mousedown', right)
  assert.deepEqual(rates(), [2.5, 2.5])
  dispatch('mouseup', right)
  assert.deepEqual(rates(), [1.25, 1.25])

  video.playbackRate = video.defaultPlaybackRate = 2.5
  dispatch('mousedown', right)
  const held = rates()
  dispatch('ratechange')
  const afterRatechange = rates()
  dispatch('mouseup', right)
  dispatch('ratechange')
  assert.deepEqual(
    { held, afterRatechange, released: rates() },
    { held: [2.5, 2.5], afterRatechange: [2.5, 2.5], released: [1.25, 1.25] }
  )
})

test('a second ArrowRight hold during delayed restore does not double the accelerated rate', () => {
  const { rates, dispatch, advance } = loadPlayer(1)
  const arrow = { key: 'ArrowRight' }
  dispatch('keydown', arrow)
  advance(400)
  assert.deepEqual(rates(), [2, 2])
  dispatch('keyup', arrow)
  advance(100)
  dispatch('keydown', arrow)
  advance(400)
  const held = rates()
  dispatch('keyup', arrow)
  advance(400)
  assert.deepEqual({ held, released: rates() }, { held: [2, 2], released: [1, 1] })
})
