#!/usr/bin/env python3
"""把 tools/source/mayuan_source.json 转成站点使用的四个数据文件。

源数据来自《马原复习平台》单文件 HTML（《马克思主义基本原理（2023年版）》+ 精选考题 + 串讲）：
  - CHAPTERS 8 章（导论 + 第一章～第七章）知识卡、串讲标注、星级
  - QUESTIONS 511 题（单选 239 / 多选 179 / 判断 45 / 简答 27 / 材料分析 21）
  - GLOSSARY 8 组关键概念、COMPARE 34 张易混辨析表、EXAM 考试结构

映射：
  单选/多选 → 即时判分；判断 → 单选（A. 正确 / B. 错误）即时判分
  简答 → essay 自评；材料分析 → code 自评
  REVIEW_DATA : 每张知识卡 → 小节（正文 + 串讲标注）+ 易混辨析表 + 关键概念速查
  EXAM_BIG    : 材料分析 21 题 + 简答 27 题
"""
import itertools
import json
import math
import os
import re
from collections import Counter, defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DATA = os.path.join(ROOT, "data")
SRC = os.path.join(HERE, "source", "mayuan_source.json")

LETTERS = "ABCDEFGH"
TYPE_MAP = {"单选": "single", "多选": "multiple", "判断": "single", "简答": "essay", "材料分析": "code"}

SUB_MAP = {
    "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄", "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉",
    "n": "ₙ", "i": "ᵢ", "j": "ⱼ", "k": "ₖ", "x": "ₓ", "a": "ₐ", "e": "ₑ", "o": "ₒ", "p": "ₚ",
    "t": "ₜ", "u": "ᵤ", "v": "ᵥ", "r": "ᵣ", "m": "ₘ", "s": "ₛ", "l": "ₗ", "h": "ₕ", "y": "ᵧ",
}
SUP_MAP = {
    "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹",
    "n": "ⁿ", "i": "ⁱ", "+": "⁺", "-": "⁻", "−": "⁻", "(": "⁽", ")": "⁾",
}


def convert_scripts(s, table, marker):
    if all(ch in table for ch in s):
        return "".join(table[ch] for ch in s)
    return marker + "(" + s + ")"


def mathify(s):
    s = str(s or "")
    s = re.sub(r"_\{([^{}]{1,24})\}", lambda m: convert_scripts(m.group(1), SUB_MAP, "_"), s)
    s = re.sub(r"\^\{([^{}]{1,24})\}", lambda m: convert_scripts(m.group(1), SUP_MAP, "^"), s)
    return s


def clean(s):
    s = str(s or "")
    s = re.sub(r"<br\s*/?>", "\n", s, flags=re.I)
    s = re.sub(r"<div\s+class=['\"]fbox[^'\"]*['\"]>", "\n▸ ", s, flags=re.I)
    s = re.sub(r"</div>", "\n", s, flags=re.I)
    s = re.sub(r"</?(b|strong|i|em|span|p|u)>", "", s, flags=re.I)
    s = re.sub(r"<[^>]+>", "", s)
    import html
    s = html.unescape(s)
    s = mathify(s)
    s = s.replace("\r\n", "\n").replace("\r", "\n")
    s = re.sub(r"[ \t]+\n", "\n", s)
    s = re.sub(r"\n{3,}", "\n\n", s)
    return s.strip()


def jdump(obj, indent=1):
    return json.dumps(obj, ensure_ascii=False, indent=indent)


def write_js(path, header, varname, obj):
    with open(path, "w", encoding="utf-8") as f:
        f.write("/* %s */\n" % header)
        f.write("window.%s = %s;\n" % (varname, jdump(obj)))
    print("  写出", os.path.basename(path), os.path.getsize(path), "bytes")


def opt_lines(notes, right_idx):
    lines = []
    for i, note in enumerate(notes or []):
        note = clean(note)
        if not note:
            continue
        note = re.sub(r"^(正确|错误|应选|不选|对|错)[。.：:、]\s*", "", note)
        mark = "✓" if i in right_idx else "✗"
        lines.append(LETTERS[i] + ". " + mark + " " + note)
    return "\n".join(lines)


def tf_answer(q):
    """判断题答案以解析首句为准：源数据里有一批辨析题改编的判断题 answer 与解析相反。"""
    ref = clean(q.get("ansRef"))
    head = ref[:12]
    if head.startswith("正确") or head.startswith("对"):
        return "A"
    if head.startswith("错误") or "不准确" in head or head.startswith("错"):
        return "B"
    ans = q.get("answer")
    return "A" if ans == 0 else "B"


def split_points(text):
    t = clean(text)
    if not t:
        return []
    parts = [p.strip(" -·\n") for p in re.split(r"\n+", t) if p.strip(" -·\n")]
    if len(parts) <= 1:
        parts = [p.strip() for p in re.split(r"(?=【)", t) if p.strip()]
    if len(parts) <= 1:
        parts = [p.strip() for p in re.split(r"(?=[①②③④⑤⑥⑦])", t) if p.strip()]
    return parts


def build_questions(cdata):
    bank = []
    stats = Counter()
    ch_names = {c["id"]: clean(c.get("name")) for c in cdata["CHAPTERS"]}
    for q in cdata["QUESTIONS"]:
        cid = q.get("ch")
        qt = q.get("type", "单选")
        st = TYPE_MAP.get(qt, "essay")
        lv = q.get("level") or 1
        level = "必考" if q.get("core") else ("重点" if lv >= 2 else "基础")
        stem = clean(q.get("stem"))
        if st == "code":
            mat = clean(q.get("material"))
            stem = (mat + "\n\n" + stem).strip() if mat else stem
        item = {
            "id": str(q["id"]),
            "chapter": cid,
            "chapterTitle": ch_names.get(cid, ""),
            "type": st,
            "level": level,
            "stem": stem,
        }
        notes = q.get("optNotes") or []
        ans = q.get("answer")
        ref = clean(q.get("ansRef"))

        if qt == "判断":
            letter = tf_answer(q)
            item["kind"] = "judge"
            item["options"] = ["A. 正确", "B. 错误"]
            item["answer"] = letter
            item["analysis"] = ref or "A. 正确\nB. 错误"

        elif st in ("single", "multiple"):
            bodies = [clean(o) for o in (q.get("options") or [])]
            item["options"] = [LETTERS[i] + ". " + o for i, o in enumerate(bodies)]
            idxs = []
            if st == "single":
                if isinstance(ans, list):
                    ans = ans[0] if ans else 0
                if isinstance(ans, int) and 0 <= ans < len(bodies):
                    idxs = [ans]
                item["answer"] = LETTERS[idxs[0]] if idxs else "A"
            else:
                if isinstance(ans, list):
                    idxs = sorted({i for i in ans if isinstance(i, int) and 0 <= i < len(bodies)})
                item["answer"] = [LETTERS[i] for i in idxs]
                item["answerText"] = "、".join(LETTERS[i] + ". " + bodies[i] for i in idxs)
            extra = opt_lines(notes, set(idxs))
            if ref and extra:
                analysis = ref + "\n" + extra
            elif ref:
                analysis = ref
            elif extra:
                analysis = extra
            else:
                if st == "single" and idxs:
                    analysis = "正确答案：" + LETTERS[idxs[0]] + ". " + bodies[idxs[0]] + "。原题未附逐项解析，可结合本章知识点与教材理解。"
                else:
                    analysis = "正确答案：" + "、".join(LETTERS[i] + ". " + bodies[i] for i in idxs) + "。原题未附逐项解析，可结合本章知识点与教材理解。"
            item["analysis"] = analysis

        else:  # 简答 / 材料分析：自评
            item["answerText"] = ref
            item["analysis"] = clean(q.get("idea"))

        if not str(item.get("analysis") or "").strip():
            item["analysis"] = "（原题未附解析，可结合参考答案与教材理解）"
        bank.append(item)
        stats[st] += 1
    return bank, stats


def build_review(cdata, questions):
    gloss_by_ch = {}
    for i, g in enumerate(cdata.get("GLOSSARY") or [], 1):
        gloss_by_ch[i] = g.get("items") or []
    comp_by_ch = {x.get("ch"): x.get("tables") or [] for x in (cdata.get("COMPARE") or [])}

    review = []
    for c in cdata["CHAPTERS"]:
        cid = c["id"]
        qn = sum(1 for q in questions if q["chapter"] == cid)
        sections = []
        for i, card in enumerate(c["cards"], 1):
            points = []
            note = card.get("note") or {}
            if note.get("text"):
                points.append({"term": clean(note.get("b") or "提示"), "desc": clean(note.get("text"))})
            sec = {
                "id": "%d.%d" % (cid, i),
                "title": clean(card.get("t")),
                "summary": clean(card.get("body")),
                "points": points,
            }
            tags = [clean(t) for t in (card.get("tags") or []) if clean(t)]
            if tags:
                sec["tips"] = ["标签：" + "、".join(tags)]
            sections.append(sec)

        for j, tb in enumerate(comp_by_ch.get(cid) or [], 1):
            head = [clean(h) for h in (tb.get("head") or [])]
            pts = []
            for row in (tb.get("rows") or []):
                cells = [clean(x) for x in row]
                if not cells:
                    continue
                if len(cells) == 1:
                    pts.append({"term": cells[0], "desc": ""})
                else:
                    parts = []
                    for k in range(1, len(cells)):
                        h = head[k] if k < len(head) else "对照"
                        parts.append(h + "：" + cells[k])
                    pts.append({"term": cells[0], "desc": "；".join(parts)})
            sec = {
                "id": "%d.T%d" % (cid, j),
                "title": "易混辨析 · " + clean(tb.get("t")),
                "summary": clean(tb.get("tip")),
                "points": pts,
            }
            sections.append(sec)

        g_items = gloss_by_ch.get(cid) or []
        if g_items:
            sections.append({
                "id": "%d.G" % cid,
                "title": "关键概念速查",
                "summary": "考前把这几个概念的定义、别称和一句辨析默写一遍。",
                "points": [{"term": clean(it.get("s")), "desc": (clean(it.get("n")) + "：" + clean(it.get("d"))).strip("：")}
                           for it in g_items],
            })

        label = clean(c.get("label"))
        name = clean(c.get("name"))
        display = (label + " · " + name) if label and label != name else name
        grid_title = ("导论：" + name) if label == "导论" else name
        review.append({
            "chapter": cid,
            "title": grid_title,
            "displayTitle": display,
            "short": clean(c.get("short") or name),
            "goals": [clean(c.get("exam"))] if c.get("exam") else [],
            "ideology": "",
            "sections": sections,
            "stars": c.get("stars", 3),
            "flow": "",
            "questionCount": qn,
        })
    return review


def _norm(s):
    return re.sub(r"[\s\W_]+", "", str(s or ""), flags=re.U)


def _bigrams(s):
    t = _norm(s)
    return set(t[i:i + 2] for i in range(len(t) - 1))


def build_refs(cdata, questions, review):
    """把每题映射到「章节精读」里最贴合的一行知识要点。

    章节精读每一小节的可定位行有两种：
      - kind='s'：summary 按换行拆出的正文行（知识卡正文 / 辨析表 tip）
      - kind='p'：points 里的每条列表项（串讲批注 / 辨析表行 / 概念速查）
    评分以源题 kw 关键词的精确命中（按词频 IDF 加权）为主，辅以题干/解析二元组的
    IDF 相似度；优先同章，仅当跨章命中同章没有的稀有术语时才跨章定位。
    知识卡未直接覆盖的真题仍给出最接近的一行，并标 match='related' 以示区别。
    """
    lines = []
    for c in review:
        for sec in c["sections"]:
            for i, text in enumerate(sec["summary"].split("\n")):
                if text.strip():
                    lines.append({"ch": c["chapter"], "sec": sec["id"], "kind": "s", "idx": i,
                                  "text": text.strip(), "title": sec["title"]})
            for i, p in enumerate(sec.get("points", [])):
                text = (p["term"] + ("：" + p["desc"] if p.get("desc") else "")).strip()
                if text:
                    lines.append({"ch": c["chapter"], "sec": sec["id"], "kind": "p", "idx": i,
                                  "text": text, "title": sec["title"]})
    pre = []
    for l in lines:
        b = _bigrams(l["text"])
        bt = _bigrams(l["title"])
        nt = _norm(l["text"])
        nti = _norm(l["title"])
        pre.append((b, bt, nt, nti))
    N = len(lines)
    df = Counter()
    for b, bt, _, _ in pre:
        for x in b | bt:
            df[x] += 1
    idf = {x: math.log((N + 1) / (v + 1)) + 1 for x, v in df.items()}
    tok_cache = {}

    def token_stat(tok):
        if tok not in tok_cache:
            v = sum(1 for _, _, nt, nti in pre if tok in nt or tok in nti)
            tok_cache[tok] = (math.log((N + 1) / (v + 1)) / math.log(N + 1), v)
        return tok_cache[tok]

    by_ch = defaultdict(list)
    for i, l in enumerate(lines):
        by_ch[l["ch"]].append(i)
    source_q = {str(q["id"]): q for q in cdata["QUESTIONS"]}

    def score(qobj, i, kw, kw_tokens):
        l = lines[i]
        b, bt, nt, nti = pre[i]
        qb = _bigrams(kw + " " + qobj["stem"][:300] + " " + str(qobj.get("analysis") or "")[:160])
        kwb = _bigrams(kw)
        sc = 0.0
        exact = 0
        rare = set()
        for k in kw_tokens:
            idfw, v = token_stat(k)
            if k in nt:
                exact += 1
                sc += 12.0 * (1.0 + 3.0 * idfw) * (1 + 0.25 * min(len(k), 8))
                if len(k) >= 3 and v <= 12:
                    rare.add(k)
            if k in nti:
                sc += 7.2 * (1.0 + 2.0 * idfw)
        sc += sum(idf[x] for x in kwb if x in b) * 1.2
        sc += sum(idf[x] for x in qb if x in b) * 0.35 / (1 + math.sqrt(len(b)) / 14)
        if l["ch"] == qobj["chapter"]:
            sc += 14.0
        if l["kind"] == "s":
            sc += 5.0  # 正文行优先于批注行，除非批注精确命中
        return sc, exact, rare

    refs = {}
    for q in questions:
        sq = source_q.get(q["id"], {})
        raw_kw = sq.get("kw") or (q["stem"][:120] + " " + str(q.get("analysis") or "")[:80])
        kw_tokens = [_norm(k) for k in str(raw_kw).split() if 2 <= len(_norm(k)) <= 14]
        kw = " ".join(kw_tokens)
        scored = []
        for i in range(len(lines)):
            v, ex, rh = score(q, i, kw, kw_tokens)
            scored.append((v, ex, rh, i))
        scored.sort(reverse=True)
        glob = scored[0]
        loc = max((t for t in scored if lines[t[3]]["ch"] == q["chapter"]), key=lambda t: t[0])
        chosen = glob if ((glob[2] - loc[2]) or
                          (glob[0] > loc[0] * 1.35 and glob[1] >= loc[1])) else loc
        l = lines[chosen[3]]
        refs[q["id"]] = {
            "ch": l["ch"], "sec": l["sec"], "kind": l["kind"], "idx": l["idx"],
            "match": "exact" if chosen[1] >= 1 else "related",
        }
    return refs


def short_title(stem, limit=26):
    s = re.sub(r"\s+", " ", clean(stem))
    return s if len(s) <= limit else s[:limit] + "…"


def build_big(cdata, refs=None):
    mats = [q for q in cdata["QUESTIONS"] if q.get("type") == "材料分析"]
    essa = [q for q in cdata["QUESTIONS"] if q.get("type") == "简答"]
    refs = refs or {}

    def mk_items(qs, prefix, use_src_title=False):
        out = []
        for q in qs:
            stem = clean(q.get("stem"))
            mat = clean(q.get("material"))
            ask = (mat + "\n\n" + stem).strip() if mat else stem
            title = clean(q.get("src")) if use_src_title else ""
            if not title:
                title = short_title(stem or mat, 26)
            out.append({
                "id": prefix + "-" + q["id"],
                "title": title,
                "ask": ask,
                "points": split_points(q.get("idea")),
                "answer": clean(q.get("ansRef")),
                "note": "来源：%s；分值：%s 分" % (clean(q.get("src")), q.get("pts", "—")),
                "ref": refs.get(str(q["id"])),
            })
        return out

    groups = [
        {
            "id": "big-M", "kind": "qa", "tag": "材料分析", "title": "材料分析题", "short": "材料分析",
            "desc": "对应期末 3 道材料分析题（共 50 分）：哲学方向（概念易混）、政治经济学（★）、开放题（原理与中国国情结合）。先写原理定位与答题思路，再对照参考答案。",
            "placeholder": "先写原理定位与答题思路，再对照参考答案…",
            "items": mk_items(mats, "big-M", use_src_title=True),
        },
        {
            "id": "big-E", "kind": "qa", "tag": "简答", "title": "简答题", "short": "简答",
            "desc": "按章整理简答题（含开放题），先写要点再对照参考答案；「考试题型」里简答并入材料分析/简答口径。",
            "placeholder": "先写要点，再对照参考答案…",
            "items": mk_items(essa, "big-E"),
        },
    ]
    return {
        "updated": "2026-12-28",
        "title": "考试大题",
        "intro": "对应期末 3 道材料分析题（50 分）与简答/论述训练：先自己在纸上写原理与要点，再展开参考答案对照；写不出的地方回到「章节精读」补对应知识卡。",
        "groups": groups,
    }


def main():
    cdata = json.load(open(SRC, encoding="utf-8"))
    questions, stats = build_questions(cdata)
    review = build_review(cdata, questions)
    refs = build_refs(cdata, questions, review)
    for q in questions:
        q["ref"] = refs.get(q["id"])
    big = build_big(cdata, refs)

    exam = cdata.get("EXAM") or {}
    parts = exam.get("parts") or []
    tips = [clean(exam.get("total"))] if exam.get("total") else []
    for p in parts:
        tips.append("%s（%s）：%s" % (clean(p.get("name")), clean(p.get("pts")), clean(p.get("desc"))))
    tips.extend(clean(t) for t in (exam.get("tips") or []) if clean(t))

    meta = {
        "title": "马克思主义基本原理 · 复习站",
        "subtitle": "《马克思主义基本原理（2023年版）》· 期末复习",
        "examTips": tips,
        "exam": {
            "title": "考试题型与分值",
            "items": [
                {"type": "单项选择题", "count": 15, "score": 30, "share": 30},
                {"type": "多项选择题", "count": 5, "score": 10, "share": 10},
                {"type": "判断题", "count": 10, "score": 10, "share": 10},
                {"type": "材料分析题", "count": 3, "score": 50, "share": 50},
            ],
            "note": clean(exam.get("total")) + "。材料分析 3 个方向：哲学（概念易混，如唯物史观≠唯物主义）／政治经济学（★）／较为开放的题（原理与中国国情相结合）。",
        },
        "source": "《马原复习平台》单文件 HTML（2023 年版教材知识卡 + 511 题精选考题 + 34 张辨析表 + 串讲）",
        "counts": dict(stats),
        "judge": sum(1 for q in questions if q.get("kind") == "judge"),
        "total": len(questions),
    }

    header = "自动生成，请勿手改。来源 tools/source/mayuan_source.json → python tools/build_mayuan.py"
    write_js(os.path.join(DATA, "questions.js"), header, "PPT_QUESTIONS", questions)
    write_js(os.path.join(DATA, "review.js"), header, "REVIEW_DATA", review)
    write_js(os.path.join(DATA, "bank_meta.js"), header, "BANK_META", meta)
    write_js(os.path.join(DATA, "labs.js"), header, "EXAM_BIG", big)

    print("题库合计 %d 题：%s" % (len(questions), dict(stats)))
    print("章节 %d 章 / 小节 %d 个 / 知识点 %d 个" % (
        len(review), sum(len(c["sections"]) for c in review),
        sum(len(s.get("points", [])) for c in review for s in c["sections"])))
    print("考试大题 %d 组 / %d 题" % (len(big["groups"]), sum(len(g["items"]) for g in big["groups"])))


if __name__ == "__main__":
    main()
