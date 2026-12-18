"""Check Python syntax and preview supported output without executing uploads."""
import ast
import io
import json
import re
import sys
import tokenize
from pathlib import Path


def identify_example(tree):
    examples = Path(__file__).resolve().parent.parent / "examples"
    source_structure = ast.dump(tree)
    for stem in ("03_error_types", "04_batch_job_fails"):
        example = (examples / (stem + ".py")).read_text(encoding="utf-8-sig")
        if source_structure == ast.dump(ast.parse(example)):
            return stem
    return None


class Unsupported(Exception):
    pass


def value(node, names):
    if isinstance(node, ast.Constant) and type(node.value) in (str, int, float, bool, type(None)):
        return node.value
    if isinstance(node, ast.Name) and node.id in names:
        return names[node.id]
    if isinstance(node, (ast.List, ast.Tuple, ast.Dict)):
        try:
            return ast.literal_eval(node)
        except (ValueError, TypeError):
            raise Unsupported
    if isinstance(node, ast.UnaryOp) and isinstance(node.op, ast.USub):
        operand = value(node.operand, names)
        if type(operand) in (int, float):
            return -operand
    if isinstance(node, ast.Subscript):
        container = value(node.value, names)
        key = value(node.slice, names)
        if type(container) in (dict, list, tuple, str) and type(key) in (str, int):
            return container[key]
    if isinstance(node, ast.BinOp) and isinstance(node.op, (ast.Div, ast.Add)):
        left, right = value(node.left, names), value(node.right, names)
        if type(left) in (int, float, bool) and type(right) in (int, float, bool):
            return left / right if isinstance(node.op, ast.Div) else left + right
        if isinstance(node.op, ast.Add) and type(left) in (int, float, str) and type(right) in (int, float, str):
            if type(left) is str and type(right) is str and len(left) + len(right) > 4096:
                raise Unsupported
            return left + right
    if isinstance(node, ast.JoinedStr):
        parts = []
        for part in node.values:
            if isinstance(part, ast.FormattedValue):
                if part.format_spec is not None or part.conversion != -1:
                    raise Unsupported
                part = part.value
            parts.append(str(value(part, names)))
        if sum(map(len, parts)) <= 4096:
            return "".join(parts)
    if (isinstance(node, ast.Call) and isinstance(node.func, ast.Name)
            and node.func.id == "sum" and "sum" not in names
            and len(node.args) == 1 and not node.keywords
            and isinstance(node.args[0], (ast.List, ast.Tuple))):
        numbers = [value(item, names) for item in node.args[0].elts]
        if all(type(number) in (int, float, bool) for number in numbers):
            return sum(numbers)
    raise Unsupported


def preview(tree):
    names = {}
    lines = []
    length = 0
    try:
        for stmt in tree.body:
            if (isinstance(stmt, ast.Assign) and len(stmt.targets) == 1
                    and isinstance(stmt.targets[0], ast.Name)
                    and not stmt.targets[0].id.startswith("__")):
                names[stmt.targets[0].id] = value(stmt.value, names)
                continue
            if isinstance(stmt, ast.Expr) and isinstance(stmt.value, ast.Constant):
                continue
            if isinstance(stmt, ast.Expr) and isinstance(stmt.value, ast.Call):
                call = stmt.value
                if (isinstance(call.func, ast.Name) and call.func.id == "print"
                        and "print" not in names and not call.keywords):
                    parts = [str(value(arg, names)) for arg in call.args]
                    length += sum(map(len, parts)) + max(1, len(parts))
                    if length > 4096:
                        return None
                    lines.append(" ".join(parts) + "\n")
                    continue
            return None
    except (ZeroDivisionError, KeyError, IndexError, TypeError) as error:
        return {"runtimeError": {"type": type(error).__name__, "message": str(error),
                                 "line": stmt.lineno, "stdout": "".join(lines)}}
    except (Unsupported, OverflowError, ValueError, RecursionError):
        return None
    return {"stdout": "".join(lines), "exitCode": 0}


def verify(source):
    compile(source, "uploaded.py", "exec", dont_inherit=True)


def colon_suggestion(source, error):
    if error.msg != "expected ':'" or not error.lineno:
        return None
    rows = source.split("\n")
    index = error.lineno - 1
    if index >= len(rows):
        return None
    row = rows[index]
    end = len(row)
    try:
        for token in tokenize.generate_tokens(io.StringIO(source).readline):
            if token.start[0] > error.lineno:
                break
            if token.type == tokenize.COMMENT and token.start[0] == error.lineno:
                end = token.start[1]
                break
    except (tokenize.TokenError, SyntaxError):
        return None
    code = row[:end].rstrip()
    if not code or code.endswith(":"):
        return None
    remainder = row[len(code):]
    if remainder.startswith("#"):
        remainder = " " + remainder
    corrected = (code + ":" + remainder).rstrip()
    if corrected.strip() == ":":
        return None
    updated = rows.copy()
    updated[index] = corrected
    state = "passes"
    try:
        verify("\n".join(updated))
    except SyntaxError as next_error:
        if isinstance(next_error, IndentationError) and next_error.msg.startswith("expected an indented block"):
            state = "needs-body"
        elif next_error.lineno and next_error.lineno > error.lineno:
            state = "another-error"
        else:
            return None
    is_function = bool(re.match(r"^\s*(?:async\s+)?def\s+", code))
    return {"line": error.lineno, "text": corrected, "isFunction": is_function, "state": state}


def main():
    source = sys.stdin.buffer.read().decode("utf-8-sig").replace("\r\n", "\n").replace("\r", "\n")
    try:
        verify(source)
    except SyntaxError as error:
        print(json.dumps({
            "error": type(error).__name__, "message": error.msg,
            "line": error.lineno, "column": error.offset,
            "text": (error.text or "").rstrip(),
            "suggestion": colon_suggestion(source, error),
        }))
    else:
        tree = ast.parse(source)
        output = preview(tree)
        runtime_error = output.get("runtimeError") if output else None
        print(json.dumps({"ok": True, "outputPreview": output if not runtime_error else None,
                          "runtimeError": runtime_error,
                          "example": identify_example(tree) if output is None else None}))


if __name__ == "__main__":
    main()
