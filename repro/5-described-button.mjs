// Issue 5: on macOS a web button's description (aria-describedby) never reaches `description`. Chromium
// publishes it as AXCustomContent, and from Chromium 156 (Electron 45) it also hides a button's
// children, so text inside a described button is not in the snapshot at all.
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { ad, header, show, launchFixture, stopFixtures, flatText, verdict, electronIn } from './lib.mjs'

const DIR = path.resolve(import.meta.dirname, '../fixture-described')
const RUNTIMES = [electronIn(path.resolve(import.meta.dirname, '../fixture')), electronIn(DIR)]
const EXPECTED = { 'Open Aurora': '2 members, active now', Sync: 'Last synced a minute ago' }

const versions = (bin) => execFileSync(bin, ['-p', '`Electron ${process.versions.electron}, Chromium ${process.versions.chrome}`'], {
  env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
  encoding: 'utf8',
}).trim()

function buttons(tree) {
  const found = {}
  const walk = (n) => {
    if (!n || typeof n !== 'object') return
    if (n.role === 'button' && n.name in EXPECTED) found[n.name] = n
    for (const c of n.children ?? []) walk(c)
  }
  walk(tree)
  return found
}

header('a web button\'s aria-describedby text is not its description')
let reproduced = false
for (const electron of RUNTIMES) {
  const runtime = versions(electron)
  const fixture = await launchFixture({ name: 'Described', dir: DIR, electron })
  try {
    const res = ad('snapshot', '--app', 'Electron', '--window-id', fixture.windowId)
    show(`snapshot --window-id ${fixture.windowId}   [${runtime}]`, res)
    if (!res.ok) {
      reproduced = true
      continue
    }
    const text = flatText(res.data.tree)
    const found = buttons(res.data.tree)
    for (const [name, want] of Object.entries(EXPECTED)) {
      const node = found[name]
      const described = node?.description === want
      reproduced ||= !described
      console.log(`  button "${name}": description ${JSON.stringify(node?.description ?? null)}` +
        ` (expected ${JSON.stringify(want)}); text anywhere in the snapshot: ${text.includes(want)}`)
    }
    console.log()
  } finally {
    stopFixtures()
  }
}
verdict(reproduced, 'each button\'s description is its aria-describedby text, on both Chromium versions')
