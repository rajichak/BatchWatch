import { readFileSync } from "node:fs";
const payrollLog = readFileSync(new URL("../examples/04_batch_job_fails.log", import.meta.url), "utf8");

export const samples = {
  database: { label: "Database retries failed", log: payrollLog },
  missing: { label: "Missing file", log: "INFO JOB orders STARTED\nERROR java.io.FileNotFoundException: orders.csv" },
  timeout: { label: "Timeout", log: "INFO JOB billing STARTED\nERROR java.util.concurrent.TimeoutException: export timed out" },
  recovered: { label: "Recovered retry", log: "INFO JOB billing STARTED\nERROR ETIMEDOUT\nINFO RETRY 2 STARTED\nINFO JOB billing SUCCEEDED" },
  unknown: { label: "Unknown error", log: "INFO JOB stock STARTED\nERROR VendorException: E-893" }
};
