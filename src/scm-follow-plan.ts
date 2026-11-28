/**
 * Pure decision logic for following the active terminal's repo in VS Code's
 * built-in Source Control view. Kept free of `vscode` so it can be unit
 * tested; `scm-follow.ts` executes the plan.
 *
 * All roots are normalized keys (see `normalizePath`) so Windows case and
 * slash differences between git's output and VS Code's URIs never matter.
 */
export interface ScmFollowState {
  /** Repo root the active terminal is in, or null (no terminal, not a repo, or following is off). */
  targetRoot: string | null
  /** Repo root Airport itself opened and is therefore allowed to close, or null. */
  ownedRoot: string | null
  /** Roots the built-in git extension currently has open. */
  openRoots: ReadonlySet<string>
}

export interface ScmFollowPlan {
  /** Root to open in the built-in git extension, if any. */
  open: string | null
  /** Root to close, if any. Only ever a root Airport opened itself. */
  close: string | null
  /** What `ownedRoot` becomes once the plan has run. */
  nextOwned: string | null
}

export function planScmFollow({ targetRoot, ownedRoot, openRoots }: ScmFollowState): ScmFollowPlan {
  // Owned repo no longer open (the user closed it themselves): forget it,
  // never try to close something that isn't there.
  const owned = ownedRoot !== null && openRoots.has(ownedRoot) ? ownedRoot : null

  // Still on the repo we opened (e.g. two terminals in the same repo): no-op,
  // so switching between them never flickers the Source Control view.
  if (targetRoot !== null && targetRoot === owned) return { open: null, close: null, nextOwned: owned }

  const close = owned
  if (targetRoot === null) return { open: null, close, nextOwned: null }

  // Already open but not by us — a workspace folder's repo, or one the user
  // opened by hand. Use it as-is and never take ownership, so it is never closed.
  if (openRoots.has(targetRoot)) return { open: null, close, nextOwned: null }

  return { open: targetRoot, close, nextOwned: targetRoot }
}
