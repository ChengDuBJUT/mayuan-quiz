#!/usr/bin/env python3
"""把信息检索模板本地化成「马克思主义基本原理」站：改文案、题型标签（含判断题）、占位符、localStorage 前缀。"""
import io
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def edit(path, pairs):
    p = os.path.join(ROOT, path)
    s = io.open(p, encoding="utf-8").read()
    for old, new in pairs:
        if old in s:
            s = s.replace(old, new)
        elif new in s:
            continue
        else:
            raise SystemExit("NOT FOUND in %s: %r" % (path, old[:90]))
    io.open(p, "w", encoding="utf-8").write(s)
    print("  patched", path)


APP = [
    ("/* 信息检索 · 复习站 —— 交互逻辑", "/* 马克思主义基本原理 · 复习站 —— 交互逻辑"),
    ("var TYPE_LABEL = { single: '单选题', multiple: '多选题', blank: '填空题', essay: '简答题', code: '综合应用题' };",
     "var TYPE_LABEL = { single: '单选题', multiple: '多选题', judge: '判断题', blank: '填空题', essay: '简答题', code: '材料分析题' };"),
    ("""  function typeLabel(q) {
    if (!q) return '题目';
    return TYPE_LABEL[q.type] || '题目';
  }""",
     """  function typeLabel(q) {
    if (!q) return '题目';
    if (q.kind === 'judge') return '判断题';
    return TYPE_LABEL[q.type] || '题目';
  }"""),
    ("""        } else if (f.type === 'blank') {
          // 选「填空题」时不含程序填空，避免两类混在一起
          if (q.type !== 'blank' || q.kind === 'program') return false;
        } else if (q.type !== f.type) return false;""",
     """        } else if (f.type === 'blank') {
          // 选「填空题」时不含程序填空，避免两类混在一起
          if (q.type !== 'blank' || q.kind === 'program') return false;
        } else if (f.type === 'judge') {
          if (q.kind !== 'judge') return false;
        } else if (q.type !== f.type || (q.kind === 'judge' && f.type === 'single')) return false;"""),
    ("'<h2>第 ' + chNo + ' 章 · ' + esc(c.title) + '</h2>'",
     "'<h2>' + esc(c.displayTitle || ('第 ' + chNo + ' 章 · ' + c.title)) + '</h2>'"),
    ("'<span class=\"point-desc\">：' + esc(p.desc) + '</span>' +",
     "(p.desc ? '<span class=\"point-desc\">：' + esc(p.desc) + '</span>' : '') +"),
    ("'我在复习信息检索（《信息检索设计与应用》）课程，这道题我已经做过了。请像助教一样帮我把这道题讲透，别再替我重答一遍。'",
     "'我在复习马克思主义基本原理（《马克思主义基本原理（2023年版）》）课程，这道题我已经做过了。请像助教一样帮我把这道题讲透，别再替我重答一遍。'"),
    ("'我在复习信息检索（《信息检索设计与应用》）课程，这道题还没动笔。请像助教一样点一下我思路，先别把答案直接给我。'",
     "'我在复习马克思主义基本原理（《马克思主义基本原理（2023年版）》）课程，这道题还没动笔。请像助教一样点一下我思路，先别把答案直接给我。'"),
    ("(q.type === 'code' ? '综合应用题：在这里写检索式 / 分析要点，写完点「对照参考答案」自评' : '简答题：先自己列要点，再对照参考答案自评')",
     "(q.type === 'code' ? '材料分析题：先在草稿里写原理定位与答题思路，写完点「对照参考答案」自评' : '简答题：先自己列要点，再对照参考答案自评')"),
    ("'placeholder=\"' + (q.type === 'code' ? '在这里写检索式或答题要点…' : '① … ② … ③ …') + '\">' +",
     "'placeholder=\"' + (q.type === 'code' ? '在这里写材料分析的原理与答题思路…' : '① … ② … ③ …') + '\">' +"),
    ("'<span class=\"big-tag\">' + (g.kind === 'qa' ? '简答题' : '综合应用题') + '</span>' +",
     "'<span class=\"big-tag\">' + (g.tag || (g.kind === 'qa' ? '简答题' : '综合应用题')) + '</span>' +"),
    ("(g.kind === 'qa' ? '先写自己的要点，再对照参考答案…' : '先写检索式或答题要点，再对照参考答案…')",
     "(g.placeholder || '先写要点，再对照参考答案…')"),
    ("(q.page ? ' · 课件 P' + esc(q.page) : ' · 课件第 ' + q.chapter + ' 章') + '</p>';",
     "(q.page ? ' · 课件 P' + esc(q.page) : ' · 章节精读') + '</p>';"),
]

BANK_META_OLD = """      note.innerHTML = '题库共 <b>' + BANK.length + '</b> 道：单选 ' + c.single + ' · 多选 ' + c.multiple +
        ' · 填空 ' + c.blank + ' · 简答 ' + c.essay + ' · 综合应用 ' + c.code +
        '（6 章：文献类型与著录 / 检索式与策略 / CNKI·WOS·专利 / EndNote / 选题与综述）；' +
        '单选、多选、填空即时判分，简答与综合应用对照参考答案自评。' +
        '<br><b>考试题型：</b>选择题 15×2=30 分 / 简答题 4×10=40 分 / 综合应用题 1×30=30 分——综合应用常分四问、四问侧重不同。';"""
BANK_META_NEW = """      note.innerHTML = '题库共 <b>' + BANK.length + '</b> 道：单选 ' + (c.single - judge) + ' · 判断 ' + judge +
        ' · 多选 ' + c.multiple + ' · 简答 ' + c.essay + ' · 材料分析 ' + c.code +
        '（导论 + 七章：世界的物质性 / 实践与认识 / 人类社会 / 资本主义本质 / 资本主义发展 / 社会主义 / 共产主义）；' +
        '单选、多选、判断即时判分，材料分析与简答对照参考答案自评。' +
        '<br><b>考试题型：</b>单选 15×2=30 分 / 多选 5×2=10 分 / 判断 10×1=10 分 / 材料分析 3 道=50 分（闭卷 100 分）。';"""

TIP_OLD = """      tip.textContent = '「题量」只决定一次做多少题，题库是当前筛选下的全部题目（共 ' + BANK.length +
        ' 道）。选 20/30/50/100 就是分组练，一组做完点「再来一组」接着刷没做过的。单选 / 多选 / 填空即时判分；' +
        '简答 / 综合应用写完点「对照参考答案」，自己点「会做 / 不会」——点「不会」自动进错题本。';"""
TIP_NEW = """      tip.textContent = '「题量」只决定一次做多少题，题库是当前筛选下的全部题目（共 ' + BANK.length +
        ' 道）。选 20/30/50/100 就是分组练，一组做完点「再来一组」接着刷没做过的。单选 / 多选 / 判断即时判分；' +
        '材料分析 / 简答写完点「对照参考答案」，自己点「会做 / 不会」——点「不会」自动进错题本。';"""

APP += [
    ("    var c = { single: 0, multiple: 0, blank: 0, essay: 0, code: 0 };\n    BANK.forEach(function (q) { if (c[q.type] != null) c[q.type]++; });",
     "    var c = { single: 0, multiple: 0, blank: 0, essay: 0, code: 0 };\n    var judge = 0;\n    BANK.forEach(function (q) { if (c[q.type] != null) c[q.type]++; if (q.kind === 'judge') judge++; });"),
    (BANK_META_OLD, BANK_META_NEW),
    (TIP_OLD, TIP_NEW),
]

HTML = [
    ("<title>信息检索 · 复习站</title>", "<title>马克思主义基本原理 · 复习站</title>"),
    ("localStorage.getItem('irq-theme')", "localStorage.getItem('mayq-theme')"),
    ("styles.css?v=20261218a", "styles.css?v=20261228a"),
    ("<h1>信息检索 · 复习站</h1>", "<h1>马克思主义基本原理 · 复习站</h1>"),
    ("《信息检索设计与应用》期末串讲 · 第 1–3、5 章 · 章节精读 + 题库（单选 / 多选 / 填空 / 简答 / 综合应用）",
     "《马克思主义基本原理（2023年版）》· 期末复习 · 章节精读 + 题库（单选 / 多选 / 判断 / 材料分析 / 简答）"),
    ("按章浏览串讲 PPT 的结构化知识点：本章关键词、各小节要点、速查表与格式模板，先读懂章节再刷题。",
     "按章浏览导论 + 七章知识卡：串讲考试定位、重点批注、34 张易混辨析表与关键概念速查——先读懂章节再刷题。"),
    ("考试题型：选择题 15×2=30 分 / 简答题 4×10=40 分 / 综合应用题 1×30=30 分（卷面 80% + 平时 20%）。单选 / 多选 / 填空即时判分；简答先自己列要点，综合应用先写检索式或方案，再对照参考答案自评「会做 / 不会」。错题、收藏、草稿和进度只存本机浏览器，不上传。",
     "考试题型：单选 15×2=30 分 / 多选 5×2=10 分 / 判断 10×1=10 分 / 材料分析 3 道=50 分（闭卷 100 分）。单选 / 多选 / 判断即时判分；材料分析与简答先写要点，再对照参考答案自评「会做 / 不会」。错题、收藏、草稿和进度只存本机浏览器，不上传。"),
    ("""            <option value="single">单选题</option>
            <option value="multiple">多选题</option>
            <option value="blank">填空题</option>
            <option value="essay">简答题</option>
            <option value="code">综合应用题</option>""",
     """            <option value="single">单选题</option>
            <option value="multiple">多选题</option>
            <option value="judge">判断题</option>
            <option value="essay">简答题</option>
            <option value="code">材料分析题</option>"""),
    ("""                <option value="single">单选</option>
                <option value="multiple">多选</option>
                <option value="blank">填空</option>
                <option value="essay">简答</option>
                <option value="code">综合应用</option>""",
     """                <option value="single">单选</option>
                <option value="multiple">多选</option>
                <option value="judge">判断</option>
                <option value="essay">简答</option>
                <option value="code">材料分析</option>"""),
    ("「题量」只决定一次做多少题，题库是当前筛选下的全部题目。单选 / 多选 / 填空即时判分；简答 / 综合应用写完点「对照参考答案」自评。",
     "「题量」只决定一次做多少题，题库是当前筛选下的全部题目。单选 / 多选 / 判断即时判分；材料分析 / 简答写完点「对照参考答案」自评。"),
    ("对应期末的简答题（4×10）与综合应用题（1×30，常分四问）：先自己写要点或检索式，再展开参考答案对照——写不出来的地方就是复习重点。",
     "对应期末 3 道材料分析题（50 分）与简答 / 论述训练：先自己写原理与要点，再展开参考答案对照——写不出来的地方回到「章节精读」补对应知识卡。"),
    ("数据源：《信息检索设计与应用》期末串讲 PPT（第 1–3、5 章）与课堂文字说明",
     "数据源：《马原复习平台》（2023 年版教材知识卡 + 511 题精选考题 + 34 张辨析表 + 串讲）"),
    ("<script src=\"data/bank_meta.js?v=20261218a\"></script>", "<script src=\"data/bank_meta.js?v=20261228a\"></script>"),
    ("<script src=\"data/review.js?v=20261218a\"></script>", "<script src=\"data/review.js?v=20261228a\"></script>"),
    ("<script src=\"data/questions.js?v=20261218a\"></script>", "<script src=\"data/questions.js?v=20261228a\"></script>"),
    ("<script src=\"data/labs.js?v=20261218a\"></script>", "<script src=\"data/labs.js?v=20261228a\"></script>"),
    ("<script src=\"app.js?v=20261218a\"></script>", "<script src=\"app.js?v=20261228a\"></script>"),
]

CSS = [
    (".section-summary { color: var(--muted); font-size: 14px; margin: 0 0 14px; }",
     ".section-summary { color: var(--muted); font-size: 14px; margin: 0 0 14px; white-space: pre-line; }"),
    (".q-stem { font-size: 16px; line-height: 1.8; margin: 0 0 18px; }",
     ".q-stem { font-size: 16px; line-height: 1.8; margin: 0 0 18px; white-space: pre-line; }"),
]


def main():
    edit("app.js", APP)
    p = os.path.join(ROOT, "app.js")
    s = io.open(p, encoding="utf-8").read()
    s = s.replace("irq-", "mayq-").replace("info-quiz", "mayuan-quiz")
    io.open(p, "w", encoding="utf-8").write(s)
    print("  prefix irq- -> mayq-, info-quiz -> mayuan-quiz")
    edit("styles.css", CSS)
    edit("index.html", HTML)


if __name__ == "__main__":
    main()
