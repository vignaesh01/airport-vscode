import * as path from 'node:path'
import * as vscode from 'vscode'
import type { FollowedRepo, ScmFollower } from './scm-follow'
import type { TerminalManager } from './terminal-manager'

/**
 * The "Airport" section inside VS Code's Source Control view: one always
 * visible row naming the selected terminal and the repo it put there. Built-in
 * Git's own repo rows can't be relabeled, and toolbar icons on them only show
 * on hover, so this row is what makes the Airport repo easy to pick out.
 */
export class ScmTerminalViewProvider implements vscode.TreeDataProvider<FollowedRepo>, vscode.Disposable {
  private readonly onDidChangeTreeDataEmitter = new vscode.EventEmitter<void>()
  readonly onDidChangeTreeData = this.onDidChangeTreeDataEmitter.event
  private readonly disposables: vscode.Disposable[] = []
  private lastName: string | undefined

  constructor(
    private readonly follower: ScmFollower,
    private readonly manager: TerminalManager,
    private readonly extensionUri: vscode.Uri
  ) {
    this.disposables.push(
      follower.onDidChange(() => this.refresh()),
      // manager fires on every status tick; only redraw when a rename changes the label.
      manager.onDidChange(() => {
        if (this.terminalName() !== this.lastName) this.refresh()
      })
    )
  }

  private terminalName(): string | undefined {
    const id = this.follower.current?.terminalId
    return id ? this.manager.list().find((t) => t.id === id)?.name : undefined
  }

  private refresh(): void {
    this.lastName = this.terminalName()
    this.onDidChangeTreeDataEmitter.fire()
  }

  getChildren(element?: FollowedRepo): FollowedRepo[] {
    if (element) return []
    const current = this.follower.current
    return current ? [current] : []
  }

  getTreeItem(repo: FollowedRepo): vscode.TreeItem {
    const name = this.terminalName() ?? 'Terminal'
    const repoName = path.basename(repo.root) || repo.root
    const item = new vscode.TreeItem(`${name} → ${repoName}`)
    item.description = repo.openedByAirport ? 'opened by Airport' : 'already open'
    item.iconPath = {
      light: vscode.Uri.joinPath(this.extensionUri, 'resources', 'airport-light.svg'),
      dark: vscode.Uri.joinPath(this.extensionUri, 'resources', 'airport-dark.svg')
    }
    item.tooltip = new vscode.MarkdownString(
      `**${name}**\n\n${repo.root}\n\n` +
        (repo.openedByAirport
          ? 'Opened in Source Control by Airport for this terminal. It closes when you switch to another terminal.'
          : 'This repository was already open in Source Control (e.g. a workspace folder), so Airport leaves it alone.')
    )
    item.command = { command: 'airport.scm.revealTerminal', title: 'Show Terminal' }
    return item
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose()
    this.onDidChangeTreeDataEmitter.dispose()
  }
}
