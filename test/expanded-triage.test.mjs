import test from "node:test";
import assert from "node:assert/strict";
import { checkPython } from "../lib/python-check.mjs";
import { triage } from "../lib/triage.mjs";

const errors = [
  ["KeyError: 'missing'", "Missing dictionary key"],
  ["IndexError: list index out of range", "Sequence index out of range"],
  ["ModuleNotFoundError: No module named 'example_module'", "Python import failed"],
  ["ImportError: cannot import name 'demo'", "Python import failed"],
  ["ValueError: invalid literal for int()", "Invalid Python value"],
  ["RecursionError: maximum recursion depth exceeded", "Python recursion limit exceeded"],
  ["MemoryError", "Python memory allocation failed"],
  ["PermissionError: access denied", "Python permission denied"],
  ["ZeroDivisionError: division by zero", "Division by zero"],
  ["ORA-12541: TNS:no listener", "ORA-12541: Oracle listener unavailable"],
];

for (const [message, cause] of errors) {
  test("classifies " + message, () => {
    const result = triage("Traceback (most recent call last):\n" + message);
    assert.equal(result.status, "Failed");
    assert.equal(result.cause, cause);
    assert.deepEqual(result.evidence, [message]);
    assert.ok(result.next);
    assert.ok(result.checklist.length >= 2);
  });
}

test("unfamiliar Python sources receive bounded, line-specific predictions", async t => {
  const examples = [
    ["count = 0\nprint(20 / count)", "ZeroDivisionError", 2],
    ["record = {'id': 7}\nprint(record['amount'])", "KeyError", 2],
    ["items = [1, 2, 3]\nprint(items[9])", "IndexError", 2],
    ['print("5" + 5)', "TypeError", 1],
  ];
  for (const [source, type, line] of examples) {
    const result = await checkPython(source);
    if (result.failure === "unavailable") {
      t.skip("Python 3 not available");
      return;
    }
    assert.equal(result.status, "Syntax OK");
    assert.equal(result.runtimePrediction, true);
    assert.match(result.cause, new RegExp(type));
    assert.ok(result.evidence[0].startsWith("Line " + line + ":"));
  }
  const unsupported = await checkPython("def f():\n    return 1/0\nprint('ready')");
  assert.equal(unsupported.runtimePrediction, undefined);
  const valid = await checkPython("record = {'amount': 7}\nprint(record['amount'] + 3)");
  assert.deepEqual(valid.outputPreview, { stdout: "10\n", exitCode: 0 });
});

// Reproducible generated scenarios, with expected outcomes specified by construction.
let seed = 417;
function random(max) {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return Math.floor(seed / 2 ** 32 * max);
}

for (let i = 1; i <= 100; i++) {
  const [message, cause] = errors[random(errors.length)];
  const mode = random(5);
  const timestamped = random(2) === 1;
  const prefix = timestamped ? "2026-12-18 12:00:00,123 " : "";
  const logger = timestamped ? "[batch.test] " : "";
  const entry = (level, text) => prefix + level + " " + logger + text;
  const name = "job-" + i;
  const start = entry("INFO", "Job " + name + " started");
  const failed = entry("ERROR", message);
  const success = entry("INFO", "JOB " + name + " COMPLETED");
  const warning = entry("WARNING", "Record 12 skipped: missing amount");
  const unknown = entry("ERROR", "VendorException: E-" + (1000 + i));
  const cases = [
    [[start, warning, failed], "Failed", cause, failed],
    [[start, failed, success], "Recovered", cause, failed],
    [[start, warning, success], "Succeeded", "No failure detected", success],
    [[start, unknown], "Failed", "Unknown cause", unknown],
    [[start, warning], "Unclear", "Unknown cause", null],
  ];
  const [lines, status, expectedCause, evidence] = cases[mode];
  test("randomized log " + i + " (seed 417)", () => {
    const result = triage(lines.join(i % 2 ? "\n" : "\r\n"));
    assert.equal(result.status, status);
    assert.equal(result.cause, expectedCause);
    if (evidence) assert.ok(result.evidence.includes(evidence));
    else assert.equal(result.evidence.length, 0);
  });
}
