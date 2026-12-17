import { withChecklist } from "./checklist.mjs";
import { oracleChecks } from "./priority-checks.mjs";

const rules = [
  {
    matches: /\bORA-12541\b/i,
    cause: "ORA-12541: Oracle listener unavailable",
    next: "Check the configured Oracle host and port and confirm a listener is running at that address."
  },
  {
    matches: /\bSyntaxError:\s*expected\s*['"]:\s*['"]/i,
    cause: "Python syntax error: missing colon",
    next: "Add a colon (:) at the end of the header Python pointed to, before any comment. Choose the .py file to see a suggested line."
  },
  {
    matches: /\bZeroDivisionError\b/i,
    cause: "Division by zero",
    next: "Find the denominator in the traceback and decide what the job should do when it is zero."
  },
  {
    matches: /\b(?:UnboundLocalError|NameError)\b/i,
    cause: "Undefined Python name",
    next: "Check the spelling and whether the name was defined or imported before this line."
  },
  {
    matches: /\bTypeError\b/i,
    cause: "Unexpected Python value type",
    next: "Check the traceback for the expected type and inspect the values passed to that operation."
  },
  {
    matches: /FileNotFoundException|NoSuchFileException|FileNotFoundError|\b(?:FILE_NOT_FOUND|INPUT_NOT_FOUND)\b/i,
    cause: "Missing input file",
    next: "Check that the input file exists at the configured path and that the batch runner can read it."
  },
  {
    matches: /(?:TimeoutException|SocketTimeoutException|TimeoutError)|\b(?:ETIMEDOUT|JOB_TIMEOUT|TIMEOUT)\b|\btimed out\b/i,
    cause: "Timeout",
    next: "Check the step duration and any slow dependency before changing the timeout or retrying."
  }
];
const success = /\b(?:JOB(?:\s+(?:[\w.-]+|#[\d]+))?|(?:JOB\s+)?RETRY(?:\s+#?\d+)?)\s+(?:SUCCEEDED|SUCCESS|COMPLETED)\s*[.!]?\s*$/i;
const failure = /\b(?:ERROR|FAILED|FAILURE|FATAL|CRITICAL)\b|(?:Exception|Error):/i;
const logPrefix = /^(?:\[[^\]]+\]\s*)?(?:TRACE|DEBUG|INFO|WARN(?:ING)?|ERROR|FATAL|CRITICAL)\b/i;
const summaryFailure = /^(?:(?:ERROR|FATAL|CRITICAL)\s+)?(?:JOB|STEP)\b(?:\s+[^\s]+)?\s+(?:FAILED|FAILURE)\b/i;
const warning = /^WARN(?:ING)?[\s:]/i;

export function looksLikePython(source) {
  const rows = source.split(/\r\n?|\n/);
  if (rows.some(line => logPrefix.test(line.trim()) || /^Traceback \(most recent call last\):/i.test(line.trim()))) return false;
  return rows.some(line => /^\s*(?:(?:async\s+)?def\s+\w+\s*\(|class\s+\w+\s*[:(]|(?:log|logger|logging)\.(?:error|warning|warn|info|debug|critical|exception)\s*\(|from\s+[\w.]+\s+import\s+\w+|import\s+\w+|print\s*\(|if\s+__name__\s*==)/.test(line));
}

function classify(log) {
  if (typeof log !== "string" || !log.trim()) throw new TypeError("Paste an error code or one job log.");
  let issue = null;
  let state = null;
  let successLine = null;
  const rows = log.split(/\r?\n/);
  if (looksLikePython(log)) return {
    status: "Unclear", cause: "This looks like Python source, not a job log", evidence: [],
    inputHint: "python-source",
    next: "For syntax, select Python source. For a job failure, analyze the output captured when the job ran."
  };
  const warnings = [];
  let retrySummary = null;
  let jobCounts = null;
  let summary = null;
  for (const [index, row] of rows.entries()) {
    const line = row.trim();
    if (!line) continue;
    if (warning.test(line)) {
      if (warnings.length < 5) warnings.push(line);
      continue;
    }
    const match = rules.find(rule => rule.matches.test(line));
    const isSummary = summaryFailure.test(line);
    if (match || isSummary || failure.test(line)) {
      if (state !== "Failed") {
        summary = null;
        retrySummary = null;
        jobCounts = null;
      }
      if (isSummary) {
        summary = line;
        retrySummary = line.match(/\bafter\s+(\d+)\s+retr(?:y|ies)\b/i)?.[1] ?? retrySummary;
        const counts = line.match(/\bread=(\d+)\s+ok=(\d+)\s+skipped=(\d+)\b/i);
        if (counts) jobCounts = counts.slice(1);
      }
      if (match || !isSummary || !issue || state !== "Failed") {
        issue = { cause: match?.cause ?? "Unknown cause", next: match?.next ??
          "Review the surrounding log and identify the first failing step before rerunning.", line, lineNumber: index + 1 };
      }
      state = "Failed";
      successLine = null;
    } else if (success.test(line)) {
      state = issue ? "Recovered" : "Succeeded";
      successLine = line;
    }
  }
  if (state === "Recovered") return { status: state, cause: issue.cause,
    evidence: [issue.line, successLine], next: "Verify the expected output and check for duplicate work before rerunning." };
  if (state === "Failed") {
    const observations = [];
    if (retrySummary !== null) observations.push("The log reports failure after " + retrySummary + " retries.");
    if (jobCounts) observations.push("Job counters: " + jobCounts[0] + " read, " +
      jobCounts[1] + " OK, " + jobCounts[2] + " skipped.");
    observations.push(...warnings);
    return { status: state, cause: issue.cause, errorLine: issue.lineNumber,
      evidence: [issue.line, ...(summary && summary !== issue.line ? [summary] : [])],
      next: issue.next, observations,
      priorityChecks: oracleChecks({
        cause: issue.cause, errorLine: issue.line, retryCount: retrySummary, warnings, jobCounts
      }) };
  }
  if (state === "Succeeded") return { status: state, cause: "No failure detected",
    evidence: [successLine], next: "Verify that the expected output was produced." };
  return { status: "Unclear", cause: "Unknown cause", evidence: [],
    next: "Paste more lines from the same job, including its outcome or first error." };
}

export function triage(log) {
  return withChecklist(classify(log));
}
