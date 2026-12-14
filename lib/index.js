/**
 * dsh-deepseek-web — host half.
 *
 * The plugin has no host-side service: everything it does is client UI
 * (a left-sidebar row plus a `main` panel that opens the built-in sidebar
 * browser on chat.deepseek.com). This entry exists only so the bundle can
 * mount a row in the Host composition.
 */
export const name = 'dsh-deepseek-web'

export const inject = []

/** Nothing to mount; the client half does the work. */
export function apply() {}
