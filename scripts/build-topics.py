#!/usr/bin/env python3
"""Build the topic-wise PDFs and data/topics.json from the same LaTeX source as the weekly PDFs.

    python3 scripts/build-topics.py            build everything
    python3 scripts/build-topics.py --check    only check that every question has its topic

Input   source/tex/<Prefix>_week_N_QP.tex   the question collection (never changed here)
        source/topics.json                  topic list, and one verified topic for every question
Output  output/pdf/topics/                  one topic-wise PDF per week, and one small PDF per topic
        data/topics.json                    the question index that the topic filter and the analysis page read

Every question is matched by a fingerprint of its text. The build stops when a question has no topic,
when an entry no longer matches a question, or when a question or an answer is missing from a new PDF.

A question with parts (i, ii, …) has a topic for each part. Under a topic it is printed once: its complete
shared text, then the parts of that topic with their own numbers. Only the parts are counted, each one once.

The topics of a week stand in the order in which they are best learned: "learningOrder" in source/topics.json
gives a topic its place 1, 2, 3, … in every week that has questions on it, with what it builds on before it.
To use this on another subject, change SITE and write its source/topics.json.
"""
import hashlib, json, os, re, shutil, subprocess, sys, tempfile
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

SITE = {"prefix": "Mlt", "weeks": range(1, 13)}

ROOT = Path(__file__).resolve().parent.parent
TEX = ROOT / "source" / "tex"
PDF = ROOT / "output" / "pdf" / "topics"
REGISTRY = ROOT / "source" / "topics.json"
INDEX = ROOT / "data" / "topics.json"
HEADING = re.compile(r"^\\noindent\{\\Large \\textsf\{\\textbf\{(.*?)\}\}\}[^\n]*\n", re.M)
QUESTION = re.compile(r"^\\noindent\s+(\d+)\.\s", re.M)
ROMAN = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x"]
PART_LIST = re.compile(r"\\begin\{enumerate\}\[label=\(?\\roman")
LIST = re.compile(r"\\(begin|end)\{(?:enumerate|itemize)\}|\\item\b")
PART = re.compile(r"^(?:\\noindent)?[ \t]*(?:\\textbf\{)?\((x|ix|iv|v?i{0,3})\)", re.M)
ANSWER = re.compile(r"\[Ans:")
SPACE = re.compile(r"(?:\s*(?:\\vspace\{[^}]*\}|\\newpage))+\s*$")


def split_parts(tex):
    """The shared text before the parts, the parts, and what follows them; no parts for an ordinary question."""
    if len(ANSWER.findall(tex)) < 2:
        return tex, [], ""
    start = PART_LIST.search(tex)
    if start:                                       # the parts are the items of a list numbered i, ii, …
        depth, starts, end = 0, [], len(tex)
        for m in LIST.finditer(tex, start.start()):
            depth += {"begin": 1, "end": -1}.get(m[1], 0)
            if depth == 0:
                end = m.start()
                break
            if depth == 1 and not m[1]:
                starts.append(m.start())
    else:                                           # the parts are paragraphs that start with (i), (ii), …
        marks = [m for m in PART.finditer(tex) if m[1]]
        starts, end = [m.start() for m in marks], len(tex)
        if [m[1] for m in marks] != ROMAN[:len(marks)]:
            sys.exit(f"parts out of order: {tex[:80]!r}")
    parts = [tex[a:b] for a, b in zip(starts, [*starts[1:], end])]
    if not parts or ANSWER.search(tex[:starts[0]]) or any(len(ANSWER.findall(p)) != 1 for p in parts):
        sys.exit(f"every part needs its own answer: {tex[:80]!r}")
    for part in parts:                              # text after an answer could belong to a later part
        rest = re.sub(r"\\noindent\{\\small\\textit\{Source note:.*?(?=\n\s*\n|\Z)", "", part[ANSWER.search(part).start():], flags=re.S)
        if re.sub(r"\\vspace\*?\{[^}]*\}|\\(?:newpage|noindent|par)\b|\s", "", rest[rest.index("]") + 1:]).strip("}"):
            sys.exit(f"text between two parts: {rest[:120]!r}")
    return tex[:starts[0]], parts, tex[end:]


def shown(q, topic):
    """Numbers of the parts of q that belong to a topic, and of the earlier parts of another topic that they build on."""
    own = [i for i, part in enumerate(q["parts"]) if part["topic"] == topic]
    return own, sorted({n for i in own for n in q["parts"][i]["needs"]} - set(own))


def question_tex(q, topic):
    """The question as it is printed under a topic: complete, or its shared text with the parts of the topic."""
    if not q["parts"]:
        return q["tex"]
    own, needed = shown(q, topic)
    out, last = [q["head"]], -1
    for i in sorted(own + needed):
        if i != last + 1 and PART_LIST.search(q["head"]):
            out.append(f"\\setcounter{{enumi}}{{{i}}}")      # keep the number that the part has in the paper
        out.append(q["parts"][i]["tex"])
        last = i
    return SPACE.sub("", "".join(out) + q["tail"]).rstrip()


def counted(questions, topic=None):
    """What is counted: every question without parts, and every part of the others."""
    units = [u for q in questions for u in (q["parts"] or [q])]
    return [u for u in units if topic is None or u["topic"] == topic]


def read_week(week):
    """The preamble and the questions of one week, in the order of its PDF."""
    text = (TEX / f"{SITE['prefix']}_week_{week}_QP.tex").read_text()
    preamble, body = text.split("\\begin{document}", 1)
    body = body.split("\\end{document}", 1)[0]
    heads, questions = list(HEADING.finditer(body)), []
    for i, head in enumerate(heads):
        part = body[head.end(): heads[i + 1].start() if i + 1 < len(heads) else len(body)]
        starts = list(QUESTION.finditer(part))
        if SPACE.sub("", "\n" + part[: starts[0].start()]).strip():
            sys.exit(f"week {week}, {head[1]}: text before the first question would be lost")
        for j, start in enumerate(starts):
            tex = part[start.start(): starts[j + 1].start() if j + 1 < len(starts) else len(part)]
            tex = SPACE.sub("", tex).rstrip()
            plain = re.sub(r"\s+", " ", QUESTION.sub("", tex, count=1)).strip()
            before, parts, after = split_parts(tex)
            questions.append({"head": before, "parts": [{"tex": p, "part": ROMAN[n]} for n, p in enumerate(parts)], "tail": after,
                              "week": week, "exam": head[1], "number": int(start[1]), "tex": tex,
                              "fingerprint": hashlib.sha1(plain.encode()).hexdigest()[:12]})
    if [q["number"] for q in questions] != list(range(1, len(questions) + 1)):
        sys.exit(f"week {week}: the question numbers are not 1, 2, 3, …")
    return preamble, questions


def classify(weeks):
    """Give every question the id and topics stored for it in source/topics.json."""
    registry = json.loads(REGISTRY.read_text())
    names = {t["id"]: t["name"] for t in registry["topics"]}
    problems = []
    if len(names) != len(registry["topics"]) or len(set(names.values())) != len(names):
        problems.append("two topics share an id or a name")
    stored = {}
    for entry in registry["questions"]:
        key = (entry["week"], entry["exam"], entry["fingerprint"])
        if key in stored:
            problems.append(f"stored twice: {entry['id']}")
        stored[key] = entry
        for unit in entry.get("parts", [entry]):
            for topic in [unit["topic"], *unit["also"]]:
                if topic not in names:
                    problems.append(f"{entry['id']}: unknown topic {topic!r}")
            if unit["topic"] in unit["also"] or len(set(unit["also"])) != len(unit["also"]):
                problems.append(f"{entry['id']}: a topic is listed twice")
    if len({e["id"] for e in stored.values()}) != len(stored):
        problems.append("two questions share an id")
    for _, questions in weeks.values():
        for q in questions:
            entry = stored.pop((q["week"], q["exam"], q["fingerprint"]), None)
            if entry and [p["part"] for p in entry.get("parts", [])] != [p["part"] for p in q["parts"]]:
                problems.append(f"{entry['id']}: the question has the parts {[p['part'] for p in q['parts']]}")
            elif entry and q["parts"]:
                q["id"] = entry["id"]
                for part, stored_part in zip(q["parts"], entry["parts"]):
                    needs = [ROMAN.index(n) for n in stored_part.get("needs", [])]
                    part.update(id=f"{entry['id']}-{part['part']}", topic=stored_part["topic"], also=stored_part["also"], needs=needs)
                    if any(n >= ROMAN.index(part["part"]) for n in needs):
                        problems.append(f"{part['id']}: it can only build on an earlier part")
            elif entry:
                q.update(id=entry["id"], topic=entry["topic"], also=entry["also"])
            else:
                problems.append(f"no topic yet: week {q['week']}, question {q['number']} ({q['exam']}), fingerprint {q['fingerprint']}")
    problems += [f"no longer in the collection: {e['id']}" for e in stored.values()]
    if problems:
        sys.exit("\n".join(problems))
    used = {u["topic"] for _, questions in weeks.values() for u in counted(questions)}
    if used != set(names):
        sys.exit(f"topics without a question: {sorted(set(names) - used)}")
    for week, (_, questions) in weeks.items():
        found = {u["topic"] for u in counted(questions)}
        order = {t["id"]: t["learningOrder"][str(week)] for t in registry["topics"] if str(week) in t["learningOrder"]}
        if set(order) != found:
            sys.exit(f"week {week}: learningOrder is missing or not needed for {sorted(set(order) ^ found)}")
        if sorted(order.values()) != list(range(1, len(order) + 1)):
            sys.exit(f"week {week}: learningOrder is not 1, 2, 3, …: {order}")
    return registry["topics"], names


def part_names(numbers):
    names = [ROMAN[i] for i in numbers]
    return f"Part {names[0]}" if len(names) == 1 else f"Parts {', '.join(names[:-1])} and {names[-1]}"


def topic_tex(week, preamble, groups, names):
    preamble = re.sub(r"(pdftitle=\{.*?)Practice Questions\}", r"\1Questions by Topic}", preamble)
    out = [preamble, "\\usepackage{needspace}\n\\begin{document}\n"]
    for i, (topic, questions) in enumerate(groups):
        number = len(counted(questions, topic))
        count = f"{number} question{'s' if number > 1 else ''}" + (", each part counted" if number > len(questions) else "")
        out.append(("\\newpage\n" if i else "")
                   + f"\\noindent{{\\Large \\textsf{{\\textbf{{{names[topic]}}}}}}}\\label{{topic:{topic}}}\\par\\nobreak\\vspace{{0.3em}}\n"
                   + f"\\noindent{{\\small\\textsf{{\\textcolor{{black!60}}{{Week {week} \\textperiodcentered{{}} {count}}}}}}}\\par\\nobreak\\vspace{{1.2em}}\n")
        for j, q in enumerate(questions):
            line = q["exam"]
            if q["parts"]:
                own, needed = shown(q, topic)
                if len(own) < len(q["parts"]):
                    line += f" \\textperiodcentered{{}} {part_names(own)} of {len(q['parts'])}"
                if needed:
                    line += f", with {part_names(needed).lower()} that it builds on"
            also = [t for u in counted([q], topic) for t in u["also"] if t != topic]
            if also:
                line += " \\textperiodcentered{} Also: " + "; ".join(names[t] for t in dict.fromkeys(also))
            tex = re.sub(r"\\enlargethispage\*?\{[^}]*\}", "", question_tex(q, topic))     # page breaks fall elsewhere now
            out.append(f"\\needspace{{6\\baselineskip}}\n\\noindent{{\\small\\textsf{{\\textcolor{{black!60}}{{{line}}}}}}}\\par\\nobreak\\vspace{{0.3em}}\n"
                       + tex + ("\n\\vspace{2em}\n" if j + 1 < len(questions) else "\n"))
    return "\n".join(out) + "\n\\end{document}\n"


def words(pdf, first=None, last=None):
    pages = (["-f", str(first)] if first else []) + (["-l", str(last)] if last else [])
    text = subprocess.run(["pdftotext", *pages, str(pdf), "-"], capture_output=True, text=True, check=True).stdout
    return re.sub(r"\s+", " ", text)


def build_week(week, preamble, questions, topics, names):
    from pypdf import PdfReader, PdfWriter
    order = {t["id"]: t["learningOrder"][str(week)] for t in topics if str(week) in t["learningOrder"]}
    groups = [(topic, [q for q in questions if counted([q], topic)]) for topic in sorted(order, key=order.get)]
    name = f"{SITE['prefix']}_week_{week}_topics"
    # the same date and folder in every build, so that an unchanged week gives an unchanged file:
    # the reader keeps what people write under the signature of the file
    env = {**os.environ, "SOURCE_DATE_EPOCH": "1767225600", "FORCE_SOURCE_DATE": "1"}
    tmp = Path(tempfile.gettempdir()) / f"build-{name}"
    shutil.rmtree(tmp, ignore_errors=True)
    tmp.mkdir()
    try:
        source = tmp / f"{name}.tex"
        source.write_text(topic_tex(week, preamble, groups, names))
        for _ in range(2):
            run = subprocess.run(["xelatex", "-interaction=nonstopmode", "-halt-on-error", f"-output-directory={tmp}", str(source)],
                                 cwd=TEX, env=env, capture_output=True, text=True, errors="replace")
            if run.returncode:
                sys.exit(f"week {week}: xelatex failed\n{run.stdout[-1500:]}")
        starts = {m[1]: int(m[2]) for m in re.finditer(r"\\newlabel\{topic:([^}]*)\}\{\{[^}]*\}\{(\d+)\}", (tmp / f"{name}.aux").read_text())}
        data = (tmp / f"{name}.pdf").read_bytes()
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    pdf = PDF / f"{name}.pdf"
    pdf.write_bytes(data)
    reader = PdfReader(pdf)
    folder = PDF / f"week-{week}"
    folder.mkdir(exist_ok=True)
    entries = []
    for i, (topic, qs) in enumerate(groups):
        first = starts[topic]
        last = starts[groups[i + 1][0]] - 1 if i + 1 < len(groups) else len(reader.pages)
        text = words(pdf, first, last)
        for tag in ("[Ans:", "Source note:"):
            expected = sum(question_tex(q, topic).count(tag) for q in qs)
            if text.count(tag) != expected:
                sys.exit(f"week {week}, {topic}: {text.count(tag)} of {tag!r} in the PDF, {expected} in the source")
        lost = [q["number"] for q in qs if not re.search(rf"(?:^| ){q['number']}\. ", text)]
        if lost:
            sys.exit(f"week {week}, {topic}: questions {lost} are not in the PDF")
        writer = PdfWriter()
        for page in reader.pages[first - 1: last]:
            writer.add_page(page)
        writer.add_metadata({**{k: v for k, v in (reader.metadata or {}).items() if k != "/Producer"},
                             "/Title": f"{reader.metadata.title}: {names[topic]}"})
        writer.compress_identical_objects()
        writer.write(folder / f"{topic}.pdf")
        entries.append({"id": topic, "learningOrder": order[topic], "pages": [first, last], "pdf": str((folder / f"{topic}.pdf").relative_to(ROOT))})
    for old in folder.glob("*.pdf"):
        if old.stem not in starts:
            old.unlink()
    print(f"week {week:2}: {len(counted(questions))} questions, {len(groups)} topics, {len(reader.pages)} pages, {len(data) // 1024} KB")
    return {"week": week, "pdf": str(pdf.relative_to(ROOT)), "version": hashlib.sha256(data).hexdigest()[:12], "topics": entries}


def main():
    weeks = {week: read_week(week) for week in SITE["weeks"]}
    topics, names = classify(weeks)
    questions = [q for _, qs in weeks.values() for q in qs]
    units = counted(questions)
    counts = Counter(u["topic"] for u in units)
    print(f"{len(units)} questions, each with one of {len(topics)} topics: {len(questions)} numbered ones, "
          f"{sum(bool(q['parts']) for q in questions)} of them with {sum(len(q['parts']) for q in questions)} parts")
    if "--check" in sys.argv:
        return
    PDF.mkdir(parents=True, exist_ok=True)
    INDEX.parent.mkdir(exist_ok=True)
    with ThreadPoolExecutor(max(2, (os.cpu_count() or 4) - 2)) as pool:
        built = list(pool.map(lambda w: build_week(w, *weeks[w], topics, names), weeks))
    assert sum(counts.values()) == len(units) == len({u["id"] for u in units}) == sum(len(ANSWER.findall(q["tex"])) for q in questions)
    row = lambda items: "[\n" + ",\n".join("  " + json.dumps(i, ensure_ascii=False, separators=(",", ":")) for i in items) + "\n ]"
    index = [{"id": u["id"], "week": q["week"], "number": q["number"], **({"part": u["part"]} if q["parts"] else {}), "exam": q["exam"],
              "topic": u["topic"], "also": u["also"], "fingerprint": q["fingerprint"] + (f"-{u['part']}" if q["parts"] else "")}
             for q in questions for u in counted([q])]
    INDEX.write_text(f'{{\n "topics": {row([{"id": t["id"], "name": t["name"]} for t in topics])},\n "weeks": {row(built)},\n "questions": {row(index)}\n}}\n')
    json.loads(INDEX.read_text())
    print(f"wrote {INDEX.relative_to(ROOT)}, {INDEX.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
