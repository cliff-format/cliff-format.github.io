"""Read tagged Python sources without importing or running the SDK."""

import ast
import json
import sys

modules = {
    path.split("/")[-1][:-3]: ast.parse(source)
    for path, source in json.load(sys.stdin).items()
}
exports = {}
for node in modules["__init__"].body:
    if isinstance(node, ast.ImportFrom):
        exports.update((alias.name, node.module) for alias in node.names)
    if isinstance(node, ast.Assign) and node.targets[0].id == "__all__":
        names = ast.literal_eval(node.value)


def signature(node):
    if isinstance(node, ast.FunctionDef):
        returns = " -> " + ast.unparse(node.returns) if node.returns else ""
        return f"{node.name}({ast.unparse(node.args)}){returns}"
    if isinstance(node, ast.ClassDef):
        lines = ["class " + node.name]
        for member in node.body:
            if isinstance(member, ast.AnnAssign):
                lines.append("    " + ast.unparse(member))
            elif isinstance(member, ast.FunctionDef) and (
                not member.name.startswith("_") or member.name == "__init__"
            ):
                lines.append("    " + signature(member))
        return "\n".join(lines)
    return ast.unparse(node)


groups = {"core": {}, "converter": {}}
for name in sorted(names, key=str.lower):
    module = exports.get(name, "__init__")
    for item in modules[module].body:
        if isinstance(item, ast.Assign):
            found = ast.unparse(item.targets[0])
        elif isinstance(item, ast.AnnAssign):
            found = ast.unparse(item.target)
        else:
            found = getattr(item, "name", "")
        if found == name:
            groups["converter" if module == "converter" else "core"][name] = signature(item)
            break
    else:
        raise ValueError(f"Missing public signature for {name}")

json.dump(groups, sys.stdout)
