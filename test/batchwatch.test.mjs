import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { triage } from "../lib/triage.mjs";
import { samples } from "../lib/samples.mjs";
import { makeServer } from "../server.mjs";

test("missing input shows the cause, source line, and next check", () => {
  const r = triage(samples.missing.log);
  assert.equal(r.status, "Failed");
  assert.equal(r.cause, "Missing input file");
  assert.match(r.evidence[0], /orders\.csv/);
  assert.match(r.next, /configured path/);
});
test("recognizes an error code on its own", () => assert.equal(triage("ETIMEDOUT").cause, "Timeout"));
test("timeout without recovery stays failed", () => {
  assert.equal(triage(samples.timeout.log).status, "Failed");
  assert.equal(triage(samples.timeout.log).cause, "Timeout");
});
test("a successful retry changes the outcome and preserves both lines", () => {
  const r = triage(samples.recovered.log);
  assert.equal(r.status, "Recovered");
  assert.equal(r.evidence.length, 2);
  assert.match(r.evidence[0], /ETIMEDOUT/);
  assert.match(r.evidence[1], /SUCCEEDED/);
});
test("a completed step is not a successful job", () => {
  assert.equal(triage("ERROR ETIMEDOUT\nINFO STEP cleanup COMPLETED").status, "Failed");
  assert.equal(triage("ERROR ETIMEDOUT\nINFO JOB billing NOT COMPLETED").status, "Failed");
});
test("a later error supersedes an earlier recovery", () => {
  assert.equal(triage(samples.recovered.log + "\nERROR FileNotFoundException: next.csv").status, "Failed");
});
test("unsupported errors never invent a cause", () => {
  assert.equal(triage(samples.unknown.log).cause, "Unknown cause");
  assert.equal(triage("INFO started").status, "Unclear");
});
test("a job can succeed without a previous failure", () => {
  assert.equal(triage("INFO JOB orders SUCCEEDED").status, "Succeeded");
});
test("serves the app, example logs, API results and bad-input responses", async t => {
  const server = makeServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  t.after(() => new Promise(resolve => server.close(resolve)));
  const url = "http://127.0.0.1:" + server.address().port;
  const html = await (await fetch(url)).text();
  assert.match(html, /<h1>BatchWatch<\/h1>/);
  assert.match(html, /Verify and fix/);
  assert.equal((await (await fetch(url + "/api/samples")).json()).missing.log, samples.missing.log);
  const send = log => fetch(url + "/api/triage", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ log })
  });
  const recovered = await (await send(samples.recovered.log)).json();
  assert.equal(recovered.status, "Recovered");
  assert.ok(recovered.checklist.some(step => /duplicate/.test(step)));
  assert.equal((await send(" ")).status, 400);
  assert.equal((await send("x".repeat(70000))).status, 413);
});

test("missing inputs get path and permission checks", () => {
  const { checklist } = triage(samples.missing.log);
  assert.equal(checklist.length, 3);
  assert.match(checklist.join(" "), /working directory/);
  assert.match(checklist.join(" "), /can read the file/);
});
test("a Python report timeout gets actionable guidance", () => {
  const r = triage('Traceback (most recent call last):\nTimeoutError: Report export timed out');
  assert.equal(r.status, "Failed");
  assert.equal(r.cause, "Timeout");
  assert.match(r.checklist.join(" "), /worker completes with a result or an error/);
  assert.match(r.checklist.join(" "), /measured runtime/);
});
test("recovered jobs get duplicate checks rather than a blind retry", () => {
  const { checklist } = triage(samples.recovered.log);
  assert.match(checklist.join(" "), /duplicate records/);
  assert.match(checklist.join(" "), /don't rerun/);
});
test("unknown, unclear and succeeded each get appropriately limited guidance", () => {
  assert.match(triage(samples.unknown.log).checklist.join(" "), /first error/);
  assert.match(triage("INFO started").checklist.join(" "), /final status/);
  assert.match(triage("INFO JOB orders SUCCEEDED").checklist.join(" "), /No fix is suggested/);
});

test("matches a Python traceback and points to the exact input line", () => {
  const r = triage("Traceback (most recent call last):\n  total / count\nZeroDivisionError: division by zero");
  assert.equal(r.status, "Failed");
  assert.equal(r.cause, "Division by zero");
  assert.equal(r.errorLine, 3);
  assert.match(r.evidence[0], /ZeroDivisionError/);
  assert.match(r.checklist[0], /denominator/);
});
test("ordinary pasted text does not create a diagnosis", () => {
  const r = triage("Hello, this is an example sentence.");
  assert.equal(r.status, "Unclear");
  assert.equal(r.errorLine, undefined);
});
test("Python API reports syntax with line and never runs the provided program", async t => {
  const server = makeServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  t.after(() => new Promise(resolve => server.close(resolve)));
  const url = "http://127.0.0.1:" + server.address().port;
  const send = (log, kind) => fetch(url + "/api/triage", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ log, kind })
  });
  const broken = await send("def test()\n    return 1", "python");
  if (broken.status === 503) {
    assert.match((await broken.json()).error, /Python 3 is not available/);
    t.skip("Python 3 interpreter not available");
    return;
  }
  assert.equal(broken.status, 200);
  const result = await broken.json();
  assert.equal(result.status, "Failed");
  assert.match(result.cause, /SyntaxError/);
  assert.match(result.evidence[0], /^Line 1/);

  const valid = await send("raise RuntimeError('must not execute')", "python");
  assert.equal((await valid.json()).status, "Syntax OK");
  const source = await readFile(new URL("../examples/03_error_types.py", import.meta.url), "utf8");
  const previewResponse = await send("# Added comment\n" + source, "python");
  assert.equal(previewResponse.status, 200);
  const { runtimePreview } = await previewResponse.json();
  assert.deepEqual(runtimePreview.rows.map(([argument]) => argument), [
    "zero (default)", "key", "index", "type", "name", "file", "import",
    "recursion", "memory", "timeout", "exit",
  ]);
  assert.match(runtimePreview.summary, /ZeroDivisionError/);
  assert.match(runtimePreview.rows.at(-1)[1], /Exit code 3/);
  assert.match(runtimePreview.unknown, /code 2/);
  const modified = await send(source.replace("return 1 / 0", "return 1 / 2"), "python");
  assert.equal(modified.status, 200);
  assert.equal((await modified.json()).runtimePreview, undefined);
  const missingColon = await send('def process_batch(records)\n    return len(records)', "auto");
  assert.equal((await missingColon.json()).correction.code, "def process_batch(records):");
  const control = await send(
    `print("Job 'dailyPayrollSync' started")
total = sum([100.5, 200.0, 300.0])
print(f"Processed 3 records, total={total}")
print("Job COMPLETED")`, "auto"
  );
  const expected = "Job 'dailyPayrollSync' started\nProcessed 3 records, total=600.5\nJob COMPLETED\n";
  assert.deepEqual((await control.json()).outputPreview, { stdout: expected, exitCode: 0 });
  assert.equal((await (await send(expected, "auto")).json()).status, "Succeeded");
  const different = await send('label = "Orders"\nprint(f"{label}: {sum([2, 3])}")', "auto");
  assert.deepEqual((await different.json()).outputPreview, { stdout: "Orders: 5\n", exitCode: 0 });
  const failingBatch = await readFile(new URL("../examples/04_batch_job_fails.py", import.meta.url), "utf8");
  const batch = await (await send(failingBatch, "auto")).json();
  assert.equal(batch.status, "Syntax OK");
  assert.match(batch.batchFailurePreview.steps[0].detail, /ok=2 and skipped=2/);
  assert.match(batch.batchFailurePreview.steps[1].detail, /ORA-12541/);
  assert.match(batch.batchFailurePreview.steps[2].detail, /sys\.exit\(1\)/);
  const changedBatch = await (await send(failingBatch.replace("sys.exit(1)", "sys.exit(2)"), "python")).json();
  assert.equal(changedBatch.batchFailurePreview, undefined);
  assert.equal((await send("some text", "unknown")).status, 400);
});

test("a missing-colon traceback gives a precise fix without inventing a patched source line", () => {
  const r = triage("SyntaxError: expected ':'");
  assert.equal(r.cause, "Python syntax error: missing colon");
  assert.match(r.next, /end of the header/);
  assert.equal(r.correction, undefined);
});

test("Python syntax checker shows the corrected line and preserves comments", async t => {
  const { checkPython } = await import("../lib/python-check.mjs");
  const invalid = '# Batch example\ndef process_batch(records)    # keep this\n    return len(records)';
  const r = await checkPython(invalid);
  if (r.failure === "unavailable") return t.skip("Python 3 interpreter not available");
  assert.match(r.cause, /expected ':'/);
  assert.match(r.next, /function header on line 2/);
  assert.deepEqual(r.correction, { line: 2, code: 'def process_batch(records):    # keep this' });
  assert.equal((await checkPython(invalid.replace(/^def.*$/m, r.correction.code))).status, "Syntax OK");

  const incomplete = await checkPython('def process_batch(records)');
  assert.equal(incomplete.correction.code, "def process_batch(records):");
  assert.match(incomplete.checklist[0], /indented body/);

  const multline = await checkPython('def process_batch(\n    records\n)\n    return len(records)');
  assert.deepEqual(multline.correction, { line: 3, code: '):' });

  const unrelated = await checkPython('value = (');
  assert.equal(unrelated.correction, null);
});

test("caught payroll failure keeps the Oracle cause and separates warnings from the outcome", () => {
  const r = triage(samples.database.log);
  assert.equal(r.status, "Failed");
  assert.equal(r.cause, "ORA-12541: Oracle listener unavailable");
  assert.equal(r.errorLine, 6);
  assert.match(r.evidence[0], /retry 3\/3.*ORA-12541/);
  assert.match(r.evidence[1], /Job FAILED/);
  assert.match(r.observations[0], /3 retries/);
  assert.match(r.observations[1], /4 read, 2 OK, 2 skipped/);
  assert.equal(r.observations.filter(x => x.startsWith("WARNING")).length, 2);
  assert.match(r.next, /host and port/);
});
test("a Python logging statement is recognized as source, not treated as a failed job", () => {
  const r = triage('log.error("Job FAILED read=%d ok=%d skipped=%d", len(RECORDS), ok, skipped)');
  assert.equal(r.status, "Unclear");
  assert.equal(r.inputHint, "python-source");
  assert.match(r.next, /Python source/);
  assert.equal(r.evidence.length, 0);
});
test("a final failure summary alone does not invent a cause", () => {
  const r = triage('ERROR Job FAILED read=4 ok=2 skipped=2');
  assert.equal(r.status, "Failed");
  assert.equal(r.cause, "Unknown cause");
  assert.match(r.observations[0], /2 skipped/);
});
test("a new failure after recovery does not reuse an earlier database cause", () => {
  const r = triage("ERROR ORA-12541\nINFO RETRY 2 SUCCEEDED\nERROR Job FAILED");
  assert.equal(r.cause, "Unknown cause");
});

test("database guidance prioritizes the blocking connection and ties each check to the log", () => {
  const { priorityChecks } = triage(samples.database.log);
  assert.equal(priorityChecks.length, 3);
  assert.match(priorityChecks[0].title, /Oracle connection first/);
  assert.match(priorityChecks[0].evidence, /ORA-12541/);
  assert.match(priorityChecks[1].title, /partial writes/);
  assert.match(priorityChecks[1].evidence, /3 retries/);
  assert.match(priorityChecks[2].evidence, /Record 2 skipped/);
  assert.match(priorityChecks[2].evidence, /Record 3 skipped/);
  assert.match(priorityChecks[2].detail, /numeric format/);
});

test("timestamped payroll records preserve raw evidence, retries and skipped warnings", () => {
  const lines = samples.database.log.trim().split(/\r?\n/).map(line =>
    line.replace(/^(\w+)\s+/, "2026-12-18 10:00:00,123 $1 [batch.payroll] "));
  const result = triage(lines.join("\n"));
  assert.equal(result.status, "Failed");
  assert.equal(result.cause, "ORA-12541: Oracle listener unavailable");
  assert.equal(result.evidence[0], lines[5]);
  assert.equal(result.evidence[1], lines[7]);
  assert.match(result.priorityChecks[1].evidence, /3 retries/);
  assert.equal(result.priorityChecks[2].evidence, lines.slice(1, 3).join("\n"));
});
test("database guidance does not invent retries or row warnings", () => {
  const { priorityChecks } = triage("ERROR ORA-12541");
  assert.equal(priorityChecks.length, 2);
  assert.equal(priorityChecks[1].evidence, "");
  assert.deepEqual(triage(samples.timeout.log).priorityChecks, []);
  assert.equal(triage(samples.recovered.log).priorityChecks, undefined);
});
