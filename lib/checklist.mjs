const checklists = {
  pythonSource: [
    "For a syntax check, choose Python source.",
    "For a job diagnosis, run your own trusted job, then paste or select its console output. BatchWatch never runs the uploaded program."
  ],
  oracleListener: [
    "Verify the host and port in the Oracle connection settings match the intended listener.",
    "If you administer the database, check listener status there. Otherwise, ask the database owner to verify it.",
    "Before retrying, confirm the listener is reachable from the batch environment and check whether the previous run wrote partial data."
  ],
  missingColon: [
    "Open the Python file and check the line number in the traceback.",
    "Put a colon at the end of the function or block header, before any inline comment.",
    "Analyze the corrected .py file again."
  ],
  zeroDivision: [
    "Verify: Use the traceback to find which denominator evaluated to zero.",
    "Fix: Handle the empty or zero-input case explicitly, rather than silently changing the value.",
    "Confirm: Test with both zero and a normal denominator."
  ],
  undefinedName: [
    "Verify: Check the name and line named in the traceback.",
    "Fix: Correct the name, add the proper import, or initialize it on every path before use.",
    "Confirm: Test the path that failed."
  ],
  unexpectedType: [
    "Verify: Check the types named in the traceback and what the operation expects.",
    "Fix: Validate or convert the input at the boundary after confirming the intended format.",
    "Confirm: Test with both a valid value and the value that failed."
  ],
  missing: [
    "Verify: Check the exact file and configured path from the log. If the path is relative, check the job's working directory.",
    "Fix: Restore the expected input or correct the path. Confirm the account running the job can read the file.",
    "Confirm: Rerun with a known-good sample only after checking the previous run did not produce partial output."
  ],
  timeout: [
    "Verify: Find the step that timed out. Compare its elapsed time with the configured limit, and check whether the task or dependency ever returned.",
    "Fix: Resolve the slow or stuck step first. For an async task, check that the worker completes with a result or an error. Increase the timeout only if the measured runtime is expected.",
    "Confirm: Test with one sample job. Before retrying a real job, check whether it may already have written partial output."
  ],
  recovered: [
    "Verify: Check that the successful retry belongs to the same job or run ID.",
    "Confirm: Check that the expected output exists and that repeated attempts did not create duplicate records.",
    "Next: If those checks pass, don't rerun just because the earlier attempt failed."
  ],
  unknown: [
    "Verify: Find the first error or exception for the same job and include the lines immediately before it.",
    "Narrow it down: Look for the job step, exception type, error code, and time. Remove sensitive data before sharing the excerpt.",
    "Next: Avoid changing settings or rerunning until you know whether the failed step wrote any output."
  ],
  unclear: [
    "Verify: Make sure the excerpt includes the job's last attempt and its final status.",
    "Next: Paste more lines from that same job, including its first error if present."
  ],
  succeeded: [
    "Confirm: Check that the expected output exists and matches what the job was supposed to produce.",
    "Next: No fix is suggested from this log."
  ]
};

export function withChecklist(result) {
  if (result.checklist) return result;
  const key = result.inputHint === "python-source" ? "pythonSource"
    : result.status === "Recovered" ? "recovered"
    : result.status === "Succeeded" ? "succeeded"
    : result.status === "Unclear" ? "unclear"
    : result.cause === "Missing input file" ? "missing"
    : result.cause === "Timeout" ? "timeout"
    : result.cause === "ORA-12541: Oracle listener unavailable" ? "oracleListener"
    : result.cause === "Python syntax error: missing colon" ? "missingColon"
    : result.cause === "Division by zero" ? "zeroDivision"
    : result.cause === "Undefined Python name" ? "undefinedName"
    : result.cause === "Unexpected Python value type" ? "unexpectedType"
    : "unknown";
  return { ...result, checklist: [...checklists[key]] };
}
