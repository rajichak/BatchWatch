import { logMessage } from "./log-format.mjs";

export function oracleChecks({ cause, errorLine, retryCount, warnings, jobCounts }) {
  if (cause !== "ORA-12541: Oracle listener unavailable") return [];
  const checks = [
    {
      title: "Check the Oracle connection first",
      detail: "Confirm that the hostname and port in the job configuration point to the intended Oracle listener. Ask the database owner to verify that the listener is running and reachable from the batch environment.",
      evidence: "Log: " + errorLine
    },
    {
      title: "Before retrying, check for partial writes",
      detail: "Wait until the connection works. Then check whether the previous run wrote any data before submitting the same records again. The log does not prove that no rows were written.",
      evidence: retryCount === null ? "" : "The log reports failure after " + retryCount + " retries."
    }
  ];
  const rowWarnings = warnings.filter(line => /^WARN(?:ING)?\s+Record\s+\d+\s+skipped\b/i.test(logMessage(line)));
  if (rowWarnings.length || (jobCounts && Number(jobCounts[2]) > 0)) {
    const missing = rowWarnings.find(line => /\bmissing amount\b/i.test(line));
    const invalid = rowWarnings.find(line => /could not convert string to float/i.test(line));
    const actions = [];
    if (missing) actions.push("Compare the missing amount with the source record; don't substitute a value without verifying it.");
    if (invalid) actions.push("Compare the invalid amount with the source and confirm the expected numeric format.");
    checks.push({
      title: "Review the skipped records separately",
      detail: actions.join(" ") || "Check the validation warnings and correct the source records before including them in a retry.",
      evidence: rowWarnings.join("\n") || "Job counter: " + jobCounts[2] + " skipped."
    });
  }
  return checks;
}
