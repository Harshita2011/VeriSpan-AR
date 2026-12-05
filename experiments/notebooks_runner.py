"""Fresh-kernel Jupyter (.ipynb) executor without external nbformat/nbconvert dependencies (C47–C55)."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any
from jupyter_client.manager import start_new_kernel


def make_markdown_cell(source: str) -> dict[str, Any]:
    return {
        "cell_type": "markdown",
        "metadata": {},
        "source": [line + "\n" for line in source.splitlines()],
    }


def make_code_cell(source: str) -> dict[str, Any]:
    return {
        "cell_type": "code",
        "execution_count": None,
        "metadata": {},
        "outputs": [],
        "source": [line + "\n" for line in source.splitlines()],
    }


def build_notebook_dict(cells: list[dict[str, Any]]) -> dict[str, Any]:
    return {
        "nbformat": 4,
        "nbformat_minor": 5,
        "metadata": {
            "kernelspec": {
                "display_name": "Python 3 (.venv)",
                "language": "python",
                "name": "python3",
            },
            "language_info": {
                "name": "python",
                "version": "3.13",
            },
        },
        "cells": cells,
    }


def execute_notebook_fresh_kernel(ipynb_path: Path, cwd: Path, timeout_s: float = 60.0) -> None:
    nb = json.loads(ipynb_path.read_text(encoding="utf-8"))
    km, kc = start_new_kernel(kernel_name="python3", cwd=str(cwd))
    try:
        kc.wait_for_ready(timeout=timeout_s)
        exec_count = 0
        for idx, cell in enumerate(nb["cells"]):
            if cell.get("cell_type") != "code":
                continue
            code = "".join(cell.get("source", []))
            if not code.strip():
                continue

            exec_count += 1
            cell["execution_count"] = exec_count
            outputs: list[dict[str, Any]] = []

            msg_id = kc.execute(code)
            while True:
                msg = kc.get_iopub_msg(timeout=timeout_s)
                if msg.get("parent_header", {}).get("msg_id") != msg_id:
                    continue
                mtype = msg.get("msg_type")
                content = msg.get("content", {})
                if mtype == "stream":
                    outputs.append({
                        "output_type": "stream",
                        "name": content.get("name", "stdout"),
                        "text": content.get("text", "").splitlines(keepends=True),
                    })
                elif mtype in ("display_data", "execute_result"):
                    out_obj: dict[str, Any] = {
                        "output_type": mtype,
                        "data": content.get("data", {}),
                        "metadata": content.get("metadata", {}),
                    }
                    if mtype == "execute_result":
                        out_obj["execution_count"] = content.get("execution_count", exec_count)
                    outputs.append(out_obj)
                elif mtype == "error":
                    tb = "\n".join(content.get("traceback", []))
                    raise RuntimeError(
                        f"Cell {idx} in {ipynb_path.name} raised {content.get('ename')}: {content.get('evalue')}\n{tb}"
                    )
                elif mtype == "status" and content.get("execution_state") == "idle":
                    break

            reply = kc.get_shell_msg(timeout=timeout_s)
            if reply.get("content", {}).get("status") != "ok":
                raise RuntimeError(f"Notebook {ipynb_path.name} shell error at cell {idx}: {reply}")

            cell["outputs"] = outputs

        ipynb_path.write_text(json.dumps(nb, indent=2) + "\n", encoding="utf-8")
    finally:
        kc.stop_channels()
        km.shutdown_kernel(now=True)
