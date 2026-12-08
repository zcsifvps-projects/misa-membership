# Archive

Working notes from the rebuild after the original server was lost. They are kept for reference only and
may be out of date: the code, `README.md` and `docs/SECURITY.md` are the source of truth.

- `history/`: handoff and memory files from earlier chats, the recovery files (`RECOVERY_*`), demo script, UX notes.
  Personal e-mail addresses were removed; real member data must never be added here.
- `patches/`: the `step1` to `step13` Python patch scripts that were applied to rebuild the code, in order.
  They target the OLD single-folder layout (`src/`, `server/`) and will not apply to the current layout.
