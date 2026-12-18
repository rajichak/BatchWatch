const $ = id => document.getElementById(id);
const form = $("form"), log = $("log"), error = $("error"), result = $("result"), submit = $("submit");
const fileInput = $("source-file"), kind = $("kind");
let selection = 0, analysis = 0, reading = false, analyzing = false;
const setDisabled = () => { submit.disabled = reading || analyzing; };
function resetResult() {
  analysis++;
  analyzing = false;
  result.hidden = true;
  error.textContent = "";
  setDisabled();
}
fileInput.addEventListener("change", async () => {
  const id = ++selection;
  resetResult();
  log.value = "";
  kind.value = "auto";
  const file = fileInput.files?.[0];
  if (!file) { reading = false; setDisabled(); return; }
  reading = true;
  setDisabled();
  try {
    if (!/\.(?:log|txt|py)$/i.test(file.name)) throw new Error("Choose a .log, .txt, or .py file.");
    if (file.size > 48 * 1024) throw new Error("Choose a file no larger than 48 KB.");
    const content = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
    if (id !== selection) return;
    if (content.includes("\0") || !content.trim()) throw new Error("Choose a non-empty plain text file.");
    log.value = content;
    kind.value = /\.py$/i.test(file.name) ? "python" : /\.log$/i.test(file.name) ? "log" : "auto";
    log.focus();
  } catch (err) {
    if (id === selection) error.textContent = err instanceof TypeError
      ? "The file is not UTF-8 plain text." : err.message;
  } finally {
    if (id === selection) { reading = false; setDisabled(); }
  }
});
kind.addEventListener("change", resetResult);
log.addEventListener("input", resetResult);
fetch("/api/samples").then(res => {
  if (!res.ok) throw new Error("Samples unavailable");
  return res.json();
}).then(samples => {
  for (const sample of Object.values(samples)) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "sample";
    button.textContent = sample.label;
    button.addEventListener("click", () => {
      selection++;
      reading = false;
      fileInput.value = "";
      kind.value = "auto";
      log.value = sample.log;
      log.focus();
      resetResult();
    });
    $("samples").append(button);
  }
}).catch(() => { error.textContent = "Samples unavailable. You can still paste a log."; });

form.addEventListener("submit", async event => {
  event.preventDefault();
  if (reading || analyzing) return;
  const id = ++analysis;
  result.hidden = true;
  error.textContent = "";
  analyzing = true;
  setDisabled();
  try {
    const res = await fetch("/api/triage", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ log: log.value, kind: kind.value })
    });
    const data = await res.json();
    if (id !== analysis) return;
    if (!res.ok) throw new Error(data.error || "Could not analyze the input.");
    $("status").textContent = data.status;
    $("status").dataset.status = data.status;
    $("cause").textContent = data.cause;
    $("prediction-note").hidden = !data.runtimePrediction;
    let evidence = data.evidence.join("\n") || "No matching line found.";
    if (data.errorLine) evidence = "Input line " + data.errorLine + ": " + evidence;
    $("evidence").textContent = evidence;
    $("next").textContent = data.next;
    const preview = data.runtimePreview;
    const output = data.outputPreview;
    const batchFailure = data.batchFailurePreview;
    const hasPreview = Boolean(preview || output || batchFailure);
    $("batch-failure-preview").hidden = !batchFailure;
    if (batchFailure) {
      $("batch-failure-summary").textContent = batchFailure.summary;
      $("batch-failure-note").textContent = batchFailure.note;
      const steps = $("batch-failure-steps");
      steps.replaceChildren();
      for (const step of batchFailure.steps) {
        const item = document.createElement("li");
        const title = document.createElement("strong");
        const detail = document.createElement("p");
        title.textContent = step.title;
        detail.textContent = step.detail;
        item.append(title, detail);
        steps.append(item);
      }
    }
    $("runtime-preview").hidden = !preview;
    $("evidence-block").hidden = !data.evidence.length;
    $("output-preview").hidden = !output;
    if (output) {
      $("predicted-output").textContent = output.stdout || "No output";
      $("predicted-exit").textContent = "Expected exit code " + output.exitCode + " (success). Inferred from the source.";
    }
    if (preview) {
      $("runtime-summary").textContent = preview.summary;
      $("runtime-unknown").textContent = preview.unknown;
      $("runtime-note").textContent = preview.note;
      const rows = $("runtime-rows");
      rows.replaceChildren();
      for (const values of preview.rows) {
        const row = rows.insertRow();
        for (const value of values) row.insertCell().textContent = value;
      }
    }
    const checks = data.priorityChecks ?? [];
    $("priority").hidden = checks.length === 0;
    $("generic-next").hidden = hasPreview || checks.length > 0;
    $("generic-checklist").hidden = hasPreview || checks.length > 0;
    const priorityList = $("priority-checks");
    priorityList.replaceChildren();
    for (const check of checks) {
      const item = document.createElement("li");
      const title = document.createElement("strong");
      const detail = document.createElement("p");
      title.textContent = check.title;
      detail.textContent = check.detail;
      item.append(title, detail);
      if (check.evidence) {
        const evidence = document.createElement("p");
        evidence.className = "check-evidence";
        evidence.textContent = check.evidence;
        item.append(evidence);
      }
      priorityList.append(item);
    }
    const correction = $("correction");
    correction.hidden = !data.correction;
    $("correction-heading").textContent = data.correction
      ? "Suggested correction (line " + data.correction.line + ")" : "Suggested correction";
    $("correction-code").textContent = data.correction?.code ?? "";
    const observations = data.observations ?? [];
    $("related").hidden = observations.length === 0;
    const details = $("observations");
    details.replaceChildren();
    for (const observation of observations) {
      const line = document.createElement("li");
      line.textContent = observation;
      details.append(line);
    }
    const list = $("checklist");
    list.replaceChildren();
    for (const step of data.checklist) {
      const item = document.createElement("li");
      item.textContent = step;
      list.append(item);
    }
    result.hidden = false;
  } catch (err) {
    if (id === analysis) error.textContent = err.message || "Could not analyze the input.";
  } finally {
    if (id === analysis) { analyzing = false; setDisabled(); }
  }
});
