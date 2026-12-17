# Simulates a batch job that logs, skips bad records, retries, then fails
import logging
import sys

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)-5s [%(name)s] %(message)s",
    stream=sys.stdout,
)
log = logging.getLogger("batch.payroll")

RECORDS = [
    {"id": 1, "amount": "100.50"},
    {"id": 2, "amount": ""},          # missing amount -> skipped
    {"id": 3, "amount": "12,50O"},    # bad number -> skipped
    {"id": 4, "amount": "300.00"},
]

def connect_db(attempt):
    raise ConnectionError("ORA-12541: TNS:no listener")

def main():
    log.info("Job 'dailyPayrollSync' started")
    ok, skipped = 0, 0
    for rec in RECORDS:
        try:
            if not rec["amount"]:
                raise ValueError("missing amount")
            float(rec["amount"])
            ok += 1
        except ValueError as e:
            log.warning("Record %s skipped: %s", rec["id"], e)
            skipped += 1

    for attempt in range(1, 4):
        try:
            connect_db(attempt)
        except ConnectionError as e:
            log.error("DB write failed (retry %d/3): %s", attempt, e)

    log.critical("Step 'loadEmployees' FAILED after 3 retries")
    log.error("Job FAILED read=%d ok=%d skipped=%d", len(RECORDS), ok, skipped)
    sys.exit(1)

if __name__ == "__main__":
    main()
