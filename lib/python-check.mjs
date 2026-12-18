import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { batchFailurePreview, runtimePreview } from "./python-runtime-preview.mjs";
import { triage } from "./triage.mjs";

const commands = process.platform === "win32"
  ? [["py", "-3"], ["python"]]
  : [["python3"], ["python"]];
const script = fileURLToPath(new URL("./python-syntax.py", import.meta.url));
let active = 0;

function probe(command, args, source) {
  return new Promise(resolve => {
    const child = execFile(command, [...args, "-I", "-S", script], {
      windowsHide: true, timeout: 2000, maxBuffer: 65536
    }, (err, stdout) => {
      if (err) return resolve({ failure: err.killed ? "timeout" : "unavailable" });
      try { resolve(JSON.parse(stdout)); } catch { resolve({ failure: "unavailable" }); }
    });
    child.stdin.on("error", () => {});
    child.stdin.end(source, "utf8");
  });
}

export async function checkPython(source) {
  if (active >= 2) return { failure: "busy" };
  active++;
  try {
    for (const [command, ...args] of commands) {
      const result = await probe(command, args, source);
      if (result.ok && result.runtimeError) {
        const predicted = result.runtimeError;
        const diagnosis = triage(predicted.type + ": " + predicted.message);
        return {
          status: "Syntax OK", cause: "Predicted " + predicted.type + ": " + predicted.message,
          evidence: ["Line " + predicted.line + ": " + source.split(/\r\n?|\n/)[predicted.line - 1]],
          runtimePrediction: true,
          next: diagnosis.next, checklist: diagnosis.checklist
        };
      }
      if (result.ok) return {
        status: "Syntax OK", cause: "No Python syntax error found", evidence: [],
        ...(result.example === "03_error_types" && { runtimePreview }),
        ...(result.example === "04_batch_job_fails" && { batchFailurePreview }),
        ...(result.outputPreview && { outputPreview: result.outputPreview }),
        next: "Paste stdout, the exit code, or a traceback from the actual run to check the runtime outcome.",
        checklist: ["This source uses behavior outside BatchWatch’s output preview."]
      };
      if (result.error) {
        const suggestion = result.suggestion;
        const label = suggestion?.isFunction ? "function header" : "block header";
        const checklist = suggestion
          ? [suggestion.state === "needs-body"
              ? "Keep or add an indented body below the corrected header."
              : suggestion.state === "another-error"
                ? "Fix this line, then check again for any remaining syntax errors."
                : "Apply the suggested line and click Analyze again to confirm the syntax check passes."]
          : [result.error === "IndentationError" || result.error === "TabError"
              ? "Verify the indentation matches the block, and avoid mixing tabs with spaces."
              : "Check for missing punctuation, unmatched quotes or brackets, and incomplete statements.",
            "After the syntax check passes, use a traceback to diagnose problems that occur during execution."];
        return {
          status: "Failed", cause: result.error + ": " + result.message,
          evidence: result.line ? [
            "Line " + result.line + (result.column > 0 ? ", column " + result.column : "") +
            (result.text ? ": " + result.text.trim() : "")
          ] : [],
          next: suggestion
            ? "Add a colon (:) at the end of the " + label + " on line " +
                suggestion.line + ", before any comment."
            : "Check the indicated line and the line above it, then analyze the file again.",
          correction: suggestion ? { line: suggestion.line, code: suggestion.text } : null,
          checklist
        };
      }
      if (result.failure === "timeout") return result;
    }
    return { failure: "unavailable" };
  } finally {
    active--;
  }
}
