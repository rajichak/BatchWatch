import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { looksLikePython, triage } from "./lib/triage.mjs";
import { checkPython } from "./lib/python-check.mjs";
import { samples } from "./lib/samples.mjs";

const assets = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/app.js", ["app.js", "text/javascript; charset=utf-8"]],
  ["/style.css", ["style.css", "text/css; charset=utf-8"]]
]);
const maxBytes = 320 * 1024;
const maxSourceBytes = 48 * 1024;
function json(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(data));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let bytes = 0;
    const parts = [];
    req.on("data", chunk => {
      bytes += chunk.length;
      if (bytes <= maxBytes) parts.push(chunk);
      else reject(413);
    });
    req.on("end", () => resolve(Buffer.concat(parts).toString("utf8")));
    req.on("error", () => reject(400));
  });
}
export function makeServer() {
  return createServer(async (req, res) => {
    const path = (req.url ?? "").split("?")[0];
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Security-Policy", "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'");
    if (req.method === "GET" && assets.has(path)) {
      const [file, mime] = assets.get(path);
      try {
        const bytes = await readFile(new URL("./public/" + file, import.meta.url));
        res.writeHead(200, { "Content-Type": mime }); return res.end(bytes);
      } catch {
        return json(res, 500, { error: "The page could not be loaded." });
      }
    }
    if (req.method === "GET" && path === "/api/samples") return json(res, 200, samples);
    if (req.method === "POST" && path === "/api/triage") {
      if (!/^application\/json(?:\s*;|$)/i.test(req.headers["content-type"] ?? "")) {
        req.resume(); return json(res, 415, { error: "Send JSON." });
      }
      if (Number(req.headers["content-length"]) > maxBytes) {
        req.resume(); return json(res, 413, { error: "Paste a shorter excerpt." });
      }
      try {
        const payload = JSON.parse(await readBody(req));
        const log = payload?.log;
        if (typeof log !== "string" || !log.trim() || log.includes("\0")) {
          return json(res, 400, { error: "Give BatchWatch a non-empty plain text file or paste text." });
        }
        if (Buffer.byteLength(log, "utf8") > maxSourceBytes) {
          return json(res, 413, { error: "Use a file or excerpt no larger than 48 KB." });
        }
        const kind = payload.kind ?? "auto";
        if (kind === "log" || (kind === "auto" && !looksLikePython(log))) return json(res, 200, triage(log));
        if (kind !== "python" && kind !== "auto") return json(res, 400, { error: "Choose auto-detect, job log, or Python source." });
        const result = await checkPython(log);
        if (result.failure) {
          const errors = {
            unavailable: "Python 3 is not available to BatchWatch. You can still analyze log or traceback text.",
            busy: "The Python checker is busy. Try again in a moment.",
            timeout: "The Python syntax check timed out. Try a shorter file."
          };
          return json(res, 503, { error: errors[result.failure] });
        }
        return json(res, 200, result);
      } catch (err) {
        if (err === 413) return json(res, 413, { error: "Paste a shorter excerpt." });
        return json(res, 400, { error: "Paste an error code or one job log." });
      }
    }
    return json(res, 404, { error: "Not found." });
  });
}
