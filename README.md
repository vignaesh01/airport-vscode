<div align="center">

<img src="resources/icon.png" width="112" alt="Airport icon">

# Airport

**Air traffic control for your AI coding agents.**

Run Claude Code, Codex, Devin, Antigravity and plain shells side by side in VS Code's own terminals,
across as many projects as you like in one window, and see at a glance which one needs you.

[![Install from the VS Code Marketplace](https://img.shields.io/badge/VS%20Code-Install%20Airport-007ACC?logo=visualstudiocode&logoColor=white)](https://marketplace.visualstudio.com/items?itemName=VignaeshRamA.airport)
[![VS Code 1.93+](https://img.shields.io/badge/VS%20Code-1.93%2B-blue)](https://code.visualstudio.com/)
[![License: BSD-3-Clause](https://img.shields.io/badge/license-BSD--3--Clause-green)](LICENSE.txt)

</div>

![Claude Code, Codex and a shell side by side in the Airport sidebar: Claude and Codex each work on a question and answer it, and the shell's red bell shows it is waiting on a prompt](media/hero.gif)

## Why Airport?

Once you have more than one agent running, the terminal tabs stop telling you anything useful:

- **Who's waiting on you?** You alt-tab through every terminal to find the one that has been
  sitting on a permission prompt for five minutes.
- **What is it working on?** Each agent runs in a different folder, and your file explorer and
  Source Control only know about the workspace.
- **Where was I?** Reload the window and your carefully arranged agents are gone.

Airport puts every agent terminal in one sidebar with a live status light, and makes the Files and
Source Control views follow whichever terminal you pick.

## Features

### 🚦 See who needs you at a glance

Every terminal gets a status light. A red bell means an agent is blocked on a question, so you only
switch to the terminals that actually need you.

<img src="media/sidebar-overview.png" width="560" alt="The Airport Terminals list with three terminals: one done, one needing input, one working">

| | Status | Meaning |
|---|---|---|
| <img src="media/icon-needs-you.png" width="16" alt="Red bell icon"> | **Needs you** | The agent is blocked on a question or a permission prompt |
| <img src="media/icon-working.png" width="16" alt="Yellow sync icon"> | **Working** | The agent is thinking or running a tool |
| <img src="media/icon-done.png" width="16" alt="Green check icon"> | **Done** | The agent finished its turn and is idle |

When a terminal needs you or finishes, Airport tells you even if you're in another window:

- **OS notifications** are on by default.
- **In-window VS Code notifications** are off by default.

Toggle either from the Terminals view's **···** menu or the Command Palette (**Airport: Turn On/Off
OS Notifications** and **Airport: Turn On/Off Notifications**). Your choice is remembered across
windows and workspaces.

<img src="media/notification-toggles.png" width="560" alt="The Terminals view's ··· menu with Turn Off OS Notifications and Turn On Notifications">

<img src="media/notification.png" width="480" alt="An in-window VS Code notification: Task completed: release-checks, with a Go to terminal button">

### 🤖 Any agent, one click

Click **+**, pick a folder, a shell and an agent: Claude Code, Codex, Antigravity, Devin, or a plain
shell. Each one runs in a real VS Code terminal, opened in the editor area so it gets the full
width.

![Clicking + in the Terminals view, then picking a folder, a shell and an agent; the new terminal opens in the editor](media/new-terminal-picker.gif)

**Favourite agent:** click ☆ next to an agent in the picker. It moves to the top and is
preselected, so Enter picks it. The terminal right-click menu also gains **Duplicate Terminal with
⟨agent⟩ ★**. Click ★ again to clear it, or set it under **Settings → Airport → Favorite Agent**.

![Clicking the star next to Codex in the agent picker: Codex moves to the top, marked as the favourite](media/favourite-agent-picker.gif)

### 📁 Files that follow the terminal

The **Files** view always shows the folder of the selected terminal, without adding it to your
workspace. One VS Code window can host agents working in many different projects.

<img src="media/files-view.gif" width="420" alt="Selecting different terminals in the Airport sidebar; the Files view below switches to each terminal's folder">

### 🌿 Git that follows the terminal

Select a terminal and Airport opens its repository in VS Code's own **Source Control** view, even
when the folder isn't part of your workspace. You get all of built-in Git: commit, stage and
unstage, push, pull, fetch, merge, stash, diffs and file status. Switch terminals and Airport swaps
in that terminal's repository.

<img src="media/source-control-follow.gif" width="420" alt="Source Control starts empty; selecting a terminal adds its repository, and selecting another terminal swaps to that repository">

- An **Airport** section in Source Control shows which terminal's repository is open, for example
  `fix-cart-totals → checkout-service (opened by Airport)`. Click it to jump back to the terminal.
- The repository's own row gets the ✈ Airport icon, which shows on hover like other row icons.
- Your workspace folders' repositories are never closed by Airport.
- The source-control icon in the Files view title (**Airport: Show Terminal's Repository in Source
  Control**) takes you there directly.
- Turn it off with **Settings → Airport → Git: Follow Terminal**.

### 🧰 Handy terminal actions

Right-click a terminal for **Duplicate Terminal**, **Duplicate Terminal with ⟨favourite⟩ ★**,
**Duplicate Terminal with Another AI Agent**, **Rename** (or press **F2**), **Open Folder in File
Explorer** and **Close**.

<img src="media/terminal-context-menu.png" width="560" alt="The terminal right-click menu with Duplicate Terminal, Duplicate Terminal with Codex ★, Duplicate Terminal with Another AI Agent, Rename Terminal, Open Folder in File Explorer and Close Terminal">

### 🔁 Pick up where you left off

Reopen the window and Airport offers to resume your terminals. Each agent resumes its own session
where it supports one: Claude, Codex, Devin and Antigravity reopen the conversation you left.

## Getting started

1. Install Airport and click the **✈ Airport** icon in the Activity Bar.
2. Click **+** in the Terminals view and pick a folder, a shell and an agent.
3. Work as usual. Airport watches each terminal's output in the background and updates its status.
4. Click any terminal in the sidebar to jump to it. Its files and repository follow.

## Settings

| Setting | Default | What it does |
|---|---|---|
| `airport.favoriteAgent` | None | Agent shown first and preselected in the picker, and offered as **Duplicate Terminal with ⟨agent⟩ ★** |
| `airport.git.followTerminal` | On | Open the selected terminal's repository in Source Control, and close it when you switch terminals |

The notification toggles live in the Terminals view's **···** menu.

## Requirements

- VS Code 1.93 or newer.
- A shell with [shell integration](https://code.visualstudio.com/docs/terminal/shell-integration)
  support: bash, zsh, fish, pwsh and cmd all work. If shell integration doesn't activate for your
  shell, the terminal still runs, it just won't show a status light.
- The agents you want to run (Claude Code, Codex and so on) installed and working from your regular
  terminal.

## Known limitations

- No diff viewer of its own: diffs and every other git operation happen in VS Code's Source Control
  view, which Airport points at the selected terminal's repository. This needs VS Code's built-in
  Git extension.
- Each repository Airport closes when you switch terminals is added to built-in Git's **Reopen
  Closed Repositories** list. That's harmless; Airport reopens it when you select its terminal
  again.
- A terminal's VS Code tab name can't be changed after it's created, due to a VS Code API
  limitation. Renaming a terminal in the sidebar works, it just doesn't rename the tab.
- After reloading the window, resumed terminals won't show a status until they produce new output.
- In VS Code for the Web, selecting a terminal can put the previously selected terminal in the
  editor and the one you picked in the panel. Remote-SSH, WSL and Codespaces windows may be
  affected too.

## About

Airport is a VS Code port of the [Airport desktop app](https://github.com/vignaesh01/airport),
rebuilt to run entirely inside VS Code's own terminals instead of a separate Electron window, so
there's nothing to install beyond the extension itself.
