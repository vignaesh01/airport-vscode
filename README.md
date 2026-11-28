# ✈️ Airport

Run Claude Code, Codex, Devin, Antigravity and other AI coding agents side by side — in VS Code's own
terminals, across multiple workspaces in a single window — and see at a glance which ones need you.

![Airport: multiple AI agent terminals running side by side, with the sidebar showing which one needs you](media/hero.gif)

If you juggle several AI agent terminals at once, you know the problems:

- **They're all just terminal tabs.** You end up alt-tabbing between them to check whether one is
  still thinking or has been sitting idle waiting for an answer for the last five minutes.
- **You can't tell what an agent is touching.** Once you're in a terminal, there's no easy way to
  see which files it's actually working on — just a separate file explorer or `cd` history to
  piece it together.

Airport fixes both: a sidebar tracks every terminal's status so you only switch to the ones that
need you, and a Files view always shows the workspace the selected terminal's agent is operating
on.

## What it does

- **A dedicated sidebar** lists all your agent terminals in one place, each with a live status
  light.
- **Start any agent** — Claude Code, Codex, Antigravity, Devin, or a plain shell — in one click,
  each running in a real VS Code terminal.
- **Know who needs you** without checking every tab: terminals are color-coded so a blocked one
  stands out immediately.
- **Browse each terminal's files** in a lightweight panel that follows whichever terminal is
  selected, without touching your workspace folders — letting you open multiple workspaces inside
  a single VS Code window.
- **Pick up where you left off** — Airport offers to resume your previous terminals the next time
  you open the workspace.

![The Airport sidebar listing several agent terminals with status lights, and the Files view below it](media/sidebar-overview.png)

## Terminal Status

| | Status | Meaning |
|---|---|---|
| <img src="media/icon-needs-you.png" width="16" alt="Bell icon, colored red"> | **Needs you** | The agent is blocked on a question or a permission prompt |
| <img src="media/icon-working.png" width="16" alt="Sync icon, colored yellow"> | **Working** | The agent is thinking or running a tool |
| <img src="media/icon-done.png" width="16" alt="Check mark icon, colored green"> | **Done** | The agent finished its turn and is idle |


## Getting started

1. Install the extension and open the **Airport** icon in the Activity Bar.
2. Click **+** in the Terminals view and pick an agent to start.

   ![Clicking + in the Terminals view and picking an agent from the quick-pick](media/new-terminal-picker.gif)
3. Work as usual in the terminal that opens — Airport watches its output in the background and
   updates the status for you.
4. Click any terminal in the sidebar to jump straight to it, or use the **Files** view
   underneath to browse its folder without leaving the sidebar.

   ![The Files view showing a terminal's folder contents](media/files-view.gif)
5. Right-click a terminal for more actions: **Duplicate Terminal**, **Duplicate Terminal with
   ⟨your favourite⟩ ★**, **Duplicate Terminal with Another AI Agent** (pick a different agent to
   run in the copy), **Rename**, **Open Folder in File Explorer**, and **Close**.

   ![Right-clicking a terminal to show Duplicate Terminal, Duplicate Terminal with your favourite agent, Duplicate Terminal with Another AI Agent, Rename, Open Folder in File Explorer, and Close](media/terminal-context-menu.png)

**Favourite agent:** click the ☆ next to any agent in the agent picker to make it your favourite.
It moves to the top of the picker and is preselected, so Enter picks it, and the terminal
right-click menu gains **Duplicate Terminal with ⟨agent⟩ ★**. Click the ★ again to clear it, or
change it under **Settings → Airport → Favorite Agent** (`airport.favoriteAgent`).

![Clicking the star next to an agent in the picker to make it the favourite, which moves it to the top of the list](media/favourite-agent-picker.gif)

When a terminal needs you or finishes a task, Airport sends an OS notification (on by default).
In-window VS Code notifications are off by default. Toggle either one from the Terminals view's
**···** menu or the Command Palette (**Airport: Turn On/Off OS Notifications** and **Airport: Turn
On/Off Notifications**). Your choice is remembered across windows and workspaces.

![The Terminals view's ··· menu with the Turn Off OS Notifications and Turn On Notifications toggles](media/notification-toggles.png)

![A notification telling you a terminal needs your attention](media/notification.png)

**Git:** when you select a terminal, Airport opens its git repository in VS Code's own **Source
Control** view, even when the terminal's folder isn't a workspace folder. So you get all of
built-in Git there: commit, stage and unstage, push, pull, fetch, merge, stash, diffs and file
status. Switch to another terminal and Airport swaps in that terminal's repository.

![Selecting a terminal in the Airport sidebar opens its repository in Source Control, with the Airport section naming the terminal, and switching terminals swaps the repository](media/source-control-follow.gif)

- An **Airport** section in the Source Control view always shows which terminal's repository is
  there, for example `claude-api → my-repo (opened by Airport)`. Click it to jump back to the
  terminal. The repository's own row also gets the ✈ Airport icon, which, like other row icons,
  shows on hover.
- Your workspace folders' repositories are never closed by Airport.
- Click the source-control icon in the Files view title (**Airport: Show Terminal's Repository in
  Source Control**) to go there directly.
- Turn this off with **Settings → Airport → Git: Follow Terminal** (`airport.git.followTerminal`).

## Requirements

- VS Code 1.93 or newer.
- A shell with [shell integration](https://code.visualstudio.com/docs/terminal/shell-integration)
  support — bash, zsh, fish, pwsh, and cmd all work. If shell integration doesn't activate for your
  shell, the terminal still runs, it just won't show a status light.
- The AI coding agent(s) you want to run (Claude Code, Codex, etc.) already installed and working
  from your regular terminal.

## Known limitations

- No built-in diff viewer of its own: diffs and every other git operation happen in VS Code's
  Source Control view, which Airport points at the selected terminal's repository. This needs
  VS Code's built-in Git extension to be enabled.
- Each repository Airport closes when you switch terminals is added to built-in Git's
  **Reopen Closed Repositories** list. That's harmless; Airport reopens it whenever you select its
  terminal again.
- A terminal's VS Code tab name can't be changed after it's created, due to a VS Code API
  limitation; renaming a terminal in the sidebar keeps working, it just doesn't rename the
  underlying tab.
- After reloading the window, resumed terminals won't show a status until they produce new output.

## About

Airport is a VS Code port of the [Airport desktop app](https://github.com/vignaesh01/airport),
rebuilt to run entirely inside VS Code's own terminals instead of a separate Electron window — so
there's nothing to install beyond the extension itself, and it works the same over SSH, WSL, and
GitHub Codespaces.
