/**
 * Smoke test for dsh-deepseek-web's browser half.
 *
 * Loads lib/client.js the way the DSH client module loader does, applies it
 * against stub services, and walks the click path twice: once where a Session
 * owns the right Sidebar, once where nothing does (the failure path that shows
 * the retry panel).
 *
 *   node test/smoke.mjs
 */
import assert from 'node:assert/strict'

let bundle

const reactStub = {
  createElement: (type, props, ...children) => ({ type, props, children }),
  useState: (init) => [typeof init === 'function' ? init() : init, () => {}],
  useEffect: (fn) => {
    fn()
  },
  useCallback: (fn) => fn,
  useRef: (value) => ({ current: value }),
}

globalThis.window = {
  __ModuleLoader__: {
    load: (module) => {
      bundle = module
    },
  },
  open: () => {},
}

await import('../lib/client.js')

assert.ok(bundle, 'the bundle registered with __ModuleLoader__')
const client = bundle.factory((specifier) => {
  if (specifier === 'react') return reactStub
  throw new Error(`unexpected require: ${specifier}`)
})
assert.equal(typeof client.apply, 'function', 'the client exports apply()')
assert.deepEqual(client.inject, ['slots', 'locale'], 'the client injects slots and locale')

/**
 * Apply the bundle against stub services.
 * @param options - `{ session: boolean }`: whether a Session owns the Sidebar.
 * @returns what the bundle did to the stubs.
 */
function harness({ session }) {
  const calls = { panels: [], selected: [], opened: [], focus: 0, effects: 0, dictionary: null }

  const right = {
    openTabs: { getSnapshot: () => [] },
    openTab: (kind, options) => {
      // DSH throws from every navigation command until a Session's seat has
      // adopted its store; with no Session on screen it never stops throwing.
      if (!session) throw new Error('sidebarRight: no session surface is mounted')
      calls.opened.push({ kind, options })
    },
    focus: () => {
      calls.focus += 1
    },
  }

  const layout = {
    selectPanel: (id) => {
      calls.selected.push(id)
    },
  }

  const slots = {
    inject: (name, fn) => fn(),
    register: (options, component) => {
      calls.panels.push({ options, component })
      return () => {}
    },
  }

  const ctx = {
    effect: (fn) => {
      calls.effects += 1
      fn()
    },
    locale: {
      register: (ns, dictionaries) => {
        calls.dictionary = { ns, keys: Object.keys(dictionaries) }
        return () => {}
      },
      bind: (ns) => (key) => `${ns}:${key}`,
    },
    inject: (deps, fn) => fn(ctx),
    get: (name) => (name === 'layout' ? layout : undefined),
    slots,
    sidebarRight: right,
  }

  client.apply(ctx)
  return calls
}

const flush = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// --- a Session owns the right Sidebar: the click must leave the panel, then open.
const ok = harness({ session: true })
const names = ok.panels.map((entry) => entry.options.name)
assert.deepEqual(names, ['main', 'sidebar.panellist'], 'both seats are registered')
assert.deepEqual(ok.dictionary, { ns: 'dsh-deepseek-web', keys: ['zh', 'en'] }, 'dictionaries registered')

const okPanel = ok.panels.find((entry) => entry.options.name === 'main').component({})
assert.equal(okPanel, null, 'the panel paints nothing before the open settles')

await flush(200)
assert.deepEqual(ok.selected, [null], 'the panel returned the column to the Conversation')
const opened = ok.opened[0]
assert.ok(opened, 'the open reached ctx.sidebarRight.openTab')
assert.equal(opened.kind, 'browser', 'opened a browser tab')
assert.equal(opened.options?.params?.url, 'https://chat.deepseek.com/', 'opened the DeepSeek page')

// --- no Session: every attempt throws, so the panel comes back with the reason.
const none = harness({ session: false })
const nonePanel = none.panels.find((entry) => entry.options.name === 'main').component({})
assert.equal(nonePanel, null, 'the panel paints nothing before the open settles')

await flush(2200)
assert.equal(none.selected[0], null, 'the panel still returned the column first')
assert.ok(none.selected.includes('deepseek-web'), 'the panel came back after a failed open')

const restored = none.panels.find((entry) => entry.options.name === 'main').component({})
assert.ok(restored, 'the restored panel rendered something')
const copy = JSON.stringify(restored)
assert.ok(copy.includes('unavailable'), 'the restored panel states why it is empty')
const retry = restored.children.find((child) => child?.props?.onClick)
assert.ok(retry, 'the restored panel carries a retry button')

// --- the sidebar row renders a mark, not a panel.
const row = ok.panels.find((entry) => entry.options.name === 'sidebar.panellist').component({ size: 18 })
assert.equal(row.options, undefined, 'the row component receives only owner props')
const mark = ok.panels.find((entry) => entry.options.name === 'sidebar.panellist').component({ size: 18 })
assert.equal(mark.type({ size: 18 }).type, 'svg', 'the row renders an svg mark')

console.log('SMOKE OK')
