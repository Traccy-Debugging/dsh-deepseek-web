#!/usr/bin/env node
/**
 * Install this plugin into a DSH profile.
 *
 *   node install.mjs                    # into the `desktop` profile
 *   node install.mjs --profile desktop  # pick another profile
 *   node install.mjs --dry-run          # show the plan, change nothing
 *
 * Copies this directory into `<DSH_HOME>/profiles/<profile>/node_modules/<name>`,
 * points the profile's `dependencies[name]` at that copy with a `file:` spec, and
 * appends the name to `dsh.profile.bundles` — the list DSH actually boots from.
 * Running it twice is harmless: the copy is refreshed and the manifest entries
 * are set, not added again.
 */
import { cpSync, existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const manifest = JSON.parse(readFileSync(path.join(here, 'package.json'), 'utf8'))
const name = manifest.name

// --- arguments -----------------------------------------------------------
const args = process.argv.slice(2)
const options = { profile: 'desktop', dryRun: false, help: false }

for (let index = 0; index < args.length; index += 1) {
  const arg = args[index]
  if (arg === '--profile') {
    options.profile = args[index + 1]
    index += 1
  } else if (arg.startsWith('--profile=')) {
    options.profile = arg.slice('--profile='.length)
  } else if (arg === '--dry-run' || arg === '-n') {
    options.dryRun = true
  } else if (arg === '--help' || arg === '-h') {
    options.help = true
  } else {
    fail(`unknown argument: ${arg}`)
  }
}

if (options.help) {
  console.log(`
Install ${name} ${manifest.version} into a DSH profile.

  node install.mjs [--profile <name>] [--dry-run]

Profile: <DSH_HOME>/profiles/<name>   (DSH_HOME defaults to ~/.dsh)
`)
  process.exit(0)
}

if (!options.profile) fail('--profile needs a value')

// --- the profile ---------------------------------------------------------
const dshHome = process.env.DSH_HOME || path.join(homedir(), '.dsh')
const profileDir = path.join(dshHome, 'profiles', options.profile)
const profilePath = path.join(profileDir, 'package.json')

if (!existsSync(profilePath)) {
  fail(
    `no profile named "${options.profile}" at ${profileDir}\n` +
      `  available: ${existingProfiles(dshHome).join(', ') || '(none)'}`,
  )
}

const profile = JSON.parse(readFileSync(profilePath, 'utf8'))
profile.dependencies ??= {}
profile.dsh ??= {}
profile.dsh.profile ??= {}
profile.dsh.profile.bundles ??= []

// --- install -------------------------------------------------------------
const target = path.join(profileDir, 'node_modules', name)
const spec = `file:${here.replaceAll('\\', '/')}`
const alreadyListed = profile.dsh.profile.bundles.includes(name)

console.log(`${options.dryRun ? 'would install' : 'installing'} ${name}`)
console.log(`  copy     ${here}\n        -> ${target}`)
console.log(`  depend   ${JSON.stringify(name)} = ${JSON.stringify(spec)}`)
console.log(`  bundles  ${alreadyListed ? 'already listed' : 'append'}`)

if (options.dryRun) {
  console.log('\nnothing written (--dry-run)')
  process.exit(0)
}

// Replace the installed copy instead of merging into it: a stale file left
// behind by an older version would otherwise survive the upgrade.
rmSync(target, { recursive: true, force: true })
cpSync(here, target, {
  recursive: true,
  force: true,
  filter: (file) => !/[\\/](node_modules|\.git)([\\/]|$)/.test(file.slice(here.length)),
})

profile.dependencies[name] = spec
if (!alreadyListed) profile.dsh.profile.bundles.push(name)

// Keep one copy of the pre-install manifest, never overwrite it: it is the only
// record of what the profile looked like before this plugin touched it.
const backup = `${profilePath}.bak-${name}`
if (!existsSync(backup)) writeFileSync(backup, readFileSync(profilePath, 'utf8'))

writeFileSync(profilePath, `${JSON.stringify(profile, null, 2)}\n`)
console.log(`\nprofile ${options.profile}: ${profile.dsh.profile.bundles.length} bundles, manifest written`)
console.log('restart DSH (or reload its window) to load the plugin')

// --- helpers -------------------------------------------------------------
/** @returns profile names that have a manifest. */
function existingProfiles(home) {
  const dir = path.join(home, 'profiles')
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(path.join(dir, entry.name, 'package.json')))
    .map((entry) => entry.name)
}

/** @returns never — prints the reason and exits non-zero. */
function fail(message) {
  console.error(`install.mjs: ${message}`)
  process.exit(1)
}
