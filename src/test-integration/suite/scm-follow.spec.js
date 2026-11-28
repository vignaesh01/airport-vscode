// Integration test: ScmFollower against the real built-in git extension —
// opening the active terminal's repo in Source Control, closing only repos
// Airport opened, and never touching one that was already open.
const assert = require('node:assert')
const path = require('node:path')
const fs = require('node:fs')
const os = require('node:os')
const { execFileSync } = require('node:child_process')
const vscode = require('vscode')

const outTest = path.resolve(__dirname, '..', '..', '..', 'out-test')
const { ScmFollower, rootKey } = require(path.join(outTest, 'scm-follow'))

function makeRepo(prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix))
  execFileSync('git', ['init', '-q'], { cwd: dir })
  fs.mkdirSync(path.join(dir, 'sub'))
  return dir
}

function waitFor(predicate, timeoutMs = 15000, intervalMs = 100) {
  const start = Date.now()
  return new Promise((resolve, reject) => {
    const tick = () => {
      if (predicate()) return resolve()
      if (Date.now() - start > timeoutMs) return reject(new Error('waitFor timed out'))
      setTimeout(tick, intervalMs)
    }
    tick()
  })
}

const settle = (ms = 1500) => new Promise((r) => setTimeout(r, ms))

/** Minimal stand-in for TerminalManager: just the members ScmFollower reads. */
class FakeManager {
  constructor() {
    this.emitter = new vscode.EventEmitter()
    this.onDidChange = this.emitter.event
    this.terminals = []
    this.activeId = null
  }
  list() {
    return this.terminals
  }
  getActiveId() {
    return this.activeId
  }
  activate(id, folder) {
    if (folder && !this.terminals.some((t) => t.id === id)) this.terminals.push({ id, folder })
    this.activeId = id
    this.emitter.fire()
  }
}

suite('ScmFollower (built-in git)', () => {
  let api
  let follower
  let manager
  let closes
  const wsRepo = makeRepo('airport-scm-ws-')
  const repoA = makeRepo('airport-scm-a-')
  const repoB = makeRepo('airport-scm-b-')

  const isOpen = (root) => api.repositories.some((r) => rootKey(r.rootUri.fsPath) === rootKey(root))

  suiteSetup(async () => {
    const ext = vscode.extensions.getExtension('vscode.git')
    const exports = ext.isActive ? ext.exports : await ext.activate()
    api = exports.getAPI(1)
    await waitFor(() => api.state === 'initialized')
    // Stands in for a workspace folder's repo: open before Airport starts.
    await api.openRepository(vscode.Uri.file(wsRepo))
    await waitFor(() => isOpen(wsRepo))
    closes = []
    api.onDidCloseRepository((r) => closes.push(rootKey(r.rootUri.fsPath)))
    manager = new FakeManager()
    follower = new ScmFollower(manager)
  })

  suiteTeardown(() => {
    follower?.dispose()
    // Clean up the workspace configuration change.
    return vscode.workspace
      .getConfiguration('airport')
      .update('git.followTerminal', undefined, vscode.ConfigurationTarget.Global)
  })

  test('opens the active terminal repo when it is outside the workspace', async () => {
    manager.activate('a', path.join(repoA, 'sub'))
    await waitFor(() => isOpen(repoA))
    await waitFor(() => follower.current !== null)
    assert.strictEqual(follower.current.terminalId, 'a')
    assert.strictEqual(follower.current.openedByAirport, true)
  })

  test('switching terminals swaps the repo Airport opened', async () => {
    manager.activate('b', repoB)
    await waitFor(() => isOpen(repoB) && !isOpen(repoA))
    assert.ok(isOpen(wsRepo), 'workspace repo stays open')
  })

  test('switching back reopens a repo Airport closed earlier', async () => {
    manager.activate('a')
    await waitFor(() => isOpen(repoA) && !isOpen(repoB))
  })

  test('a second terminal in the same repo causes no close/reopen', async () => {
    const before = closes.length
    manager.activate('a2', repoA)
    await settle()
    assert.strictEqual(closes.length, before)
    assert.ok(isOpen(repoA))
  })

  test('two terminals in the same folder: the selected one is credited, both ways', async () => {
    manager.activate('a3', repoA) // same folder as a2
    await waitFor(() => follower.current?.terminalId === 'a3')
    manager.activate('a2')
    await waitFor(() => follower.current?.terminalId === 'a2')
    assert.ok(isOpen(repoA))
  })

  test('a terminal in an already-open repo closes ours and never closes that repo', async () => {
    manager.activate('ws', wsRepo)
    await waitFor(() => !isOpen(repoA))
    await waitFor(() => follower.current?.terminalId === 'ws')
    assert.strictEqual(follower.current.openedByAirport, false, 'shown as already open, not owned')
    // Switch away again: the workspace repo was not Airport's, so it must stay.
    manager.activate('b')
    await waitFor(() => isOpen(repoB))
    await settle()
    assert.ok(isOpen(wsRepo), 'workspace repo never closed')
  })

  test('turning the setting off closes the repo Airport opened', async () => {
    await vscode.workspace
      .getConfiguration('airport')
      .update('git.followTerminal', false, vscode.ConfigurationTarget.Global)
    await waitFor(() => !isOpen(repoB))
    assert.ok(isOpen(wsRepo))
  })

  test('turning it back on reopens the active terminal repo', async () => {
    await vscode.workspace
      .getConfiguration('airport')
      .update('git.followTerminal', true, vscode.ConfigurationTarget.Global)
    await waitFor(() => isOpen(repoB))
  })
})
