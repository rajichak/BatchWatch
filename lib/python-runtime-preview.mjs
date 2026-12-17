export const runtimePreview = {
  summary: "This file has no syntax error. Its runtime outcome depends on the argument. With no argument, python 03_error_types.py selects zero and raises ZeroDivisionError.",
  rows: [
    ["zero (default)", "ZeroDivisionError: division by zero", "1 / 0 divides by zero."],
    ["key", "KeyError: 'missing'", "The dictionary contains only the key 'a'."],
    ["index", "IndexError: list index out of range", "Index 10 is outside the three-item list."],
    ["type", "TypeError: can only concatenate str (not \"int\") to str", "\"5\" + 5 mixes a string and an integer."],
    ["name", "NameError: name 'undefined_variable' is not defined", "The variable is never defined."],
    ["file", "FileNotFoundError if the path is absent", "It opens /data/in/does_not_exist.csv."],
    ["import", "ModuleNotFoundError: No module named 'module_that_does_not_exist'", "This assumes the named module is unavailable."],
    ["recursion", "RecursionError: maximum recursion depth exceeded", "f() calls itself without a base case."],
    ["memory", "MemoryError or process termination", "It tries to allocate a list of one trillion items."],
    ["timeout", "Job pauses for one hour", "After printing a message, it sleeps for 3,600 seconds without a heartbeat."],
    ["exit", "Exit code 3 without a traceback", "sys.exit(3) ends the process."],
  ],
  unknown: "An unknown argument such as abc prints \"Unknown error 'abc'...\" and exits with code 2.",
  note: "The first nine cases can produce a Python traceback. If the OS kills the memory case, Python may be unable to print one. The timeout and exit cases illustrate a stalled job and a custom exit code.",
};

export const batchFailurePreview = {
  summary: "The source has valid Python syntax. The simulated job handles the errors, then deliberately exits with code 1.",
  steps: [
    {
      title: "Two records skipped (WARNING)",
      detail: 'Record 2 has an empty amount and raises ValueError("missing amount"). Record 3 has "12,50O", with a comma and the letter O, so float() raises ValueError. The job catches both errors. The final counts are ok=2 and skipped=2.'
    },
    {
      title: "Database connection fails on all three attempts (ERROR)",
      detail: 'connect_db() always raises ConnectionError("ORA-12541: TNS:no listener"). The job catches it and logs retry 1/3, 2/3, and 3/3.'
    },
    {
      title: "Job fails (CRITICAL, exit code 1)",
      detail: "The job logs Step 'loadEmployees' FAILED after 3 retries, then Job FAILED read=4 ok=2 skipped=2. It calls sys.exit(1)."
    }
  ],
  note: "The handled errors produce no Python traceback. The nonzero exit code and failure log lines are the evidence of job failure."
};
