# Usage: python 03_error_types.py <error_name>
# Names: zero, key, index, type, name, file, import, recursion, memory, timeout, exit
import sys
import time

def zero():      return 1 / 0
def key():       return {"a": 1}["missing"]
def index():     return [1, 2, 3][10]
def type_():     return "5" + 5
def name():      return undefined_variable
def file():      return open("/data/in/does_not_exist.csv").read()
def import_():   import module_that_does_not_exist
def recursion():
    def f(): return f()
    return f()
def memory():
    return [0] * (10 ** 12)
def timeout():
    print("Hanging... no heartbeat")
    time.sleep(3600)
def exit_():
    print("Custom failure, exiting with code 3")
    sys.exit(3)

ERRORS = {
    "zero": zero, "key": key, "index": index, "type": type_,
    "name": name, "file": file, "import": import_,
    "recursion": recursion, "memory": memory,
    "timeout": timeout, "exit": exit_,
}

if __name__ == "__main__":
    choice = sys.argv[1] if len(sys.argv) > 1 else "zero"
    if choice not in ERRORS:
        print(f"Unknown error '{choice}'. Choose from: {', '.join(ERRORS)}")
        sys.exit(2)
    print(f"Running error scenario: {choice}")
    ERRORS[choice]()
