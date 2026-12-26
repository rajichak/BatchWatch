# BatchWatch

One-screen batch-job triage for Java logs. Paste one job log or an error code. See the job status, likely cause, supporting line, and a **Verify and fix** checklist. The checklist suggests actions; the app does not change files or rerun jobs. The runnable v0.10 prototype works locally without an API key, database, or npm dependencies.

## Run in Windows PowerShell

Extract the ZIP or clone the public [BatchWatch repository](https://github.com/rajichak/BatchWatch), then open PowerShell inside the `BatchWatch` folder. Use Node.js 22 or newer.

```powershell
$env:PORT = "3001"
npm.cmd test
npm.cmd start
```

Open http://localhost:3001. Stop any older BatchWatch instance on port 3001 first; leave Food Rescue on port 3000. Choose **Recovered retry**, then click **Analyze**. Repeat with **Missing file**, **Timeout**, and **Unknown error**. Stop with Ctrl+C. On macOS or Linux use `npm test` and `npm start`.

## Choose a file

- Choose a UTF-8 .log or .txt for job log analysis; BatchWatch shows the matched line, likely cause, and checks to make. Try examples/python-runtime.log.
- Choose a .py for syntax checking. Python 3 must be installed on the same computer as BatchWatch. Try examples/python-syntax-error.py to see a correction for a missing colon. For the bundled examples/03_error_types.py, BatchWatch also displays a source-based preview of the outcome for each argument. Python uploads are never run.
- Source analysis previews supported straight-line literal expressions and detects some predictable runtime errors, including division by zero, missing dictionary keys, invalid indexes, and incompatible addition. Other runtime behavior requires the actual traceback. Ordinary text without an error or job outcome is Unclear.
- Max input: 48 KB. Files are read into the form and sent to the BatchWatch server only when you click Analyze. Local mode is the default and recommended for files you don't intend to share.

## Database retry demo

Select **Database retries failed**, then **Analyze**, or choose examples/04_batch_job_fails.log. This synthetic sample reports **Failed / ORA-12541: Oracle listener unavailable**, failed retries, and the separate skipped-record warnings. The final failure line confirms the status and does not replace the specific database error. The **What to check first** section orders the relevant actions: verify the Oracle listener, check for partial writes before retrying, and review any skipped records separately. It does not require a database or attempt to connect to one. See [Oracle's ORA-12541 reference](https://docs.oracle.com/en/error-help/db/ora-12541/).

When using your own trusted sample, diagnose its output, not the Python statements that produce it. A program can be syntactically valid and still intentionally exit with an error. No traceback is required when the job logs a handled failure.

## Supported demo inputs

| Input | Outcome | Explanation |
| --- | --- | --- |
| `ERROR java.io.FileNotFoundException: orders.csv` | Failed | Missing input file |
| `ETIMEDOUT` | Failed | Timeout |
| Timeout followed by `INFO JOB billing SUCCEEDED` | Recovered | Shows the error and successful outcome |
| `ERROR VendorException: E-893` | Failed | Unknown cause |
| Informational line without an outcome | Unclear | Requests more context |
| `KeyError: 'amount'` | Failed | Missing dictionary key |
| `IndexError: list index out of range` | Failed | Sequence index out of range |
| `ModuleNotFoundError: No module named 'example'` | Failed | Python import failed |

Run `npm test` to check targeted log and Python source cases plus 100 reproducible randomized log scenarios (seed 417). Python 3 is required for the source checks.

Paste lines in time order from **one job or retry chain**. BatchWatch uses narrow text rules and suggests checks; it does not prove root cause or rerun jobs. It does not save pasted text. Use synthetic or redacted logs, especially in a public demo.

## Build with Codex: submission and engineering evidence

BatchWatch v0.10 is published in the [public GitHub repository](https://github.com/rajichak/BatchWatch). The [Codex evidence pack](docs/evidence-pack.md) documents the eight lifecycle stages, recorded model and reasoning effort, changes, and test evidence. The [GitHub Actions workflow](.github/workflows/test.yml) runs automated tests on pushes and pull requests; the verified evidence pack records 136 passing tests. All example logs are synthetic; do not include real credentials or private logs. The runnable source archive can be extracted and tested using the instructions above.
