import { existsSync, readdirSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

function hasSession(dir: string): boolean {
  try {
    return readdirSync(dir).some((f) => f.endsWith('.jsonl'))
  } catch {
    return false
  }
}

/**
 * Devin CLI drops a `<session-id>.lock` (ids look like `brisk-otter`) in its
 * data dir's `session_locks` folder when a session starts. Windows keeps that
 * dir under %APPDATA%; elsewhere it follows XDG data home.
 */
function detectDevinSession(since: number, claimed: ReadonlySet<string>): string | undefined {
  const dirs = [
    process.env.APPDATA && join(process.env.APPDATA, 'Devin', 'cli', 'session_locks'),
    join(process.env.XDG_DATA_HOME ?? join(homedir(), '.local', 'share'), 'devin', 'cli', 'session_locks')
  ].filter((d): d is string => !!d)
  for (const dir of dirs) {
    try {
      const fresh = readdirSync(dir)
        .filter((f) => f.endsWith('.lock'))
        .map((f) => ({ id: f.slice(0, -5), born: statSync(join(dir, f)).birthtimeMs }))
        .filter((c) => c.born >= since - 1000 && !claimed.has(c.id))
        .sort((a, b) => a.born - b.born)
      if (fresh[0]) return fresh[0].id
    } catch {
      // dir doesn't exist on this platform — try the next one
    }
  }
  return undefined
}

/** Antigravity CLI keeps one `<conversation-id>.db` per conversation here. */
function detectAntigravityConversation(since: number, claimed: ReadonlySet<string>): string | undefined {
  const dir = join(homedir(), '.gemini', 'antigravity-cli', 'conversations')
  try {
    const fresh = readdirSync(dir)
      .filter((f) => f.endsWith('.db'))
      .map((f) => ({ id: f.slice(0, -3), born: statSync(join(dir, f)).birthtimeMs }))
      .filter((c) => c.born >= since - 1000 && !claimed.has(c.id))
      .sort((a, b) => a.born - b.born)
    return fresh[0]?.id
  } catch {
    return undefined
  }
}

/**
 * Codex writes each session to
 * `$CODEX_HOME/sessions/YYYY/MM/DD/rollout-<timestamp>-<uuid>.jsonl`
 * (CODEX_HOME defaults to ~/.codex). The uuid is what `codex resume` takes.
 */
function detectCodexSession(since: number, claimed: ReadonlySet<string>): string | undefined {
  const root = join(process.env.CODEX_HOME || join(homedir(), '.codex'), 'sessions')
  const pad = (n: number) => String(n).padStart(2, '0')
  // Look in the day folders for when the watch started and now, in both local
  // time and UTC, so a session started around midnight is still found.
  const dirs = new Set<string>()
  for (const t of [since, Date.now()]) {
    const d = new Date(t)
    dirs.add(join(root, String(d.getFullYear()), pad(d.getMonth() + 1), pad(d.getDate())))
    dirs.add(join(root, String(d.getUTCFullYear()), pad(d.getUTCMonth() + 1), pad(d.getUTCDate())))
  }
  const fresh: { id: string; born: number }[] = []
  for (const dir of dirs) {
    try {
      for (const f of readdirSync(dir)) {
        const m = /^rollout-.*-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.jsonl$/i.exec(f)
        if (!m || claimed.has(m[1])) continue
        const born = statSync(join(dir, f)).birthtimeMs
        if (born >= since - 1000) fresh.push({ id: m[1], born })
      }
    } catch {
      // day folder doesn't exist yet
    }
  }
  return fresh.sort((a, b) => a.born - b.born)[0]?.id
}

export interface AgentDefinition {
  id: string
  label: string
  /** Becomes the command sent to the terminal via `sendText`. Undefined = plain shell, no command. */
  command?: string
  /**
   * Command used when re-opening a terminal after a window reload, so the
   * agent continues its previous conversation. `sessionId` is the terminal's
   * stable id. Undefined = no known resume support; `command` is used instead.
   */
  resumeCommand?: (sessionId: string, pinned: boolean, folder: string, detectedSessionId?: string) => string
  /**
   * For agents that pick their own session id: looks for the session created
   * since `since` (epoch ms) that isn't in `claimed`, so it can be stored on the
   * record and resumed precisely later. Returns undefined until it shows up.
   */
  detectSessionId?: (since: number, claimed: ReadonlySet<string>) => string | undefined
  /** Command for a brand-new terminal when the agent can be pinned to a session id up front. */
  startCommand?: (sessionId: string) => string
  /**
   * Matches this agent's own printed rename confirmation, for agents that
   * don't set the terminal title via an OSC escape sequence (unlike Claude
   * Code, whose title change is caught directly). Capture group 1 must be
   * the new name.
   */
  renameConfirmationPattern?: RegExp
}

export const AGENTS: AgentDefinition[] = [
  {
    id: 'claude',
    label: 'Claude',
    command: 'claude',
    startCommand: (id) => `claude --session-id ${id}`,
    resumeCommand: (id, pinned, folder) => {
      // Claude stores sessions in ~/.claude/projects/<cwd with non-alphanumerics as '-'>/<id>.jsonl.
      // Resuming a session that doesn't exist just errors, so fall back to a fresh start.
      const dir = join(homedir(), '.claude', 'projects', folder.replace(/[^a-zA-Z0-9]/g, '-'))
      if (pinned && existsSync(join(dir, `${id}.jsonl`))) return `claude --resume ${id}`
      if (!pinned && hasSession(dir)) return 'claude --continue'
      return pinned ? `claude --session-id ${id}` : 'claude'
    }
  },
  {
    id: 'codex',
    label: 'Codex',
    command: 'codex',
    detectSessionId: detectCodexSession,
    // Each terminal resumes its own session; `--last` would send every Codex
    // terminal from the same folder to the same session (issue #15).
    resumeCommand: (_id, _pinned, _folder, found) => (found ? `codex resume ${found}` : 'codex resume --last')
  },
  {
    id: 'antigravity',
    label: 'Antigravity',
    command: 'agy',
    renameConfirmationPattern: /Conversation renamed to:\s*(.+)/,
    detectSessionId: detectAntigravityConversation,
    resumeCommand: (_id, _pinned, _folder, found) => (found ? `agy --conversation ${found}` : 'agy --continue')
  },
  { id: 'devin', label: 'Devin', command: 'devin', detectSessionId: detectDevinSession,
    resumeCommand: (_id, _pinned, _folder, found) => (found ? `devin --resume ${found}` : 'devin --continue')
  },
  { id: 'shell', label: 'Shell' }
]
