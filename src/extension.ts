import { spawn } from 'child_process'
import * as vscode from 'vscode'
import { TerminalManager } from './terminal-manager'
import { TerminalTreeProvider } from './terminal-tree-provider'
import { TerminalFilesProvider } from './terminal-files-provider'
import { registerFileCommands } from './file-commands'
import { ScmFollower } from './scm-follow'
import { ScmTerminalViewProvider } from './scm-terminal-view'
import { runNewTerminalFlow, pickAgent, getFavoriteAgent } from './new-terminal-flow'
import { AGENTS } from './agents'
import { DUPLICATE_WITH_FAVORITE_PREFIX, FAVORITE_AGENT_CONTEXT, FAVORITE_AGENT_SETTING } from './favorite-agent'
import type { TerminalRecord } from './terminal'

const VIEW_ID = 'airport.terminals'
const FILES_VIEW_ID = 'airport.files'

async function promptRenameTerminal(manager: TerminalManager, terminal: TerminalRecord): Promise<void> {
  const name = await vscode.window.showInputBox({
    title: 'Rename terminal',
    value: terminal.name,
    prompt: 'New name for this terminal'
  })
  if (name === undefined) return
  manager.rename(terminal.id, name)
}

export function activate(context: vscode.ExtensionContext): void {
  const manager = new TerminalManager(context)
  context.subscriptions.push(manager)

  const treeProvider = new TerminalTreeProvider(manager)
  context.subscriptions.push(treeProvider)
  const treeView = vscode.window.createTreeView(VIEW_ID, {
    treeDataProvider: treeProvider,
    showCollapseAll: false,
    dragAndDropController: treeProvider
  })
  context.subscriptions.push(treeView)

  const filesProvider = new TerminalFilesProvider(manager)
  context.subscriptions.push(filesProvider)
  context.subscriptions.push(vscode.window.registerFileDecorationProvider(filesProvider))
  const filesView = vscode.window.createTreeView(FILES_VIEW_ID, {
    treeDataProvider: filesProvider,
    showCollapseAll: true
  })
  context.subscriptions.push(filesView)
  registerFileCommands(context, filesProvider, filesView)
  context.subscriptions.push(
    vscode.commands.registerCommand('airport.filesRefresh', () => filesProvider.refresh())
  )

  const scmFollower = new ScmFollower(manager)
  const scmTerminalView = new ScmTerminalViewProvider(scmFollower, manager, context.extensionUri)
  context.subscriptions.push(
    scmFollower,
    scmTerminalView,
    vscode.window.registerTreeDataProvider('airport.scmTerminal', scmTerminalView),
    vscode.commands.registerCommand('airport.scm.show', () => scmFollower.showInSourceControl()),
    // Clicked from the ✈ marker in Source Control: jump to the terminal that
    // repo belongs to.
    vscode.commands.registerCommand('airport.scm.revealTerminal', async () => {
      const id = scmFollower.current?.terminalId ?? manager.getActiveId()
      const terminal = id ? manager.list().find((t) => t.id === id) : undefined
      if (!terminal) return
      // Switch the sidebar from Source Control to Airport with the terminal
      // selected, then bring the terminal itself forward (and focus it).
      try {
        await treeView.reveal(terminal, { select: true, focus: false })
      } catch {
        await vscode.commands.executeCommand(`${VIEW_ID}.focus`)
      }
      manager.setActive(terminal.id)
    })
  )

  const updateHasActiveTerminalContext = (): void => {
    void vscode.commands.executeCommand('setContext', 'airport.hasActiveTerminal', manager.getActiveId() !== null)
  }
  context.subscriptions.push(manager.onDidChange(updateHasActiveTerminalContext))
  updateHasActiveTerminalContext()

  const updateNotificationsEnabledContext = (): void => {
    void vscode.commands.executeCommand('setContext', 'airport.notificationsEnabled', manager.notificationsOn)
  }
  context.subscriptions.push(manager.onDidChange(updateNotificationsEnabledContext))
  updateNotificationsEnabledContext()

  const updateOsNotificationsEnabledContext = (): void => {
    void vscode.commands.executeCommand('setContext', 'airport.osNotificationsEnabled', manager.osNotificationsOn)
  }
  context.subscriptions.push(manager.onDidChange(updateOsNotificationsEnabledContext))
  updateOsNotificationsEnabledContext()

  // Drives which "Duplicate Terminal with <agent> ★" context-menu item is visible.
  const updateFavoriteAgentContext = (): void => {
    void vscode.commands.executeCommand('setContext', FAVORITE_AGENT_CONTEXT, getFavoriteAgent() ?? '')
  }
  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration(`airport.${FAVORITE_AGENT_SETTING}`)) updateFavoriteAgentContext()
    })
  )
  updateFavoriteAgentContext()

  const updateBadge = (): void => {
    const count = manager.needsYouCount()
    treeView.badge =
      count > 0 ? { value: count, tooltip: `${count} terminal${count === 1 ? '' : 's'} need${count === 1 ? 's' : ''} you` } : undefined
  }
  context.subscriptions.push(manager.onDidChange(updateBadge))
  updateBadge()

  context.subscriptions.push(
    vscode.commands.registerCommand('airport.newTerminal', async () => {
      const choice = await runNewTerminalFlow()
      if (!choice) return
      manager.create(choice.folder, choice.agentId, choice.shellPath)
    }),

    vscode.commands.registerCommand('airport.selectTerminal', (terminal: TerminalRecord) => {
      manager.setActive(terminal.id, true)
    }),

    vscode.commands.registerCommand('airport.closeTerminal', (terminal: TerminalRecord) => {
      manager.close(terminal.id)
    }),

    vscode.commands.registerCommand('airport.duplicateTerminal', (terminal: TerminalRecord) => {
      manager.create(terminal.folder, terminal.agentId, terminal.shellPath)
    }),

    vscode.commands.registerCommand('airport.duplicateTerminalWithAgent', async (terminal: TerminalRecord) => {
      const agentId = await pickAgent('Airport: Duplicate terminal — pick an agent')
      if (!agentId) return
      manager.create(terminal.folder, agentId, terminal.shellPath)
    }),

    // One command per agent so the menu label can name the favourite
    // ("Duplicate Terminal with Claude ★"); only the favourite's is shown.
    ...AGENTS.map((agent) =>
      vscode.commands.registerCommand(`${DUPLICATE_WITH_FAVORITE_PREFIX}${agent.id}`, (terminal: TerminalRecord) => {
        manager.create(terminal.folder, agent.id, terminal.shellPath)
      })
    ),

    vscode.commands.registerCommand('airport.viewFolder', (terminal: TerminalRecord) => {
      // revealFileInOS opens the folder's *parent* with the item selected
      // rather than opening the folder's contents, so the OS file manager
      // is launched directly on the terminal folder instead.
      switch (process.platform) {
        case 'win32':
          spawn('explorer.exe', [terminal.folder], { detached: true, stdio: 'ignore' }).unref()
          break
        case 'darwin':
          spawn('open', [terminal.folder], { detached: true, stdio: 'ignore' }).unref()
          break
        default:
          spawn('xdg-open', [terminal.folder], { detached: true, stdio: 'ignore' }).unref()
      }
    }),

    vscode.commands.registerCommand('airport.renameTerminal', async (arg?: TerminalRecord) => {
      // Invoked either from the context menu (with the clicked terminal) or
      // via the F2 keybinding (with no argument) while the Terminals view
      // itself has focus, which falls back to its current selection.
      const terminal = arg ?? treeView.selection[0]
      if (!terminal) return
      await promptRenameTerminal(manager, terminal)
    }),

    vscode.commands.registerCommand('airport.turnOffNotifications', () => {
      manager.toggleNotifications()
      vscode.window.setStatusBarMessage(
        `Airport notifications ${manager.notificationsOn ? 'enabled' : 'disabled'}`,
        3000
      )
    }),

    vscode.commands.registerCommand('airport.turnOnNotifications', () => {
      manager.toggleNotifications()
      vscode.window.setStatusBarMessage(
        `Airport notifications ${manager.notificationsOn ? 'enabled' : 'disabled'}`,
        3000
      )
    }),

    vscode.commands.registerCommand('airport.turnOffOsNotifications', () => {
      manager.toggleOsNotifications()
      vscode.window.setStatusBarMessage(
        `Airport OS notifications ${manager.osNotificationsOn ? 'enabled' : 'disabled'}`,
        3000
      )
    }),

    vscode.commands.registerCommand('airport.turnOnOsNotifications', () => {
      manager.toggleOsNotifications()
      vscode.window.setStatusBarMessage(
        `Airport OS notifications ${manager.osNotificationsOn ? 'enabled' : 'disabled'}`,
        3000
      )
    }),

    vscode.commands.registerCommand('airport.resumeTerminals', () => manager.resume()),
    vscode.commands.registerCommand('airport.discardResume', () => manager.discardResume())
  )

  if (manager.resumeCount > 0) {
    void manager.offerResume()
  }
}

export function deactivate(): void {
  // TerminalManager (and everything it owns) is disposed via
  // context.subscriptions — nothing else to tear down here.
}
