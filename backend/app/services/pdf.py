"""Minimal dependency-free PDF writer for text reports."""
from __future__ import annotations


def _esc(text: str) -> str:
    text = text.encode("latin-1", "replace").decode("latin-1")
    return text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def build_text_pdf(title: str, lines: list[str]) -> bytes:
    lines_per_page = 46
    wrapped: list[str] = []
    for line in lines:
        line = str(line)
        while len(line) > 95:
            wrapped.append(line[:95])
            line = "  " + line[95:]
        wrapped.append(line)
    pages = [wrapped[i:i + lines_per_page] for i in range(0, max(1, len(wrapped)), lines_per_page)] or [[]]

    objects: list[bytes] = []

    def add(obj: bytes) -> int:
        objects.append(obj)
        return len(objects)

    font_id = add(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
    bold_id = add(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>")
    page_ids: list[int] = []
    pages_placeholder = add(b"")  # replaced later
    for idx, page_lines in enumerate(pages):
        content_parts = ["BT", "/F2 16 Tf", "50 780 Td", f"({_esc(title)}) Tj", "/F1 10 Tf"]
        y = 752
        if idx == 0:
            content_parts.append(f"1 0 0 1 50 {y} Tm")
        else:
            content_parts.append(f"1 0 0 1 50 {y} Tm")
        for line in page_lines:
            content_parts.append(f"({_esc(line)}) Tj")
            content_parts.append("0 -15 Td")
        content_parts.append("ET")
        stream = "\n".join(content_parts).encode("latin-1", "replace")
        content_id = add(b"<< /Length " + str(len(stream)).encode() + b" >>\nstream\n" + stream + b"\nendstream")
        page_id = add(
            b"<< /Type /Page /Parent " + str(pages_placeholder).encode() + b" 0 R /MediaBox [0 0 612 842] "
            b"/Resources << /Font << /F1 " + str(font_id).encode() + b" 0 R /F2 " + str(bold_id).encode() + b" 0 R >> >> "
            b"/Contents " + str(content_id).encode() + b" 0 R >>"
        )
        page_ids.append(page_id)

    kids = " ".join(f"{pid} 0 R" for pid in page_ids)
    objects[pages_placeholder - 1] = f"<< /Type /Pages /Kids [{kids}] /Count {len(page_ids)} >>".encode()
    catalog_id = add(f"<< /Type /Catalog /Pages {pages_placeholder} 0 R >>".encode())

    out = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for i, obj in enumerate(objects, start=1):
        offsets.append(len(out))
        out += f"{i} 0 obj\n".encode() + obj + b"\nendobj\n"
    xref_pos = len(out)
    out += f"xref\n0 {len(objects) + 1}\n".encode()
    out += b"0000000000 65535 f \n"
    for off in offsets[1:]:
        out += f"{off:010d} 00000 n \n".encode()
    out += f"trailer\n<< /Size {len(objects) + 1} /Root {catalog_id} 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode()
    return bytes(out)


def report_lines(report: dict) -> list[str]:
    b = report.get("build", {})
    perf = report.get("performance", {})
    lines: list[str] = []
    lines.append("BUILD INFORMATION")
    lines.append(f"Build name: {b.get('name')}")
    lines.append(f"Assembly mode: {str(b.get('mode', '')).upper()}")
    lines.append(f"Generated: {b.get('generated_at')}")
    lines.append(f"Total assembly time: {perf.get('elapsed_seconds', 0)} seconds")
    lines.append(f"Completion status: {b.get('completion_status')}")
    lines.append(f"Assembly score: {perf.get('score', 0)} / 100")
    lines.append("")
    lines.append("HARDWARE")
    for cat, items in (report.get("hardware") or {}).items():
        for item in items:
            lines.append(f"- {cat.upper()}: {item.get('name')} (slot: {item.get('slot')})")
    if not report.get("hardware"):
        lines.append("- No components installed")
    lines.append(f"Estimated hardware total: ${report.get('hardware_total_price', 0):.2f}")
    lines.append("")
    compat = report.get("compatibility", {})
    lines.append(f"COMPATIBILITY: {compat.get('overall')}")
    for r in compat.get("results") or []:
        lines.append(f"- [{r.get('status')}] {r.get('title')}: {r.get('message')}")
    lines.append("")
    power = report.get("power", {})
    lines.append("POWER ESTIMATE")
    lines.append(f"- Normal load: {power.get('normal_watts')} W | Peak load: {power.get('peak_watts')} W")
    lines.append(f"- PSU: {power.get('psu_name') or 'None'} ({power.get('psu_wattage')} W) | Recommended: {power.get('recommended_psu_watts')} W | Status: {power.get('status')}")
    lines.append("")
    cooling = report.get("cooling", {})
    lines.append("COOLING / THERMAL ESTIMATE")
    lines.append(f"- Estimated CPU temperature under load: {cooling.get('cpu_temp_c')} C")
    lines.append(f"- Estimated GPU temperature under load: {cooling.get('gpu_temp_c')} C")
    lines.append(f"- Case fans: {cooling.get('case_fans_connected')}/{cooling.get('case_fans_installed')} connected | Airflow score: {cooling.get('airflow_percent')}%")
    for w in cooling.get("warnings") or []:
        lines.append(f"- Warning: {w}")
    lines.append("")
    cables = report.get("cables", {})
    lines.append(f"CABLES: {cables.get('required_connected')}/{cables.get('required_total')} required cables connected")
    for c in cables.get("missing_required") or []:
        lines.append(f"- MISSING: {c.get('label')}")
    lines.append("")
    post = report.get("post", {})
    lines.append(f"POST RESULT: {post.get('result')}")
    lines.append(f"- {post.get('summary')}")
    for st in post.get("stages") or []:
        lines.append(f"- [{st.get('status')}] {st.get('label')}: {st.get('message')}")
    boot = report.get("boot", {})
    lines.append(f"BOOT RESULT: {boot.get('status')} - {boot.get('message')}")
    lines.append("")
    lines.append("DIAGNOSTICS")
    diags = report.get("diagnostics") or []
    if not diags:
        lines.append("- No problems detected")
    for d in diags:
        lines.append(f"- [{d.get('severity')}] {d.get('code')} {d.get('title')} ({d.get('status')})")
    lines.append("")
    lines.append("PERFORMANCE ASSESSMENT")
    lines.append(f"- Score: {perf.get('score')}/100 | Mistakes: {perf.get('mistakes')} | Successful installs: {perf.get('successful_installs')}")
    lines.append(f"- Connection errors: {perf.get('connection_errors')} | Compatibility errors: {perf.get('compatibility_errors')}")
    for ded in perf.get("deductions") or []:
        lines.append(f"- Deduction: -{ded.get('points')} ({ded.get('reason')})")
    return lines
