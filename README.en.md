# dsh-deepseek-web

Use **DeepSeek's web app inside DSH's sidebar**: one extra row in the left panel list, one click, and the right sidebar opens a browser tab on `chat.deepseek.com` — while the main column goes back to your conversation.

> [中文](./README.md)

## Why

DSH's right sidebar already supports browser tabs, but had no DeepSeek entry point: every time you had to open a blank tab and type the URL. This plugin removes that step.

## Install

Plugins live in a DSH profile (`desktop` by default):

**1. Plugins page** — Settings → Plugins → install, then paste:

```
github:Tracy-Coding/dsh-deepseek-web
```

**2. With the script in this repo** — `git clone https://github.com/Tracy-Coding/dsh-deepseek-web.git && cd dsh-deepseek-web && node install.mjs`

**3. By hand** — copy this directory to `<DSH_HOME>/profiles/desktop/node_modules/dsh-deepseek-web`, then add a `file:` dependency and append `dsh-deepseek-web` to `dsh.profile.bundles` in that profile's `package.json`. Without the `bundles` entry it never loads.

## Use

1. Open a conversation — the right sidebar belongs to a session and does not exist without one.
2. Click **DeepSeek** in the left panel list.
3. The sidebar opens a browser tab on `chat.deepseek.com`; the main column returns to the conversation.

The tab shares the window's cookie jar, so you may need to sign in once.

## How it works

The plugin is **browser-side only**. `lib/index.js` is a no-op shell whose only job is to hold a row in the profile's boot graph (`cordis.patch.yml`); the behaviour lives in `lib/client.js`, served to the page through the `dsh.client` field in `package.json`. It registers two slots:

| Slot | What it registers |
| --- | --- |
| `main` | the panel itself (`key: 'deepseek-web'`): a title and a line of copy, then it tries to open the page |
| `sidebar.panellist` | the row in the left panel list, with an inline svg mark |

Clicking runs this sequence:

```js
layout.selectPanel(null)                       // give the column back to the conversation
right.openTab('browser', { params: { url } })  // then open the tab in the sidebar
```

A freshly mounted sidebar has not adopted its store yet, and every navigation command throws until it has. So the plugin yields the column first, then **retries the open** up to 24 times, 60 ms apart (~1.4 s). If all attempts fail, the panel comes back with the reason and a retry button instead of leaving a blank tab.

On the web build the page may refuse to load in a frame (`X-Frame-Options`, third-party cookies); the panel says so and suggests opening the same URL in a normal browser tab.

## Limitations

- **A conversation must be open** — the sidebar belongs to a session.
- **No cookie poking** — the tab uses the same browser context, so the plugin never touches credentials.
- **It only opens the tab** — closing, switching, and clearing site data stay with DSH's own tab management.

## Develop

```bash
npm test        # SMOKE OK — no DSH, no network
npm run check   # node --check on both entry points
```

The test fakes `slots`/`locale`/`layout`/`sidebarRight` and React's hooks, loads `lib/client.js` the way DSH does, and walks both paths: open with a session (asserts `selectPanel(null)` then `openTab('browser', …)`) and open without one (asserts the panel returns with a retry button).

After editing `lib/client.js`, run `node install.mjs` again and reload the window (`Ctrl+R`).

## License

[MIT](./LICENSE)
