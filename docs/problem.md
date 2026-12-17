# Understand: BatchWatch

Reading a failed Java job log line by line makes it harder to distinguish a failed job from a recovered retry and to decide the next check. BatchWatch turns one job log or error code into an evidence-backed triage card without using a model or storing the log.

## Acceptance criteria

- A FileNotFoundException shows Failed / Missing input file and preserves the actual line.
- An ETIMEDOUT with no recovery shows Failed / Timeout.
- A timeout followed by an explicit successful retry shows Recovered and preserves both lines.
- An unrecognized error shows Failed / Unknown cause; a log without an outcome shows Unclear.
- Each result includes a short, status-specific checklist without claiming to auto-fix the issue.
- The app runs locally with synthetic data, requires no key, and accepts no more than 48 KiB of UTF-8 input. The optional Python mode checks syntax without executing submitted code.
