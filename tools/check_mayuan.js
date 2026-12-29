/* 马克思主义基本原理复习站验收：node tools/check_mayuan.js [url]
   覆盖：数据层 / 章节精读（知识卡+辨析表+概念速查）/ 单选多选判断判分 / 判断题答案归一 /
        逐选项解析 / 材料分析与简答自评 / 看答案进错题 / 选项乱序 / 题型筛选 / 统计 /
        考试大题（材料分析+简答）/ AI prompt / localStorage 隔离 / 控制台零错误 */
const puppeteer = require('C:/Users/djej/.workbuddy/binaries/node/workspace/node_modules/puppeteer');
const URL = process.argv[2] || 'http://127.0.0.1:8898/index.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ok = [], bad = [];
function check(cond, label, detail) {
  (cond ? ok : bad).push(label + (detail !== undefined ? ' → ' + detail : ''));
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true, args: ['--no-sandbox']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1360, height: 1000 });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.goto(URL, { waitUntil: 'networkidle0' });
  await sleep(400);

  // ---------- 1. 数据层 ----------
  const d = await page.evaluate(() => {
    const R = window.REVIEW_DATA || [], Q = window.PPT_QUESTIONS || [], B = window.EXAM_BIG || {}, M = window.BANK_META || {};
    const cnt = t => Q.filter(q => q.type === t).length;
    const allText = Q.map(q => (q.stem || '') + (q.answerText || '') + ((q.options || []).join(' ')) + (q.analysis || '')).join('\n') +
      R.map(c => c.title + c.sections.map(s => s.title + (s.summary || '') + (s.tips || []).join(' ') + (s.points || []).map(p => p.term + p.desc).join(' ')).join(' ')).join('\n');
    const judgeQs = Q.filter(q => q.kind === 'judge');
    return {
      chapters: R.length,
      chapterIds: R.map(c => c.chapter),
      sections: R.reduce((s, c) => s + (c.sections || []).length, 0),
      points: R.reduce((s, c) => s + c.sections.reduce((t, x) => t + (x.points || []).length, 0), 0),
      compareSections: R.reduce((s, c) => s + c.sections.filter(x => x.title.includes('易混辨析')).length, 0),
      glossSections: R.reduce((s, c) => s + c.sections.filter(x => x.title.includes('关键概念速查')).length, 0),
      total: Q.length,
      single: cnt('single'), multiple: cnt('multiple'), essay: cnt('essay'), code: cnt('code'),
      judge: judgeQs.length, pureSingle: cnt('single') - judgeQs.length,
      metaTotal: M.total, metaCounts: M.counts, metaJudge: M.judge, examItems: ((M.exam || {}).items || []).length,
      metaTips: (M.examTips || []).length,
      covered: new Set(Q.map(q => q.chapter)).size,
      uniqueIds: new Set(Q.map(q => q.id)).size,
      badOpts: Q.filter(q => ['single', 'multiple'].includes(q.type) &&
        (!Array.isArray(q.options) || q.options.some(o => !/^[A-H]\.\s*\S/.test(o)))).length,
      badAns: Q.filter(q => q.type === 'single' && !/^[A-H]$/.test(q.answer)).length,
      badMulti: Q.filter(q => q.type === 'multiple' && !(Array.isArray(q.answer) && q.answer.length >= 2)).length,
      noAnalysis: Q.filter(q => !String(q.analysis || '').trim()).length,
      dangling: Q.filter(q => /[，,]\s*其中$/.test(String(q.stem || '').trim())).map(q => q.id),
      q540: (Q.find(q => q.id === '5-真40') || {}).stem || '',
      singleNotes: Q.filter(q => q.type === 'single' && q.kind !== 'judge' && /(^|\n)A\.\s/.test(q.analysis || '')).length,
      multiNotes: Q.filter(q => q.type === 'multiple' && /(^|\n)A\.\s/.test(q.analysis || '')).length,
      noAnswerText: Q.filter(q => ['essay', 'code'].includes(q.type) && !String(q.answerText || '').trim()).length,
      judgeBad: judgeQs.filter(q => !['A', 'B'].includes(q.answer) || !/^(正确|错误|这一说法|这个观点)/.test(q.analysis || '')).length,
      judgeFixed: judgeQs.filter(q => q.id === '3-真60' && q.answer === 'B').length + judgeQs.filter(q => q.id === '3-真63' && q.answer === 'A').length,
      bigGroups: (B.groups || []).length,
      bigItems: (B.groups || []).reduce((s, g) => s + (g.items || []).length, 0),
      bigTags: (B.groups || []).map(g => g.tag || ''),
      bigCounts: (B.groups || []).map(g => (g.items || []).length),
      materialHasMat: Q.filter(q => q.type === 'code' && ((q.stem || '').includes('【材料') || (q.stem || '').length > 100 || (q.stem || '').includes('材料'))).length,
      flags: {
        intro: allText.includes('空想社会主义') && allText.includes('鲜明特征') && allText.includes('两个结合'),
        material: allText.includes('世界的物质性') && allText.includes('对立统一规律') && allText.includes('矛盾的同一性'),
        practice: allText.includes('实践') && allText.includes('认识') && allText.includes('真理'),
        history: allText.includes('唯物史观') && allText.includes('人民群众') && allText.includes('新质生产力'),
        economy: allText.includes('商品二因素') && allText.includes('剩余价值') && allText.includes('价值规律'),
        monopoly: allText.includes('金融资本') && allText.includes('垄断价格') && allText.includes('经济全球化'),
        socialism: allText.includes('两个必然') && allText.includes('两个决不会') && allText.includes('共产主义'),
        compare: allText.includes('易混辨析') && allText.includes('唯物史观') && allText.includes('唯物主义')
      },
      body: document.body.innerText
    };
  });
  check(d.chapters === 8, '8 个章节（导论 + 七章）', d.chapters);
  check(d.chapterIds.join(',') === '1,2,3,4,5,6,7,8', '章号 1–8', d.chapterIds.join(','));
  check(d.total === 511, '题库 511 题', d.total);
  check(d.single === 284 && d.multiple === 179 && d.essay === 27 && d.code === 21,
    '题型分布 284(含判断45)/179/27/21', [d.single, d.multiple, d.essay, d.code].join('/'));
  check(d.judge === 45 && d.pureSingle === 239, '判断 45 / 纯单选 239', d.judge + '/' + d.pureSingle);
  check(d.metaTotal === d.total && d.metaCounts.single === d.single && d.metaCounts.code === d.code && d.metaJudge === d.judge,
    '元信息题量/分题型一致', d.metaTotal + '/' + d.metaJudge);
  check(d.examItems === 4 && d.metaTips >= 10, '考试题型 4 项、范围提示齐全', d.examItems + '/' + d.metaTips);
  check(d.covered === 8, '题库覆盖 8 章', d.covered);
  check(d.uniqueIds === d.total, '题目 ID 唯一', d.uniqueIds);
  check(d.badOpts === 0, '选择/多选选项带 A. 前缀', d.badOpts);
  check(d.badAns === 0, '单选答案为字母', d.badAns);
  check(d.badMulti === 0, '多选答案为 ≥2 个字母数组', d.badMulti);
  check(d.noAnalysis === 0, '每题都有解析/思路', d.noAnalysis);
  check(d.dangling.length === 0 && d.q540.includes('必经阶段'), '无「，其中」悬空题干（5-真40 已补全）',
    d.dangling.join(',') || d.q540.slice(-24));
  check(d.singleNotes === 197 && d.multiNotes === 170, '有逐选项解析的单选 197 / 多选 170', d.singleNotes + '/' + d.multiNotes);
  check(d.noAnswerText === 0, '简答/材料分析均有参考答案', d.noAnswerText);
  check(d.judgeBad === 0, '判断题答案与解析一致', d.judgeBad);
  check(d.judgeFixed === 2, '源数据错位的判断题已按解析纠正（3-真60/3-真63）', d.judgeFixed);
  check(d.points >= 190, '知识点数量 ≥190', d.points);
  check(d.compareSections === 34, '34 张易混辨析表已入章节精读', d.compareSections);
  check(d.glossSections === 8, '8 章都有关键概念速查', d.glossSections);
  check(d.bigGroups === 2 && d.bigItems === 48, '大题 2 组 48 题', d.bigGroups + '/' + d.bigItems);
  check(d.bigTags.join(',') === '材料分析,简答', '大题分组标签：材料分析 / 简答', d.bigTags.join(','));
  check(d.bigCounts.join(',') === '21,27', '大题分组 21/27', d.bigCounts.join(','));
  check(d.materialHasMat >= 20, '材料分析题干基本都带材料', d.materialHasMat);
  check(d.flags.intro && d.flags.material && d.flags.practice, '导论/唯物论辩证法/认识论内容在');
  check(d.flags.history && d.flags.economy && d.flags.monopoly, '唯物史观/政治经济学/垄断内容在');
  check(d.flags.socialism && d.flags.compare, '科学社会主义/易混辨析内容在');
  check(!/信息检索|C语言|C 语言|谭浩强|宏观经济学|马工程|MySQL|概率论/.test(d.body), '首页无其他课程残留文案');

  // ---------- 2. 章节精读 ----------
  await page.evaluate(() => window.PPR.openChapter(5));
  await sleep(220);
  const rev = await page.evaluate(() => {
    const el = document.getElementById('review-detail-body');
    return {
      visible: !document.getElementById('review-detail').classList.contains('hidden'),
      title: el.querySelector('.detail-head h2') ? el.querySelector('.detail-head h2').textContent : '',
      sections: el.querySelectorAll('.section-block').length,
      points: el.querySelectorAll('.point-list li').length,
      tips: el.querySelectorAll('.tips-box .tip').length,
      text: el.innerText.slice(0, 3000)
    };
  });
  check(rev.visible, '章节详情页可见');
  check(rev.title.includes('第四章') && rev.title.includes('资本主义的本质及规律'), '第5章（第四章）标题正确', rev.title);
  check(rev.sections >= 14, '第四章小节数 ≥14（知识卡+辨析表+速查）', rev.sections);
  check(rev.points >= 35, '第四章知识点已渲染', rev.points);
  check(rev.tips >= 8, '第四章提示已渲染', rev.tips);
  check(rev.text.includes('剩余价值') && rev.text.includes('价值规律') && rev.text.includes('商品二因素'), '第四章含政经核心概念');

  await page.evaluate(() => document.getElementById('btn-review-back').click());
  await sleep(150);
  await page.evaluate(() => window.PPR.openChapter(1));
  await sleep(200);
  const ch1 = await page.evaluate(() => ({
    title: document.querySelector('#review-detail-body .detail-head h2').textContent,
    text: document.getElementById('review-detail-body').innerText
  }));
  check(ch1.title.includes('导论'), '导论章节标题带「导论」', ch1.title);
  check(ch1.text.includes('空想社会主义') && ch1.text.includes('鲜明特征'), '导论含空想社会主义/鲜明特征');

  // ---------- 3. 单选 ----------
  await page.evaluate(() => {
    document.getElementById('btn-review-back').click();
    window.PPR.setView('quiz');
  });
  await sleep(150);
  const q1 = await page.evaluate(() => {
    const q = window.PPR.getBank().find(x => x.type === 'single' && x.kind !== 'judge' && x.id === '1-1');
    delete window.PPR.getProgress()[q.id];
    window.PPR.startQuiz([q]);
    return { type: q.type, answer: q.answer };
  });
  await sleep(220);
  const labels = await page.evaluate(() => ({
    type: (document.querySelector('.q-type') || {}).textContent || '',
    opts: document.querySelectorAll('#options .option').length
  }));
  check(q1.type === 'single' && labels.opts === 4, '单选渲染 4 选项', labels.opts);
  check(labels.type.includes('单选') && !labels.type.includes('判断'), '题型标签为单选题', labels.type);
  await page.evaluate(() => {
    const q = window.PPR.getSession().list[0];
    document.querySelector('#options .option[data-key="' + q.answer + '"]').click();
    document.getElementById('btn-submit').click();
  });
  await sleep(200);
  const r1 = await page.evaluate(() => ({
    verdict: document.querySelector('#answer-panel .verdict').textContent,
    lines: (() => {
      const b = [...document.querySelectorAll('#answer-panel .box')].find(x => x.textContent.includes('解析'));
      return b ? b.innerText.split('\n').filter(x => /^[A-H]\.\s/.test(x)) : [];
    })(),
    q: window.PPR.getSession().list[0]
  }));
  check(/✓ 回答正确/.test(r1.verdict), '单选答对判定', r1.verdict);
  check(r1.lines.length >= 4, '单选解析逐项分行', r1.lines.length);
  const rightLine = r1.lines.find(x => x.includes('✓'));
  check(!!rightLine && rightLine.charAt(0) === r1.q.answer, '解析打勾字母与正确答案一致',
    (rightLine || '').slice(0, 12) + ' / ' + r1.q.answer);

  // ---------- 4. 判断题（即时判分，A 正确 / B 错误）----------
  await page.evaluate(() => {
    const q = window.PPR.getBank().find(x => x.kind === 'judge' && x.id === '1-5');
    delete window.PPR.getProgress()[q.id];
    window.PPR.startQuiz([q]);
  });
  await sleep(200);
  const j1 = await page.evaluate(() => {
    const q = window.PPR.getSession().list[0];
    return {
      type: (document.querySelector('.q-type') || {}).textContent || '',
      opts: [...document.querySelectorAll('#options .option')].map(o => o.textContent.trim()),
      answer: q.answer
    };
  });
  check(j1.type === '判断题', '判断题题型标签正确', j1.type);
  check(j1.opts.length === 2 && j1.opts.some(x => x.includes('正确')) && j1.opts.some(x => x.includes('错误')),
    '判断题选项：正确 / 错误', j1.opts.join(' | '));
  await page.evaluate(() => {
    const q = window.PPR.getSession().list[0];
    document.querySelector('#options .option[data-key="' + q.answer + '"]').click();
    document.getElementById('btn-submit').click();
  });
  await sleep(180);
  const j2 = await page.evaluate(() => ({
    verdict: document.querySelector('#answer-panel .verdict').textContent,
    ana: (() => { const b = [...document.querySelectorAll('#answer-panel .box')].find(x => x.textContent.includes('解析')); return b ? b.innerText.slice(0, 60) : ''; })()
  }));
  check(/✓ 回答正确/.test(j2.verdict), '判断答对判定', j2.verdict);
  check(j2.ana.includes('错误') || j2.ana.includes('正确'), '判断题解析展示', j2.ana.slice(0, 30));

  // ---------- 5. 多选 ----------
  await page.evaluate(() => {
    const qs = window.PPR.getBank().filter(x => x.type === 'multiple');
    qs.forEach(q => delete window.PPR.getProgress()[q.id]);
    window.PPR.startQuiz(qs.slice(0, 3));
  });
  await sleep(220);
  const m1 = await page.evaluate(() => {
    const q = window.PPR.getSession().list[0];
    const box = document.getElementById('options');
    q.answer.forEach(k => box.querySelector('.option[data-key="' + k + '"]').click());
    document.getElementById('btn-submit').click();
    return {
      multiClass: box.classList.contains('is-multi'),
      boxes: box.querySelectorAll('.multi-box').length,
      options: q.options.length,
      verdict: document.querySelector('#answer-panel .verdict').textContent,
      hint: document.querySelector('.multi-hint') ? document.querySelector('.multi-hint').textContent : ''
    };
  });
  check(m1.multiClass && m1.boxes === m1.options && m1.boxes >= 4, '多选渲染复选框与选项数一致', m1.boxes + '/' + m1.options);
  check(/✓ 回答正确/.test(m1.verdict), '多选全选对判定', m1.verdict);
  check(m1.hint.includes('多选'), '多选有提示文案', m1.hint);

  await page.evaluate(() => window.PPR.go(1));
  await sleep(180);
  const m2 = await page.evaluate(() => {
    const q = window.PPR.getSession().list[window.PPR.getSession().idx];
    const first = q.answer[0];
    document.querySelector('#options .option[data-key="' + first + '"]').click();
    document.getElementById('btn-submit').click();
    return { verdict: document.querySelector('#answer-panel .verdict').textContent };
  });
  check(/✗ 回答不正确/.test(m2.verdict), '多选少选判错', m2.verdict);

  await page.evaluate(() => window.PPR.go(1));
  await sleep(180);
  const m3 = await page.evaluate(() => {
    const q = window.PPR.getSession().list[window.PPR.getSession().idx];
    const wrongKey = ['A', 'B', 'C', 'D', 'E'].find(k => q.answer.indexOf(k) === -1);
    document.querySelector('#options .option[data-key="' + wrongKey + '"]').click();
    document.getElementById('btn-submit').click();
    return { verdict: document.querySelector('#answer-panel .verdict').textContent,
             wrong: document.querySelectorAll('#options .option.wrong').length };
  });
  check(/✗ 回答不正确/.test(m3.verdict) && m3.wrong >= 1, '多选错选判错并标红', m3.verdict + ' / ' + m3.wrong);

  // ---------- 6. 简答自评 ----------
  await page.evaluate(() => {
    const q = window.PPR.getBank().find(x => x.type === 'essay' && x.id === '1-7');
    delete window.PPR.getProgress()[q.id];
    window.PPR.startQuiz([q]);
  });
  await sleep(220);
  const e1 = await page.evaluate(() => {
    const ta = document.getElementById('code-input');
    if (ta) { ta.value = '鲜明特征：科学性、人民性、实践性、发展性；两个结合…'; ta.dispatchEvent(new Event('input', { bubbles: true })); }
    document.getElementById('btn-submit').click();
    return {
      hasTa: !!ta,
      typeLabel: (document.querySelector('.q-type') || {}).textContent || '',
      verdict: document.querySelector('#answer-panel .verdict').textContent,
      selfBtns: document.querySelectorAll('#answer-panel .sg-btn').length,
      ref: document.querySelector('#answer-panel .answer-box').textContent,
      btnText: document.getElementById('btn-submit').textContent,
      hasPeekHidden: document.getElementById('btn-peek').classList.contains('hidden')
    };
  });
  check(e1.hasTa && e1.btnText.includes('对照参考答案'), '简答有作答框且按钮为对照参考答案', e1.btnText);
  check(e1.typeLabel === '简答题', '题型标签为简答题', e1.typeLabel);
  check(/参考答案已展开/.test(e1.verdict), '简答展开参考答案待自评', e1.verdict);
  check(e1.selfBtns === 2, '简答自评按钮 2 个', e1.selfBtns);
  check(e1.ref.includes('鲜明特征') && e1.ref.includes('中国具体实际'), '简答参考答案内容正确');
  check(e1.hasPeekHidden, '自评题隐藏看答案按钮');
  await page.evaluate(() => document.querySelector('#answer-panel .sg-btn.no').click());
  await sleep(150);
  const e2 = await page.evaluate(() => ({
    verdict: document.querySelector('#answer-panel .verdict').textContent,
    saved: Object.values(window.PPR.getProgress()).some(p => p.self && p.ok === 0),
    draftSaved: Object.values(window.PPR.getDrafts()).some(x => x && x.includes('科学性'))
  }));
  check(/自评：没做出来/.test(e2.verdict), '简答自评不会判定', e2.verdict);
  check(e2.saved, '简答自评写入进度');
  check(e2.draftSaved, '简答作答草稿保存');

  // ---------- 7. 材料分析（code 自评）----------
  await page.evaluate(() => {
    const q = window.PPR.getBank().find(x => x.type === 'code' && x.id === '0-真8');
    delete window.PPR.getProgress()[q.id];
    window.PPR.startQuiz([q]);
  });
  await sleep(220);
  const c1 = await page.evaluate(() => {
    const ta = document.getElementById('code-input');
    if (ta) { ta.value = '从创造者、阶级属性、研究对象三个角度…'; ta.dispatchEvent(new Event('input', { bubbles: true })); }
    return {
      label: (document.querySelector('.q-type') || {}).textContent || '',
      ta: !!ta,
      placeholder: ta ? ta.placeholder : '',
      stem: (document.querySelector('.q-stem') || {}).textContent || ''
    };
  });
  check(c1.ta && c1.label === '材料分析题', '材料分析题为作答框', c1.label);
  check(c1.placeholder.includes('材料') || c1.placeholder.includes('原理'), '材料分析 placeholder 提示原理', c1.placeholder.slice(0, 24));
  check(c1.stem.includes('【材料1】') && c1.stem.length > 200, '材料分析题干包含材料', c1.stem.length);
  const c2 = await page.evaluate(() => {
    document.getElementById('btn-submit').click();
    return { verdict: document.querySelector('#answer-panel .verdict').textContent,
             ref: document.querySelector('#answer-panel .answer-box').textContent };
  });
  check(/参考答案已展开/.test(c2.verdict), '材料分析展开参考答案待自评', c2.verdict);
  check(c2.ref.includes('马克思主义') && c2.ref.length > 200, '材料分析参考答案完整', c2.ref.length);

  // ---------- 8. 不会看答案 + 错题本 ----------
  await page.evaluate(() => {
    const q = window.PPR.getBank().find(x => x.id === '1-2' && x.kind !== 'judge');
    delete window.PPR.getProgress()[q.id];
    window.PPR.startQuiz([q]);
  });
  await sleep(180);
  const pk = await page.evaluate(() => {
    document.getElementById('btn-peek').click();
    return { verdict: document.querySelector('#answer-panel .verdict').textContent,
             wrongChip: document.getElementById('chip-wrong-n').textContent,
             ans: document.querySelector('#answer-panel .answer-box').textContent };
  });
  check(/不会 · 已看答案/.test(pk.verdict), '看答案判定', pk.verdict);
  check(Number(pk.wrongChip) >= 1, '看答案自动进错题本', pk.wrongChip);
  check(/\s/.test(pk.ans) || /[A-D]\./.test(pk.ans), '看答案显示正确选项', pk.ans.slice(0, 40));

  // ---------- 9. 选项乱序映射 ----------
  const shuf = await page.evaluate(() => {
    const q = window.PPR.getBank().find(x => x.type === 'single' && x.kind !== 'judge' && x.id === '1-1');
    delete window.PPR.getProgress()[q.id];
    window.PPR.setOptShuffle(true);
    const a = window.PPR.presentQuestion(q);
    const correctText = (x) => {
      const opt = x.options.find(o => o.charAt(0) === x.answer);
      return opt ? opt.replace(/^[A-Z]\.\s*/, '') : '';
    };
    const m = window.PPR.getBank().find(x => x.type === 'multiple' && x.id === '1-4');
    delete window.PPR.getProgress()[m.id];
    const b = window.PPR.presentQuestion(m);
    const setOf = (orig, pres) => orig.answer.map(k => {
      const opt = orig.options.find(o => o.charAt(0) === k);
      return opt ? opt.replace(/^[A-Z]\.\s*/, '') : '';
    }).sort().join('|');
    const setOfPres = (pres) => pres.answer.map(k => {
      const opt = pres.options.find(o => o.charAt(0) === k);
      return opt ? opt.replace(/^[A-Z]\.\s*/, '') : '';
    }).sort().join('|');
    return {
      hasOrder: Array.isArray(a._order),
      changed: a._order.join('') !== '0123',
      singleSame: correctText(q) === correctText(a),
      singleAnsLetter: /^[A-D]$/.test(a.answer),
      multiSame: setOfPres(b) === setOf(m, m),
      multiAnsArr: Array.isArray(b.answer) && b.answer.length === m.answer.length,
      multiOrder: Array.isArray(b._order)
    };
  });
  check(shuf.hasOrder && shuf.changed, '选项乱序已生效（顺序与题库不同）', shuf.changed);
  check(shuf.singleSame && shuf.singleAnsLetter, '单选乱序后答案指向同一正确项', shuf.singleAnsLetter);
  check(shuf.multiSame && shuf.multiAnsArr && shuf.multiOrder, '多选乱序后答案集合对应同一组正确项');

  // ---------- 10. 题型筛选（判断 / 单选分离）----------
  await page.evaluate(() => window.PPR.setView('quiz'));
  await sleep(120);
  const filter = await page.evaluate(() => {
    const sel = document.getElementById('quiz-type');
    const out = {};
    sel.value = 'judge'; sel.dispatchEvent(new Event('change', { bubbles: true }));
    out.judge = document.getElementById('filter-count').textContent;
    sel.value = 'single'; sel.dispatchEvent(new Event('change', { bubbles: true }));
    out.single = document.getElementById('filter-count').textContent;
    sel.value = 'all'; sel.dispatchEvent(new Event('change', { bubbles: true }));
    return out;
  });
  check(/题池 45 题/.test(filter.judge), '题型筛选「判断题」=45', filter.judge);
  check(/题池 239 题/.test(filter.single), '题型筛选「单选题」=239（不含判断）', filter.single);

  // ---------- 11. 统计 ----------
  await page.evaluate(() => window.PPR.setView('stats'));
  await sleep(180);
  const st = await page.evaluate(() => ({
    cards: document.querySelectorAll('#stats-overview .stat').length,
    chapters: document.querySelectorAll('#stats-chapters .stat-chapter').length
  }));
  check(st.cards === 4, '统计概览 4 项', st.cards);
  check(st.chapters === 8, '统计覆盖 8 章', st.chapters);

  // ---------- 12. 考试大题 ----------
  await page.evaluate(() => window.PPR.setView('essay'));
  await sleep(220);
  const big = await page.evaluate(() => {
    const tags = [...document.querySelectorAll('#big-list .big-tag')].map(x => x.textContent);
    return {
      tabs: document.querySelectorAll('#big-tabs .chip').length,
      cards: document.querySelectorAll('#big-list .big-card').length,
      stats: document.querySelectorAll('#big-stats .stat').length,
      mat: tags.filter(t => t === '材料分析').length,
      qa: tags.filter(t => t === '简答').length,
      noSyllabus: document.getElementById('syllabus').classList.contains('hidden'),
      firstAsk: (document.querySelector('#big-list .big-ask') || {}).textContent || '',
      firstTitle: (document.querySelector('#big-list .big-title') || {}).textContent || ''
    };
  });
  check(big.tabs === 3, '大题 tab = 全部 + 2 组', big.tabs);
  check(big.cards === 48, '大题卡片 48（21 材料 + 27 简答）', big.cards);
  check(big.mat === 21 && big.qa === 27, '大题标签：材料分析 21 / 简答 27', big.mat + '/' + big.qa);
  check(big.stats === 4, '大题统计 4 项', big.stats);
  check(big.noSyllabus, '无章节速览时隐藏');
  check(big.firstAsk.includes('【材料'), '大题题干含材料');

  const bigOp = await page.evaluate(() => {
    const card = document.querySelector('#big-list .big-card');
    card.querySelector('.big-reveal').click();
    const ta = card.querySelector('.big-draft');
    ta.value = '我的草稿：原理定位 + 材料分析…';
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    card.querySelector('.big-done-btn').click();
    return {
      revealed: !card.querySelector('.big-answer').classList.contains('hidden'),
      ansLen: card.querySelector('.big-answer').innerText.length,
      done: card.querySelector('.big-done-btn').textContent
    };
  });
  check(bigOp.revealed && bigOp.ansLen > 100, '大题可展开参考答案', bigOp.ansLen);
  check(bigOp.done.includes('已掌握'), '大题可标记已掌握', bigOp.done);

  // ---------- 13. AI prompt ----------
  const ai = await page.evaluate(() => {
    const q = window.PPR.getBank().find(x => x.type === 'single');
    const p = window.PPR.buildPrompt(q);
    const t = (p && p.prompt) || String(p || '');
    return { hasCourse: t.includes('马克思主义基本原理'), hasQ: t.includes(q.stem.slice(0, 18)),
             noOther: !/信息检索|C 语言|C语言|宏观经济学|MySQL|概率论/.test(t), len: t.length };
  });
  check(ai.hasCourse && ai.hasQ && ai.noOther, 'AI prompt 课程/题干正确且无其他课程残留', ai.len);

  // ---------- 14. 解析 → 知识要点行 定位与返回 ----------
  const refData = await page.evaluate(() => {
    const Q = window.PPR.getBank(), R = window.PPR.getChapters(), B = window.EXAM_BIG || {};
    let bad = 0, exact = 0;
    Q.forEach(q => {
      const r = window.PPR.resolveRef(q.ref);
      if (!r) bad++;
      else if (r.match === 'exact') exact++;
    });
    const big = (B.groups || []).reduce((s, g) => s + (g.items || []).filter(x => x.ref).length, 0);
    return { total: Q.length, bad, exact, big, bigTotal: (B.groups || []).reduce((s, g) => s + (g.items || []).length, 0) };
  });
  check(refData.bad === 0 && refData.exact >= 400, '511 题均映射到真实知识行（精确 ≥400）',
    refData.exact + '/' + refData.total + '，无效 ' + refData.bad);
  check(refData.big === refData.bigTotal, '48 道大题均带知识行映射', refData.big + '/' + refData.bigTotal);

  await page.evaluate(() => {
    window.PPR.setView('quiz');
    const q = window.PPR.getBank().find(x => x.id === '1-1');
    delete window.PPR.getProgress()[q.id];
    window.PPR.startQuiz([q]);
    document.querySelector('#options .option[data-key="' + q.answer + '"]').click();
    document.getElementById('btn-submit').click();
  });
  await sleep(220);
  const kp = await page.evaluate(() => {
    const el = document.querySelector('#answer-panel .kp-ref');
    const jump = el && el.querySelector('.kp-jump');
    const ana = [...document.querySelectorAll('#answer-panel .box')].find(x => x.textContent.includes('解析'));
    return {
      has: !!el && !!jump,
      loc: el ? el.querySelector('.kp-ref-loc').textContent : '',
      preview: el ? el.querySelector('.kp-ref-text').textContent : '',
      afterAnalysis: !!(ana && el && (ana.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)),
      key: jump ? jump.getAttribute('data-kp-key') : ''
    };
  });
  check(kp.has && kp.afterAnalysis && /正文第|要点第/.test(kp.loc), '解析下方显示知识要点行与跳转按钮', kp.loc);
  check(kp.key === '1.3-s-2' && kp.preview.includes('共产党宣言'), '定位行与题目考点一致', kp.key);

  await page.evaluate(() => document.querySelector('#answer-panel .kp-jump').click());
  await sleep(300);
  const jumped = await page.evaluate(() => {
    const hl = document.querySelector('#review-detail-body .kp-highlight');
    return {
      view: document.querySelector('.view.active').id,
      detail: !document.getElementById('review-detail').classList.contains('hidden'),
      key: hl ? hl.getAttribute('data-kp-key') : '',
      text: hl ? hl.textContent : '',
      bar: !document.getElementById('kp-return-bar').classList.contains('hidden')
    };
  });
  check(jumped.view === 'view-review' && jumped.detail && jumped.key === '1.3-s-2' && jumped.text.includes('共产党宣言'),
    '跳转到章节精读并高亮对应行', jumped.key);
  check(jumped.bar, '显示「返回本题」按钮');

  await page.evaluate(() => document.getElementById('btn-kp-back').click());
  await sleep(300);
  const back = await page.evaluate(() => ({
    view: document.querySelector('.view.active').id,
    qid: window.PPR.getSession().list[0].id,
    answer: !document.getElementById('answer-panel').classList.contains('hidden'),
    bar: !document.getElementById('kp-return-bar').classList.contains('hidden')
  }));
  check(back.view === 'view-quiz' && back.qid === '1-1' && back.answer && !back.bar,
    '跳回原题且解析仍保留', back.view + '/' + back.qid);

  const bigKp = await page.evaluate(() => {
    window.PPR.setView('essay');
    const card = document.querySelector('#big-list .big-card');
    if (card.querySelector('.big-answer').classList.contains('hidden')) card.querySelector('.big-reveal').click();
    const btn = card.querySelector('.big-answer .kp-jump');
    return { has: !!btn, key: btn ? btn.getAttribute('data-kp-key') : '' };
  });
  await sleep(150);
  check(bigKp.has, '考试大题参考答案下也有定位按钮', bigKp.key);
  await page.evaluate(() => document.querySelector('#big-list .big-card .big-answer .kp-jump').click());
  await sleep(250);
  const bigBack = await page.evaluate(() => {
    const okJump = !!document.querySelector('#review-detail-body .kp-highlight');
    document.getElementById('btn-kp-back').click();
    return { okJump, view: document.querySelector('.view.active').id };
  });
  check(bigBack.okJump && bigBack.view === 'view-essay', '大题跳转后返回考试大题视图', bigBack.view);

  // ---------- 15. localStorage 隔离 & 控制台 ----------
  const ls = await page.evaluate(() => ({
    mine: Object.keys(localStorage).filter(k => k.startsWith('mayq-')),
    other: Object.keys(localStorage).filter(k => /^(myq-|macq-|cq-|irq-|prq-)/.test(k))
  }));
  check(ls.mine.length > 0 && ls.other.length === 0, 'localStorage 使用 mayq- 独立前缀',
    ls.mine.length + ' | 其他:' + ls.other.join(','));
  check(errs.length === 0, '控制台零错误', errs.slice(0, 3).join(' | '));

  await browser.close();
  console.log('\n========== 马克思主义基本原理复习站验收 ==========');
  console.log('通过 ' + ok.length + ' 项');
  ok.forEach(x => console.log('  ✓ ' + x));
  if (bad.length) {
    console.log('\n失败 ' + bad.length + ' 项');
    bad.forEach(x => console.log('  ✗ ' + x));
    process.exit(1);
  } else {
    console.log('\n全部通过 ✓');
  }
})().catch(e => { console.error(e); process.exit(1); });
