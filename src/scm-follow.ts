import { realpathSync } from 'node:fs'
import * as vscode from 'vscode'
import simpleGit from 'simple-git'
import { normalizePath } from './git-status'
import { planScmFollow } from './scm-follow-plan'
import type { TerminalManager } from './terminal-manager'

export const FOLLOW_TERMINAL_SETTING = 'git.followTerminal'
/** Context key: rootUri strings of repos Airport opened, matched against `scmProviderRootUri` in menus. */
const AIRPORT_REPOS_CONTEXT = 'airport.terminalRepos'

/**
 * The slice of the built-in git extension's API (`vscode.git`, API v1) used
 * here, typed locally so Airport never takes a hard dependency on it: if the
 * user disables built-in Git, this feature just stays off.
 */
interface GitRepository {
  readonly rootUri: vscode.Uri
}
interface GitApi {
  readonly state: 'uninitialized' | 'initialized'
  readonly onDidChangeState: vscode.Event<'uninitialized' | 'initialized'>
  readonly repositories: GitRepository[]
  readonly onDidOpenRepository: vscode.Event<GitRepository>
  readonly onDidCloseRepository: vscode.Event<GitRepository>
  openRepository(root: vscode.Uri): Promise<GitRepository | null>
}
interface GitExtension {
  readonly enabled: boolean
  getAPI(version: 1): GitApi
}

async function loadGitApi(): Promise<GitApi | null> {
  try {
    const ext = vscode.extensions.getExtension<GitExtension>('vscode.git')
    if (!ext) return null
    const exports = ext.isActive ? ext.exports : await ext.activate()
    if (!exports?.enabled) return null
    const api = exports.getAPI(1)
    // Before initialization `repositories` is still filling in from the
    // initial workspace scan; reading it then could make Airport think it
    // opened (and so may later close) a workspace folder's repo.
    if (api.state !== 'initialized') {
      await new Promise<void>((resolve) => {
        const sub = api.onDidChangeState((state) => {
          if (state === 'initialized') {
            sub.dispose()
            resolve()
          }
        })
      })
    }
    return api
  } catch {
    return null
  }
}

/**
 * Comparison key for a repo root. On top of `normalizePath`'s case/slash
 * handling, resolves to the real path so a Windows 8.3 short name
 * (`C:\Users\VIGNAE~1\...`, which built-in git can keep verbatim) and the
 * long name `git rev-parse` prints match, as do symlinked folders.
 */
export function rootKey(p: string): string {
  try {
    return normalizePath(realpathSync.native(p))
  } catch {
    return normalizePath(p)
  }
}

async function repoRootOf(folder: string): Promise<string | null> {
  try {
    const git = simpleGit(folder)
    if (!(await git.checkIsRepo())) return null
    return (await git.revparse(['--show-toplevel'])).trim()
  } catch {
    return null
  }
}

/**
 * Keeps the active Airport terminal's repo open in VS Code's own Source
 * Control view, even when its folder isn't a workspace folder, so all of
 * built-in Git (commit, stage, push/pull, merge, stash, diffs) works on it.
 *
 * Airport only ever closes repos it opened itself: a repo that was already
 * open (a workspace folder's, or one the user opened) is used but never
 * owned, so it's never closed.
 */
/** What the Airport section in Source Control shows: the active terminal's repo. */
export interface FollowedRepo {
  terminalId: string
  /** Repo root as git prints it. */
  root: string
  /** True when Airport opened it (and will close it); false when it was already open, e.g. a workspace folder's. */
  openedByAirport: boolean
}

export class ScmFollower implements vscode.Disposable {
  private api: GitApi | null = null
  private readonly ready: Promise<void>
  private readonly onDidChangeEmitter = new vscode.EventEmitter<void>()
  readonly onDidChange = this.onDidChangeEmitter.event
  private followed: FollowedRepo | null = null
  private readonly disposables: vscode.Disposable[] = []
  private lastFolder: string | null | undefined = undefined
  /** Normalized root Airport opened, plus the URI the git extension reported for it. */
  private owned: { key: string; uri: vscode.Uri } | null = null
  /** Bumped per sync; a sync that finds it changed after an await abandons its stale result. */
  private generation = 0
  private queue: Promise<void> = Promise.resolve()

  constructor(private readonly manager: TerminalManager) {
    this.ready = this.init()
  }

  /** The active terminal's repo while following, or null. */
  get current(): FollowedRepo | null {
    return this.followed
  }

  private async init(): Promise<void> {
    this.api = await loadGitApi()
    if (!this.api) return
    this.disposables.push(
      this.manager.onDidChange(() => this.syncIfFolderChanged()),
      this.api.onDidCloseRepository((repo) => {
        // The user closed our repo by hand: forget it, don't fight them.
        if (this.owned && rootKey(repo.rootUri.fsPath) === this.owned.key) {
          this.setOwned(null)
          this.followed = null
          this.onDidChangeEmitter.fire()
        }
      }),
      vscode.workspace.onDidChangeConfiguration((e) => {
        if (e.affectsConfiguration(`airport.${FOLLOW_TERMINAL_SETTING}`)) this.sync()
      })
    )
    this.sync()
  }

  private followEnabled(): boolean {
    return vscode.workspace.getConfiguration('airport').get<boolean>(FOLLOW_TERMINAL_SETTING, true)
  }

  private activeFolder(): string | null {
    const id = this.manager.getActiveId()
    if (!id) return null
    return this.manager.list().find((t) => t.id === id)?.folder ?? null
  }

  /** `manager.onDidChange` fires on every status tick; only act when the active folder moves. */
  private syncIfFolderChanged(): void {
    if (this.activeFolder() !== this.lastFolder) {
      this.sync()
      return
    }
    // Same folder, different terminal (several terminals on one repo): no
    // git work, but the Airport section and its click target must follow
    // the newly selected terminal, not the one that first opened the repo.
    const activeId = this.manager.getActiveId()
    if (this.followed && activeId && this.followed.terminalId !== activeId) {
      this.followed = { ...this.followed, terminalId: activeId }
      this.onDidChangeEmitter.fire()
    }
  }

  private sync(): void {
    this.lastFolder = this.activeFolder()
    const folder = this.followEnabled() ? this.lastFolder : null
    const terminalId = this.manager.getActiveId()
    const generation = ++this.generation
    // Serialize: an open/close still in flight must finish before the next
    // plan reads `owned` and the open-repo list.
    this.queue = this.queue.then(() => this.apply(folder, terminalId, generation)).catch(() => undefined)
  }

  private async apply(folder: string | null, terminalId: string | null, generation: number): Promise<void> {
    const api = this.api
    if (!api) return
    const root = folder ? await repoRootOf(folder) : null
    if (generation !== this.generation) return // a newer switch superseded this one
    const openRoots = new Set(api.repositories.map((r) => rootKey(r.rootUri.fsPath)))
    const plan = planScmFollow({
      targetRoot: root ? rootKey(root) : null,
      ownedRoot: this.owned?.key ?? null,
      openRoots
    })
    const previous = this.owned

    // Open the new repo before closing the old one so the view never
    // collapses to empty in between.
    let next: { key: string; uri: vscode.Uri } | null = null
    if (plan.open && root) {
      const repo = await api.openRepository(vscode.Uri.file(root))
      if (repo) next = { key: rootKey(repo.rootUri.fsPath), uri: repo.rootUri }
    } else if (plan.nextOwned && previous?.key === plan.nextOwned) {
      next = previous // same repo as before: keep owning it
    }
    if (plan.close && previous?.key === plan.close) {
      await this.closeRepo(previous.uri)
    }
    this.setOwned(next)
    // If the user moved to another terminal in the same folder while git was
    // busy, credit that one: the folder check in syncIfFolderChanged won't
    // fire again for it.
    const activeId = this.manager.getActiveId()
    const owner = activeId && folder && this.activeFolder() === folder ? activeId : terminalId
    this.followed =
      root && owner && (next || openRoots.has(rootKey(root)))
        ? { terminalId: owner, root, openedByAirport: next !== null }
        : null
    this.onDidChangeEmitter.fire()
  }

  private async closeRepo(uri: vscode.Uri): Promise<void> {
    // `git.close` falls back to a repository picker when its argument doesn't
    // resolve to an open repo, so only call it while the repo is still open.
    const key = rootKey(uri.fsPath)
    if (!this.api?.repositories.some((r) => rootKey(r.rootUri.fsPath) === key)) return
    await vscode.commands.executeCommand('git.close', uri)
  }

  private setOwned(owned: { key: string; uri: vscode.Uri } | null): void {
    this.owned = owned
    void vscode.commands.executeCommand('setContext', AIRPORT_REPOS_CONTEXT, owned ? [owned.uri.toString()] : [])
  }

  /** Opens the active terminal's repo (if needed) and reveals the Source Control view. */
  async showInSourceControl(): Promise<void> {
    const folder = this.activeFolder()
    if (!folder) return
    await this.ready // Git may still be activating right after startup
    if (!this.api) {
      void vscode.window.showWarningMessage('Airport: built-in Git is disabled, so Source Control is unavailable.')
      return
    }
    const root = await repoRootOf(folder)
    if (!root) {
      void vscode.window.showInformationMessage(`Airport: ${folder} is not inside a git repository.`)
      return
    }
    if (this.followEnabled()) {
      this.sync()
      await this.queue
    } else {
      // Explicit request with following off: open it and leave it open.
      await this.api.openRepository(vscode.Uri.file(root))
    }
    await vscode.commands.executeCommand('workbench.view.scm')
  }

  dispose(): void {
    // Repos stay open on window close/reload: closing here would only add
    // them to built-in Git's "closed repositories" list for nothing.
    for (const d of this.disposables) d.dispose()
    this.onDidChangeEmitter.dispose()
  }
}
