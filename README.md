# Control Tower

A Claude Code mod: one side panel that shows every Claude Code conversation running on your computer, and keeps each conversation in the right project folder.

## What you get

- **A live board.** Type `/tower`. Each conversation is a small square carrying its name, in one of three columns: waiting for you, working, done. Inside a column the squares keep the order the conversations started in.
- **One conversation, large.** Click a square and it is shown large under the board, with its buttons. With nothing picked, the one that has waited for you longest is shown.
- **What waits for you.** A waiting conversation shows the question it asked, whole, or the command it wants you to approve (keys and tokens masked).
- **Real names.** In the desktop app each card carries the name you see in the sidebar. Elsewhere it is the start of the first message.
- **Project step.** If the project folder has a `PLAN.md`, `TODO.md` or `SPEC.md` with checkboxes, the card shows "Step 3 of 7".
- **Cost and context.** Each card shows an estimated cost at API prices and how full the conversation's context is. `/usage` remains the official number.
- **Hints.** A card warns when context passes 80% (run `/compact`, or `/clear` before a new topic) and when two or more conversations are active in the same folder (give each a git worktree if they edit files).
- **Continue button.** Send "Continue" or a short message to a conversation that is waiting for your reply, without switching to it. It uses Claude Code's own cross-session messaging.
- **Folder routing.** A desktop conversation started with "No folder" lives in a temporary folder that is deleted with it. The mod tells Claude to move real project work to its project folder, or to create `~/Projects/<name>` with a short `CLAUDE.md`, by itself. One-off questions stay where they are.
- **First-run folder setup.** The first time the panel opens it offers to set up project folders. Claude reads the first message of your last 30 conversations, proposes folders for your main topics, and you choose: use them, use them and add your own, name only your own, or keep everything as it is. New conversations are then routed into those folders. Run it again any time with `/tower setup`.
- **Current folder state.** The same setup card has a button that lists the folders your conversations use now: how many conversations each holds, when it was last used, whether it has a `CLAUDE.md`, and how many conversations have no project folder. It is read on your computer and uses no turn.
- **Build guard.** When two conversations work in the same git repository and one runs a build or a push (`docker build`, `docker push`, `git push`, `make image` and similar) within 10 minutes of the other, the second one is stopped and Claude asks you: wait, combine the work and build once, or run anyway (`/tower allow`).
- **Go to a conversation.** In the large card, click the name or the Open button and the desktop app switches to that conversation. No turn is used.
- **Organize button.** Claude looks at all conversations that have no project folder, proposes which project each belongs to, and moves them after your yes.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install control-tower --marketplace hadarco87/control-tower
```

From a shell:

```
claude plugin install control-tower --marketplace hadarco87/control-tower
```

In the desktop app, where `/plugin` does not run: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `hadarco87/control-tower`, then **Add plugin**.

Answer `y` to add the marketplace, then pick the **user** scope so it works in every project. Open a new conversation and type `/tower`.

## Commands

| Command | What it does |
|---|---|
| `/tower` | Open the panel |
| `/tower organize` | Same as the Organize button |
| `/tower setup` | Scan recent conversations and propose project folders |
| `/tower allow` | Allow the next build or push in this conversation for 5 minutes |
| `/tower guard on` / `off` | The build guard (on by default) |
| `/tower auto on` / `off` | Open the panel by itself in every new conversation |
| `/tower routing on` / `off` | Folder routing for "No folder" conversations (on by default) |
| `/tower lang en` / `he` | Panel language: English or Hebrew |
| `/tower rate 3.7 ₪` | Show costs in your currency: units per US dollar, then the symbol |

## Good to know

- **Trust.** A mod is code that runs on your computer with your permissions. It is not sandboxed. Read `hooks/register.tsx` before you install; it is one file.
- **What it stores.** One small status file per conversation, a settings file, your project folder list, and the last build per repository, all in `~/.control-tower/` on your computer. It holds each conversation's folder, its name (or the first line of its first message), and its status. Nothing is sent anywhere.
- **What setup reads.** The first message and folder of up to 30 recent conversations, from `~/.claude/projects` on your computer. They go into the conversation where you pressed the button, and nowhere else. Closed conversations are not moved; they stay in history.
- **The build guard is a seat belt, not a merge tool.** It stops the second build. Combining the work is done by Claude in the conversation, with you approving. It works best when each conversation has its own branch or git worktree.
- **Moves need your approval.** When a conversation moves to a new folder, Claude Code asks you once. A message from another conversation never counts as your approval, so after Organize each conversation asks you in its own window.
- **Routing is guidance.** It is an instruction to Claude, not an enforced rule, so it can occasionally pick wrong or not move.
- **Opening a conversation.** A click hands the desktop app its own link to that conversation (`claude://…`), through your system's `open` command, so the app switches to it in its main window. It works for conversations that run in the desktop app; checked on macOS only. A conversation started before you updated to 0.4 is found by its folder, when it is the only one there. Where no link can be made (a terminal-only conversation, two old conversations in one folder), the card asks Claude to show it instead, which uses one short turn.
- **Where it runs.** Claude Code desktop app (Code tab), terminal and VS Code, on a recent version. Not in WSL sessions, SSH sessions, regular chat or cloud sessions.
- **Usage.** Each message the panel sends to another conversation starts a turn there, which counts toward your usage.

## Remove

```
claude plugin uninstall control-tower
```

Then delete the `~/.control-tower` folder.

## Credit

The idea of a control tower panel for Claude Code comes from a guide by idantech.ai. This mod is an independent implementation.

## License

MIT
