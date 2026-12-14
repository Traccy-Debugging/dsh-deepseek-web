/**
 * dsh-deepseek-web — client half.
 *
 * Adds one row to the left sidebar. Clicking the row returns the centre column
 * to the Conversation and opens chat.deepseek.com in that session's right
 * Sidebar (Electron `<webview>` on Desktop, iframe on the web build), so the
 * account login and the conversation live inside DSH.
 *
 * The right Sidebar belongs to a Session: DSH gives it no seat while a global
 * `main` panel holds the centre column, and every navigation command throws
 * until a Session's seat has mounted and adopted its own store. That is why the
 * row still registers a `main` panel — it is the only thing a sidebar row can
 * select — but that panel never stays: it hands the column back to the
 * Conversation first, then opens the tab on the Session it just revealed.
 *
 * No DeepSeek credentials touch this plugin: the page runs in the sidebar
 * browser's own sandboxed guest, and the login state is whatever that guest
 * holds.
 */
window.__ModuleLoader__.load({
  id: 'dsh-deepseek-web',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    /** Locale namespace of this plugin. */
    const NS = 'dsh-deepseek-web'
    /** Panel id: the `sidebar.panellist` row id and the `main` slot key. */
    const PANEL_ID = 'deepseek-web'
    /** The web chat entry page. */
    const PAGE_URL = 'https://chat.deepseek.com/'
    /** How often, and how long, the open is retried while the seat mounts. */
    const OPEN_RETRY_MS = 60
    const OPEN_ATTEMPTS = 24

    const zh = {
      nav: 'DeepSeek',
      title: 'DeepSeek 网页版',
      description: '在 DSH 右侧边栏直接使用 DeepSeek 网页版，登录一次即可和网页端同步聊天。',
      open: '打开 DeepSeek',
      unavailable: '当前没有可用的会话。请先在左侧打开或新建一个对话，再点上面的按钮。',
      webNote: '当前运行在浏览器环境中，DeepSeek 网页可能拒绝被内嵌，可用下方按钮在系统浏览器打开。',
      external: '在系统浏览器打开',
      cookieNote: '登录状态存在侧边栏浏览器自己的存储里，插件不接触任何凭证。',
    }

    const en = {
      nav: 'DeepSeek',
      title: 'DeepSeek Web',
      description: 'Use DeepSeek Web in the DSH right sidebar — sign in once and chat in sync with the website.',
      open: 'Open DeepSeek',
      unavailable: 'No conversation to open into. Start or select a chat on the left, then press the button again.',
      webNote: 'Running in a browser window: DeepSeek may refuse to be embedded here. Use the button below to open it externally.',
      external: 'Open in system browser',
      cookieNote: 'The login lives in the sidebar browser’s own storage; this plugin never touches credentials.',
    }

    /** Electron shell marker: only the desktop build exposes `<webview>` guests. */
    function isDesktop() {
      return / Electron\//.test(globalThis.navigator?.userAgent ?? '')
    }

    /**
     * Set just before a failed open hands the centre column back to this panel,
     * so the remount shows the reason instead of bouncing straight back out.
     */
    let restoring = false

    /**
     * Return to the Conversation, then open the DeepSeek page in its right
     * Sidebar — retrying while the revealed Session's seat mounts.
     *
     * @param right - `ctx.sidebarRight`.
     * @param layout - `ctx.layout`, which owns the centre column selection.
     * @returns `'opened'`, or `'unavailable'` when no Session owns the Sidebar.
     */
    async function openDeepSeek(right, layout) {
      if (right === undefined) return 'unavailable'

      // Step 1: the column. `selectPanel(null)` selects the Conversation without
      // changing which Session it is; DSH then reports that Session as on-screen
      // and mounts its right-Sidebar seat.
      if (typeof layout?.selectPanel === 'function') {
        try {
          layout.selectPanel(null)
        } catch (error) {
          console.warn('[dsh-deepseek-web] could not return to the conversation:', error)
        }
      }

      // Step 2: the tab. The seat adopts its store in the render the step above
      // caused, so the first attempts legitimately throw; opening again focuses
      // the page tab rather than stacking a second one.
      for (let attempt = 0; attempt < OPEN_ATTEMPTS; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, OPEN_RETRY_MS))
        try {
          right.openTab('browser', { params: { url: PAGE_URL } })
          return 'opened'
        } catch (error) {
          if (attempt === OPEN_ATTEMPTS - 1) {
            console.warn('[dsh-deepseek-web] could not open the sidebar browser tab:', error)
          }
        }
      }
      return 'unavailable'
    }

    /** The row mark: a rounded tile with a "D" monogram, drawn in `currentColor`. */
    function Mark({ size = 16 }) {
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 24 24',
          fill: 'none',
          'aria-hidden': 'true',
          focusable: 'false',
        },
        h('rect', {
          x: 2.6,
          y: 2.6,
          width: 18.8,
          height: 18.8,
          rx: 5.4,
          stroke: 'currentColor',
          strokeWidth: 1.6,
        }),
        h('path', {
          d: 'M8.4 7.1h3.5c3 0 5 1.9 5 4.9s-2 5-5 5H8.4V7.1Zm2.3 2v5.8h1.2c1.6 0 2.7-1.2 2.7-2.9s-1.1-2.9-2.7-2.9h-1.2Z',
          fill: 'currentColor',
        }),
      )
    }

    const styles = {
      root: {
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        height: '100%',
        minHeight: 280,
        padding: '32px 24px',
        textAlign: 'center',
        color: 'var(--dsw-alias-label-primary, inherit)',
      },
      tile: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 56,
        height: 56,
        borderRadius: 16,
        background: 'rgba(77, 107, 254, 0.12)',
        color: '#4D6BFE',
      },
      title: { margin: 0, fontSize: 18, fontWeight: 600, lineHeight: 1.4 },
      description: {
        margin: 0,
        maxWidth: 400,
        fontSize: 13,
        lineHeight: 1.7,
        color: 'var(--dsw-alias-label-secondary, inherit)',
      },
      button: {
        marginTop: 4,
        padding: '9px 18px',
        border: 0,
        borderRadius: 10,
        background: '#4D6BFE',
        color: '#fff',
        fontSize: 13,
        fontWeight: 500,
        cursor: 'pointer',
      },
      status: { fontSize: 12, lineHeight: 1.6, color: 'var(--dsw-alias-label-secondary, inherit)' },
      note: {
        maxWidth: 400,
        fontSize: 12,
        lineHeight: 1.7,
        color: 'var(--dsw-alias-label-tertiary, inherit)',
      },
      link: {
        padding: 0,
        border: 0,
        background: 'none',
        color: '#4D6BFE',
        fontSize: 12,
        cursor: 'pointer',
        textDecoration: 'underline',
      },
    }

    /**
     * The `main` panel the sidebar row selects.
     *
     * Its normal life is one render: it hands the column back to the
     * Conversation and opens the page in the right Sidebar. It only becomes
     * visible when that failed — there was no Conversation to open into — and
     * then it states why and carries the retry.
     *
     * @param t - translator bound to this plugin's namespace.
     * @param launcher - `{ open, restore }` over the services the click needs.
     */
    function createPanel(t, launcher) {
      function DeepSeekPanel() {
        const [status, setStatus] = React.useState(() => (restoring ? 'unavailable' : 'idle'))
        const [hover, setHover] = React.useState(false)

        const run = React.useCallback(() => {
          launcher.open().then((settled) => {
            if (settled !== 'unavailable') return
            // Nothing owns the right Sidebar: take the column back so the reason
            // is on screen and the button can be pressed again.
            restoring = true
            launcher.restore()
          })
        }, [])

        React.useEffect(() => {
          if (status === 'unavailable') {
            restoring = false
            return
          }
          run()
        }, [])

        if (status === 'idle') return null

        return h(
          'div',
          { style: styles.root },
          h('div', { style: styles.tile }, h(Mark, { size: 28 })),
          h('h2', { style: styles.title }, t('title')),
          h('p', { style: styles.description }, t('description')),
          h(
            'button',
            {
              type: 'button',
              style: { ...styles.button, background: hover ? '#3D5AF0' : '#4D6BFE' },
              onClick: () => {
                setStatus('idle')
                run()
              },
              onMouseEnter: () => setHover(true),
              onMouseLeave: () => setHover(false),
            },
            t('open'),
          ),
          h('div', { style: styles.status }, t('unavailable')),
          isDesktop() ? null : h('p', { style: styles.note }, t('webNote')),
          isDesktop()
            ? null
            : h(
                'button',
                {
                  type: 'button',
                  style: styles.link,
                  onClick: () => window.open(PAGE_URL, '_blank', 'noopener'),
                },
                t('external'),
              ),
          h('p', { style: styles.note }, t('cookieNote')),
        )
      }
      return DeepSeekPanel
    }

    return {
      name: 'dsh-deepseek-web',
      inject: ['slots', 'locale'],

      /**
       * Register the sidebar row and the `main` panel it selects.
       * @param ctx - client plugin context.
       */
      apply(ctx) {
        ctx.effect(
          () => ctx.locale.register(NS, { zh, en }),
          'dsh-deepseek-web: dictionaries',
        )
        const t = ctx.locale.bind(NS)

        // The sidebar browser owns the tabs; without it there is nothing to open,
        // so the whole UI waits for the service instead of failing on click.
        ctx.inject(['sidebarRight'], (scoped) => {
          const right = scoped.sidebarRight
          // `layout` owns the centre column. Read lazily: the panel and the row
          // must register even if the column service is somehow absent, and the
          // click reports the missing piece instead of the plugin vanishing.
          const layout = () => {
            try {
              return scoped.get('layout')
            } catch (error) {
              return undefined
            }
          }
          const launcher = {
            open: () => openDeepSeek(right, layout()),
            restore: () => {
              const service = layout()
              if (typeof service?.selectPanel !== 'function') return
              try {
                service.selectPanel(PANEL_ID)
              } catch (error) {
                console.warn('[dsh-deepseek-web] could not reopen the panel:', error)
              }
            },
          }

          // The `main` panel the row selects. It does not stay selected.
          scoped.slots.inject('main', () => {
            const off = scoped.slots.register(
              { name: 'main', key: PANEL_ID, locale: NS },
              createPanel(t, launcher),
            )
            return () => {
              if (typeof off === 'function') off()
            }
          })

          // The row itself, above the sidebar's own tools.
          scoped.slots.inject('sidebar.panellist', () => {
            const off = scoped.slots.register(
              {
                name: 'sidebar.panellist',
                id: PANEL_ID,
                order: 40,
                label: () => t('nav'),
                locale: NS,
              },
              (owner = {}) => h(Mark, { size: owner.size ?? 16 }),
            )
            return () => {
              if (typeof off === 'function') off()
            }
          })
        })
      },
    }
  },
})
