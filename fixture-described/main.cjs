// Two described buttons, each as a web app writes one. Repro 5 runs this app under the Electron 44
// binary in fixture/ and the Electron 45 binary here, to compare Chromium versions.
//   "Open Aurora": aria-label names it; aria-describedby points at text inside it (a card).
//   "Sync":        its text names it; aria-describedby points at a paragraph outside it.
const { app, BrowserWindow } = require('electron')

const page = `<!doctype html><title>Described</title>
<h1>Described ready</h1>
<button aria-label="Open Aurora" aria-describedby="summary"><span id="summary">2 members, active now</span></button>
<p id="status">Last synced a minute ago</p>
<button aria-describedby="status">Sync</button>`

app.whenReady().then(() => {
  app.setAccessibilitySupportEnabled(true)
  const win = new BrowserWindow({ x: Number(process.env.FIXTURE_X || 80), y: 80, width: 520, height: 320 })
  win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(page))
})
