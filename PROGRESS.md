# PROJECT_NAME: Project Board

> Kanban-style progress board. Claude reads this at the start of each session and updates it as
> work is completed. The spec lives in `Planning.md` (source of truth for scope and rules); where
> the Notes & Decisions below amend it, the decision log wins.
>
> **This board is a summary, not the record.** Full decision write-ups and finished history live
> in [`PROGRESS-archive.md`](PROGRESS-archive.md). `node scripts/check-board.mjs` enforces the
> shape (hook and CI). See "How to update this board" at the bottom.

_Last updated: <date>. <Where the project stands, in one line.>_

---

## 📋 Backlog

_Nothing yet._

## 🔨 In Progress

_Nothing yet._

## 📌 Standing facts

_None yet._

## ✅ Done

_Nothing yet._

## 📝 Notes & Decisions

_None yet._

## 🧹 How to update this board

Carried over from battery-passport, where the board re-bloated to 42 KB in a week because prose
rules alone did not hold. `node scripts/check-board.mjs` is the gate; it states every limit in one
place.

- **Done** = one line: title + a short clause + date. Never a paragraph.
- **Notes & Decisions** = the decision, why, and the key identifiers, in one or two sentences. The
  **full write-up goes into `PROGRESS-archive.md` first**: the check fails if a date summarized
  here has no `- **<date> · …**` entry there.
- **Status lives in one place**: the "Last updated" line.
- When a phase finishes, roll its older Done lines and decision summaries into the archive.
- When a ⬜ in `Planning.md` is built, make it ✅ in the same commit.
