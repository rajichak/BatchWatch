# Codex Evidence Pack

Fill this in while doing your own workshop work. Replace the placeholders with the official stage names and the actual model and reasoning-effort settings from each Codex session. If a value was not shown, mark it unknown rather than guessing.

| Stage | What Codex did | Model | Reasoning effort and why | What I reviewed or changed | Evidence link |
| --- | --- | --- | --- | --- | --- |
| Understand | | | | | |
| Stage 2 | | | | | |
| Stage 3 | | | | | |
| Stage 4 | | | | | |
| Stage 5 | | | | | |
| Stage 6 | | | | | |
| Stage 7 | | | | | |
| Automate | | | | | |

Before publishing, check screenshots and links for credentials, private logs, and personal data.

## BatchWatch v0.10 verification

- Codex session, 2026-12-18. Model family GPT-6. Reasoning effort unknown.
- The previous public build had limited traceback classifications. The local v0.10 update added dictionary, index, import, value, recursion, memory and permission error guidance, plus predictions for supported straight-line Python expressions.
- Ran `npm.cmd test` on Windows. The command reported 136 tests passed, zero failed, and zero skipped. This includes 100 randomized log tests using seed 417 and 36 targeted test entries.
- The Python worker compiles source and analyzes supported AST nodes. It never executes the uploaded file.
- Local verification applies to v0.10. The GitHub repository must run its workflow against this revision after publication.
