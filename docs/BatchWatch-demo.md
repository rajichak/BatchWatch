# BatchWatch demo and public post

## Demo

1. Start BatchWatch v0.10 from its app folder with `npm.cmd start`. Open the local address printed in PowerShell.
2. Choose **Database retries failed**, then click **Analyze**.
3. Show **Failed** and **ORA-12541: Oracle listener unavailable** alongside the source log lines.
4. Show **What to check first**. Verify the Oracle connection, check for partial writes before retrying, and review the two skipped records.
5. Capture the result using the built-in synthetic log. The v0.10 test run passed all 136 tests, including 100 randomized log scenarios and verification of the priority order and supporting evidence.

## Demo evidence verified December 19, 2026

```text
Failed | ORA-12541: Oracle listener unavailable
ERROR DB write failed (retry 3/3): ORA-12541: TNS:no listener
ERROR Job FAILED read=4 ok=2 skipped=2
1. Check the Oracle connection first
2. Before retrying, check for partial writes
3. Review the skipped records separately
WARNING Record 2 skipped: missing amount
WARNING Record 3 skipped: could not convert string to float: '12,50O'
```

This is the actual result returned by the locally tested triage engine on the bundled synthetic log.

## Public post draft

I built BatchWatch with Codex to help developers find the first useful check after a batch job fails.

In a synthetic payroll log, three Oracle connection attempts fail and two records are skipped. BatchWatch points to ORA-12541, shows the supporting log lines, and puts the connection check first. It also flags the need to check for partial writes before retrying and shows why the two records were skipped.

BatchWatch v0.10 runs locally and supports Python tracebacks, timestamped job logs, and static previews of supported Python source expressions. All 136 tests passed on GitHub Actions, including 100 reproducible randomized cases. The README includes the commands and sample data to reproduce the demo.

Project: https://github.com/rajichak/BatchWatch

Passing GitHub Actions run: https://github.com/rajichak/BatchWatch/actions/runs/50240693393

