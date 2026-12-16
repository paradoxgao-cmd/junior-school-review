(() => {
"use strict";
const DATA = "./data/";
const STORAGE_KEY = "junior-school-review-v2";
const $ = (id) => document.getElementById(id);
const esc = (value) => String(value == null ? "" : value).replace(/[&<>"']/g, (ch) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[ch]));
const labels = {
  basic: "基础", standard: "标准", advanced: "提高", challenge: "挑战",
  math: "数学", chinese: "语文", english: "英语", physics: "物理",
  chemistry: "化学", biology: "生物学", history: "历史",
  geography: "地理", morality: "道德与法治", science: "科学"
};
let manifest, subjects = [], topics = [], dependencies = [], questionIndex = {};
let topicMap = new Map(), depsByTopic = new Map(), standardsMap = new Map();
const questionsCache = new Map();
let current = { view: "practice", subject: "math", grade: "all", term: "all", chapter: "all", difficulty: "all" };
let queue = [], queueIndex = 0, currentQuestion = null;
let answered = false, revealed = false, selectedChoice = null, roundComplete = false;
let topicPage = 1, topicSearch = "";
let state = loadState();

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (saved && typeof saved.attempts === "number" && typeof saved.correct === "number" && saved.wrong && typeof saved.wrong === "object") return saved;
  } catch (_) {}
  return { attempts: 0, correct: 0, wrong: {} };
}
function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {}
}
async function getJson(path) {
  const response = await fetch(path, { cache: "no-cache" });
  if (!response.ok) throw new Error("读取失败：" + path + "（HTTP " + response.status + "）");
  return response.json();
}
function subjectName(id) { return (subjects.find(s => s.id === id) || {}).name || labels[id] || id; }
function collectStandards(node) {
  if (Array.isArray(node)) {
    for (const item of node) {
      if (item && typeof item === "object" && item.id && item.text) standardsMap.set(item.id, item);
      collectStandards(item);
    }
  } else if (node && typeof node === "object") {
    for (const value of Object.values(node)) collectStandards(value);
  }
}
function buildIndexes() {
  topicMap = new Map(topics.map(t => [t.id, t]));
  depsByTopic = new Map();
  for (const edge of dependencies) {
    if (!depsByTopic.has(edge.topicId)) depsByTopic.set(edge.topicId, []);
    depsByTopic.get(edge.topicId).push(edge.prerequisiteId);
  }
  collectStandards(manifest._standards || {});
}
async function loadSubjectQuestions(subject) {
  if (questionsCache.has(subject)) return questionsCache.get(subject);
  const files = questionIndex[subject] || [];
  const arrays = await Promise.all(files.map(file => getJson(DATA + "questions/" + file)));
  const all = arrays.flat();
  questionsCache.set(subject, all);
  return all;
}
function baseTopics() {
  return topics.filter(t => {
    if (t.subject !== current.subject) return false;
    if (current.grade === "pre") return t.grade <= 6;
    if (current.grade === "all") return t.grade >= 7 && t.grade <= 9;
    return t.grade === Number(current.grade);
  }).filter(t => current.term === "all" || t.semester === "全" || t.semester === current.term);
}
function getCurrentTopics() {
  return baseTopics().filter(t => current.chapter === "all" || (t.chapter || "未标注") === current.chapter);
}
function updateChapterOptions() {
  const select = $("chapterFilter");
  if (!select) return;
  const previous = current.chapter;
  const chapters = [...new Set(baseTopics().map(t => t.chapter || "未标注"))].sort((a, b) => a.localeCompare(b, "zh-CN"));
  select.innerHTML = '<option value="all">全部章节</option>' + chapters.map(ch => '<option value="' + esc(ch) + '">' + esc(ch) + '</option>').join("");
  if (chapters.includes(previous)) select.value = previous;
  else { current.chapter = "all"; select.value = "all"; }
}
function updateFilterControls() {
  const subjectSelect = $("subjectFilter");
  subjectSelect.innerHTML = subjects.map(s => '<option value="' + esc(s.id) + '">' + esc(s.name) + '</option>').join("");
  subjectSelect.value = current.subject;
  $("gradeFilter").value = current.grade;
  $("termFilter").value = current.term;
  $("difficultyFilter").value = current.difficulty;
  updateChapterOptions();
  const meta = subjects.find(s => s.id === current.subject);
  $("editionNote").textContent = "章节口径：" + (meta ? meta.defaultEdition : "来源默认目录") + "。尚未按你所在地区和实际课本逐册确认。";
  if (meta && meta.note) $("editionNote").textContent += " " + meta.note;
}
function updateStats() {
  $("attemptCount").textContent = state.attempts;
  $("accuracy").textContent = state.attempts ? Math.round(state.correct * 100 / state.attempts) + "%" : "—";
  $("wrongCount").textContent = Object.keys(state.wrong).length;
  $("topicCount").textContent = manifest.counts.juniorTopics.toLocaleString("zh-CN");
  $("questionCount").textContent = manifest.counts.questions.toLocaleString("zh-CN");
}
function renderShell() {
  $("app").innerHTML =
    '<div class="shell">' +
      '<header class="topbar"><div class="brand"><div class="brand-mark">知</div><div><h1>初中考点复习</h1><p>知识点 · 章节 · 练习 · 错题回顾</p></div></div><a class="source-link" href="https://github.com/paradoxgao-cmd/junior-school-review" target="_blank" rel="noopener">项目代码 ↗</a></header>' +
      '<section class="hero"><div class="hero-copy"><span class="eyebrow">V0.2 · 全科知识库接入</span><h2>按知识点复习，<br>从薄弱处补起。</h2><p>支持年级、学科、册次和章节筛选。答题记录仅保存在当前浏览器。</p></div><div class="hero-stats"><div><strong id="topicCount">—</strong><span>初中知识点</span></div><div><strong id="questionCount">—</strong><span>可用练习题</span></div></div></section>' +
      '<section class="stats-row"><div class="stat-card"><span>累计答题</span><strong id="attemptCount">0</strong></div><div class="stat-card"><span>累计正确率</span><strong id="accuracy">—</strong></div><div class="stat-card"><span>待复习错题</span><strong id="wrongCount">0</strong></div></section>' +
      '<section class="filter-panel"><div class="filter-heading"><div><h2>学习范围</h2><p>选择学科、年级和教材章节</p></div><span class="data-badge">10 个学科数据集</span></div><div class="filters">' +
        '<label>学科<select id="subjectFilter"></select></label>' +
        '<label>年级<select id="gradeFilter"><option value="all">全部初中</option><option value="7">七年级</option><option value="8">八年级</option><option value="9">九年级</option><option value="pre">小学前置知识</option></select></label>' +
        '<label>册次<select id="termFilter"><option value="all">上下册 / 全册</option><option value="上">上册</option><option value="下">下册</option><option value="全">全册</option></select></label>' +
        '<label>章节<select id="chapterFilter"><option value="all">全部章节</option></select></label>' +
        '<label>难度<select id="difficultyFilter"><option value="all">全部难度</option><option value="basic">基础</option><option value="standard">标准</option><option value="advanced">提高</option><option value="challenge">挑战</option></select></label>' +
      '</div><p class="edition-note" id="editionNote"></p></section>' +
      '<nav class="tabs"><button class="tab active" data-view="practice">刷题练习</button><button class="tab" data-view="topics">知识点库</button><button class="tab" data-view="wrong">错题本 <span id="wrongTabCount">0</span></button></nav>' +
      '<main id="content" aria-live="polite"><div class="loading">正在准备学习内容…</div></main>' +
      '<footer><p>数据来源与使用限制：<a href="./data-sources.html" target="_blank" rel="noopener">查看数据说明</a> · <a href="https://github.com/xiaoyang111222/cn-math-taxonomy" target="_blank" rel="noopener">原始知识库</a></p><p>题目和知识点仅供学习参考；部分内容未经教师全面审核，不能替代学校教材和教师讲解。</p></footer>' +
    '</div>';
}
function setView(view) {
  current.view = view;
  document.querySelectorAll(".tab").forEach(btn => btn.classList.toggle("active", btn.dataset.view === view));
  renderView();
}
function renderView() {
  updateStats();
  $("wrongTabCount").textContent = Object.keys(state.wrong).length;
  if (current.view === "topics") renderTopicLibrary();
  else if (current.view === "wrong") renderWrongBook();
  else renderPractice();
}
function updateFiltersFromUi() {
  current.subject = $("subjectFilter").value;
  current.grade = $("gradeFilter").value;
  current.term = $("termFilter").value;
  current.difficulty = $("difficultyFilter").value;
  current.chapter = $("chapterFilter").value;
}
function shuffle(list) {
  const arr = list.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
function buildQueue(allQuestions) {
  const topicsForFilter = new Set(getCurrentTopics().map(t => t.id));
  queue = shuffle(allQuestions.filter(q => {
    const t = topicMap.get(q.topicId);
    if (!t || !topicsForFilter.has(t.id)) return false;
    if (current.difficulty !== "all" && q.difficulty !== current.difficulty) return false;
    return true;
  }));
  queueIndex = 0;
  currentQuestion = queue[0] || null;
  answered = false;
  revealed = false;
  selectedChoice = null;
  roundComplete = false;
}
async function renderPracticeAfterFilter() {
  updateFiltersFromUi();
  updateChapterOptions();
  await loadSubjectQuestions(current.subject);
  buildQueue(questionsCache.get(current.subject));
  renderView();
}
function renderPractice() {
  const content = $("content");
  const count = queue.length;
  const currentTopic = currentQuestion ? topicMap.get(currentQuestion.topicId) : null;
  if (roundComplete) {
    content.innerHTML = '<section class="completion-card"><div class="completion-icon">✓</div><h2>本轮练习完成</h2><p>本轮共完成 ' + count + ' 道题。累计答题 ' + state.attempts + ' 次，正确率 ' + (state.attempts ? Math.round(state.correct * 100 / state.attempts) + "%" : "—") + '。</p><button class="primary-btn" id="restartRound">重新抽题</button></section>';
    $("restartRound").onclick = () => { buildQueue(questionsCache.get(current.subject) || []); renderView(); };
    return;
  }
  if (!currentQuestion) {
    content.innerHTML = '<section class="empty-card"><h2>当前条件下没有练习题</h2><p>请调整年级、册次、章节或难度。该学科可能只覆盖部分年级。</p></section>';
    return;
  }
  const t = currentTopic || {};
  const gradeTitle = current.grade === "pre" ? "小学前置知识" : current.grade === "all" ? "七至九年级" : "七八九".charAt(Number(current.grade) - 7) + "年级";
  content.innerHTML = '<section class="practice-summary"><div><span class="eyebrow">随机练习</span><h2>' + esc(subjectName(current.subject)) + ' · ' + gradeTitle + '</h2><p>当前筛选共 ' + count + ' 道题 · 第 ' + (queueIndex + 1) + ' / ' + count + ' 题</p></div><button class="ghost-btn" id="reshuffle">重新抽题</button></section>' +
    '<div class="progress-track"><span style="width:' + Math.round((queueIndex + (answered ? 1 : 0)) * 100 / Math.max(count, 1)) + '%"></span></div>' +
    '<article class="question-card"><div class="question-meta"><span>' + esc(t.grade <= 6 ? "小学前置" : t.grade + "年级") + '</span><span>' + esc(t.semester || "") + '</span><span>' + esc(t.domain || "") + '</span><span>' + esc(labels[currentQuestion.difficulty] || currentQuestion.difficulty || "练习") + '</span></div>' +
    '<p class="question-topic">' + esc(t.name || "") + (t.chapter ? " · " + esc(t.chapter) : "") + '</p><h2 class="question-prompt">' + esc(currentQuestion.prompt) + '</h2><div id="questionFigure" class="question-figure"></div><div id="answerArea"></div><div id="feedbackArea"></div></article>';
  $("reshuffle").onclick = () => { buildQueue(questionsCache.get(current.subject) || []); renderView(); };
  const q = currentQuestion;
  if (q.figure) appendSafeSvg($("questionFigure"), q.figure);
  const answerArea = $("answerArea");
  if (q.type === "choice") {
    const choices = q.choices || [];
    answerArea.innerHTML = '<div class="choice-list">' + choices.map(c => {
      const correct = answered && c.key === q.answer;
      const wrong = answered && c.key === selectedChoice && c.key !== q.answer;
      const text = q.hideChoiceText ? "" : '<span class="choice-text">' + esc(c.text) + '</span>';
      return '<button class="choice-option ' + (correct ? "is-correct" : "") + (wrong ? " is-wrong" : "") + '" data-choice="' + esc(c.key) + '" ' + (answered ? "disabled" : "") + '><b>' + esc(c.key) + '</b>' + text + '<span class="choice-svg" data-svg-key="' + esc(c.key) + '"></span></button>';
    }).join("") + '</div>';
    choices.forEach(c => {
      if (c.figure) {
        const holder = answerArea.querySelector('[data-svg-key="' + String(c.key).replace(/"/g, "") + '"]');
        if (holder) appendSafeSvg(holder, c.figure);
      }
    });
    answerArea.querySelectorAll("[data-choice]").forEach(btn => btn.onclick = () => answerChoice(btn.dataset.choice));
    if (answered) {
      const correctChoice = choices.find(c => c.key === q.answer);
      $("feedbackArea").innerHTML = '<div class="feedback ' + (selectedChoice === q.answer ? "good" : "bad") + '"><strong>' + (selectedChoice === q.answer ? "回答正确" : "回答错误") + ' · 正确选项 ' + esc(q.answer) + (correctChoice && !q.hideChoiceText ? "：" + esc(correctChoice.text) : "") + '</strong><p>' + esc(q.explanation || "") + '</p></div>' + nextButtonHtml();
      $("nextQuestion").onclick = nextQuestion;
    }
  } else {
    if (!revealed && !answered) {
      const placeholder = q.type === "self" ? "先写下你的思路，再查看参考答案。" : "先独立作答，再查看参考答案。";
      answerArea.innerHTML = (q.type === "self" ? '<textarea id="studentAnswer" rows="3" placeholder="' + placeholder + '"></textarea>' : '<input id="studentAnswer" type="text" placeholder="' + placeholder + '">') + '<button class="primary-btn" id="revealAnswer">查看参考答案</button>';
      $("revealAnswer").onclick = () => { revealed = true; renderView(); };
    } else {
      answerArea.innerHTML = '<div class="reference-answer"><span>参考答案</span><strong>' + esc(q.answer) + '</strong><p>' + esc(q.explanation || "") + '</p></div>';
      if (!answered) {
        answerArea.innerHTML += '<div class="self-check"><span>请按参考答案自评：</span><button class="good-btn" id="markCorrect">我答对了</button><button class="bad-btn" id="markWrong">我答错了</button></div>';
        $("markCorrect").onclick = () => markManual(true);
        $("markWrong").onclick = () => markManual(false);
      } else {
        $("feedbackArea").innerHTML = '<div class="feedback ' + (state.wrong[q.id] ? "bad" : "good") + '"><strong>' + (state.wrong[q.id] ? "已加入错题本" : "已记录为掌握") + '</strong></div>' + nextButtonHtml();
        $("nextQuestion").onclick = nextQuestion;
      }
    }
  }
}
function nextButtonHtml() { return '<div class="next-row"><button class="primary-btn" id="nextQuestion">' + (queueIndex + 1 >= queue.length ? "完成本轮" : "下一题") + '</button></div>'; }
function makeWrongRecord(q) {
  const t = topicMap.get(q.topicId) || {};
  return {
    id: q.id, subject: current.subject, topicId: q.topicId, topicName: t.name || "",
    grade: t.grade || 7, chapter: t.chapter || "", prompt: q.prompt, answer: q.answer,
    explanation: q.explanation || "", type: q.type, choices: q.choices || [],
    difficulty: q.difficulty || "", createdAt: new Date().toISOString()
  };
}
function recordResult(q, correct) {
  state.attempts += 1;
  if (correct) { state.correct += 1; delete state.wrong[q.id]; }
  else state.wrong[q.id] = makeWrongRecord(q);
  saveState();
  updateStats();
}
function answerChoice(key) {
  if (answered || !currentQuestion) return;
  selectedChoice = key;
  answered = true;
  revealed = true;
  recordResult(currentQuestion, key === currentQuestion.answer);
  renderView();
}
function markManual(correct) {
  if (answered || !currentQuestion) return;
  answered = true;
  recordResult(currentQuestion, correct);
  renderView();
}
function nextQuestion() {
  if (queueIndex + 1 >= queue.length) {
    roundComplete = true;
    currentQuestion = null;
  } else {
    queueIndex += 1;
    currentQuestion = queue[queueIndex];
    answered = false;
    revealed = false;
    selectedChoice = null;
  }
  renderView();
}
function topicCardHtml(t) {
  const prereqIds = depsByTopic.get(t.id) || [];
  const prereqNames = prereqIds.map(id => topicMap.get(id)).filter(Boolean).map(p => p.name + "（" + (p.grade <= 6 ? "小学" : p.grade + "年级") + "）");
  const criteria = (t.mastery_criteria || []).map(x => "<li>" + esc(x) + "</li>").join("");
  const standards = (t.standards || []).map(s => {
    const item = standardsMap.get(s.id);
    return '<li><span class="standard-id">' + esc(s.id) + '</span> · ' + (s.confidence === "exact" ? "直接对应" : "推断对应") + (item ? '<p>' + esc(item.text) + '</p>' : "") + (s.note ? '<p class="muted">' + esc(s.note) + '</p>' : "") + '</li>';
  }).join("");
  const gradeLabel = t.grade <= 6 ? "小学前置" : t.grade + "年级";
  return '<article class="topic-card"><div class="topic-card-top"><span class="topic-grade">' + gradeLabel + ' · ' + esc(t.semester || "") + '</span><span>' + esc(t.domain || "") + '</span></div><h3>' + esc(t.name) + '</h3><p>' + esc(t.description || "") + '</p><p class="chapter-label">' + esc(t.chapter || "章节待核") + '</p><details><summary>掌握标准、前置知识与课标映射</summary>' +
    (criteria ? '<h4>掌握标准</h4><ul>' + criteria + '</ul>' : "") +
    (prereqNames.length ? '<h4>直接前置知识</h4><p>' + prereqNames.map(esc).join("；") + '</p>' : (t.root_reason ? '<p class="muted">' + esc(t.root_reason) + '</p>' : "")) +
    (t.mathLinks && t.mathLinks.length ? '<h4>相关数学知识</h4><p>' + t.mathLinks.map(x => esc((topicMap.get(x.id) || {}).name || x.id)).join("；") + '</p>' : "") +
    (standards ? '<h4>课标映射（来源数据）</h4><ul class="standard-list">' + standards + '</ul>' : '<p class="muted">暂无课标映射条目。</p>') +
    '</details></article>';
}
function renderTopicLibrary() {
  const all = getCurrentTopics().filter(t => {
    if (!topicSearch) return true;
    const s = topicSearch.toLowerCase();
    return [t.name, t.description, t.chapter, t.domain].some(v => String(v || "").toLowerCase().includes(s));
  }).sort((a, b) => a.grade - b.grade || String(a.chapter).localeCompare(String(b.chapter), "zh-CN") || a.name.localeCompare(b.name, "zh-CN"));
  const shown = all.slice(0, topicPage * 30);
  $("content").innerHTML = '<section class="library-head"><div><span class="eyebrow">知识点浏览</span><h2>' + esc(subjectName(current.subject)) + ' · ' + all.length + ' 个知识点</h2><p>可按当前筛选范围浏览教材章节、掌握标准和直接前置知识。</p></div><input id="topicSearch" type="search" placeholder="搜索知识点、章节或关键词" value="' + esc(topicSearch) + '"></section>' +
    '<div class="topic-grid">' + shown.map(topicCardHtml).join("") + '</div>' +
    (shown.length < all.length ? '<div class="load-more"><button class="ghost-btn" id="loadMore">加载更多（还剩 ' + (all.length - shown.length) + ' 个）</button></div>' : "") +
    (all.length === 0 ? '<section class="empty-card"><h2>没有匹配的知识点</h2><p>尝试清空搜索词或调整筛选条件。</p></section>' : "");
  $("topicSearch").oninput = (e) => { topicSearch = e.target.value; topicPage = 1; renderTopicLibrary(); const el = $("topicSearch"); el.focus(); el.setSelectionRange(el.value.length, el.value.length); };
  if ($("loadMore")) $("loadMore").onclick = () => { topicPage += 1; renderTopicLibrary(); };
}
function renderWrongBook() {
  const items = Object.values(state.wrong).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  $("content").innerHTML = '<section class="library-head"><div><span class="eyebrow">错题回顾</span><h2>错题本 · ' + items.length + ' 道</h2><p>答错的选择题会自动记录；其他题型由你自评后记录。</p></div></section>' +
    (items.length ? '<div class="wrong-list">' + items.map(item => '<article class="wrong-card"><div class="topic-card-top"><span>' + esc(subjectName(item.subject)) + ' · ' + esc(item.grade <= 6 ? "小学前置" : item.grade + "年级") + '</span><span>' + esc(labels[item.difficulty] || item.difficulty || "") + '</span></div><h3>' + esc(item.topicName) + '</h3><p class="question-prompt small">' + esc(item.prompt) + '</p><div class="reference-answer"><span>参考答案</span><strong>' + esc(item.answer) + '</strong><p>' + esc(item.explanation) + '</p></div><div class="wrong-actions"><button class="primary-btn" data-retry="' + esc(item.id) + '">再练一次</button><button class="ghost-btn" data-remove="' + esc(item.id) + '">移出错题本</button></div></article>').join("") + '</div>' : '<section class="empty-card"><div class="completion-icon">✓</div><h2>目前没有待复习错题</h2><p>练习中答错的题目会自动出现在这里。</p></section>');
  document.querySelectorAll("[data-remove]").forEach(btn => btn.onclick = () => { delete state.wrong[btn.dataset.remove]; saveState(); renderView(); });
  document.querySelectorAll("[data-retry]").forEach(btn => btn.onclick = () => retryWrong(btn.dataset.retry));
}
async function retryWrong(id) {
  const item = state.wrong[id];
  if (!item) return;
  current.subject = item.subject;
  current.grade = item.grade <= 6 ? "pre" : String(item.grade);
  current.term = "all"; current.chapter = "all"; current.difficulty = "all";
  updateFilterControls();
  await loadSubjectQuestions(current.subject);
  const q = questionsCache.get(current.subject).find(x => x.id === id);
  if (!q) { alert("该题在当前题库版本中未找到。"); return; }
  queue = [q]; queueIndex = 0; currentQuestion = q;
  answered = false; revealed = false; selectedChoice = null; roundComplete = false;
  setView("practice");
}
function appendSafeSvg(target, raw) {
  if (!target || !raw) return;
  const allowedTags = new Set(["svg","g","path","line","polyline","polygon","rect","circle","ellipse","text","tspan","defs","marker","clipPath"]);
  const allowedAttrs = new Set(["xmlns","viewBox","width","height","x","y","x1","x2","y1","y2","cx","cy","r","rx","ry","d","points","fill","stroke","stroke-width","stroke-dasharray","stroke-linecap","stroke-linejoin","fill-rule","transform","font-size","font-family","text-anchor","dominant-baseline","marker-end","marker-start","id","opacity","clip-path"]);
  try {
    const parsed = new DOMParser().parseFromString(raw, "image/svg+xml");
    if (parsed.querySelector("parsererror")) throw new Error("bad svg");
    function copy(node) {
      if (node.nodeType === Node.TEXT_NODE) return document.createTextNode(node.nodeValue);
      if (node.nodeType !== Node.ELEMENT_NODE || !allowedTags.has(node.localName)) return null;
      const out = document.createElementNS("http://www.w3.org/2000/svg", node.localName);
      for (const attr of Array.from(node.attributes)) {
        if (!allowedAttrs.has(attr.name)) continue;
        const value = attr.value;
        if (/javascript:|https?:|data:/i.test(value)) continue;
        if (value.includes("url(") && !/^url\(#([A-Za-z0-9_-]+)\)$/.test(value)) continue;
        out.setAttribute(attr.name, value);
      }
      for (const child of Array.from(node.childNodes)) {
        const safe = copy(child);
        if (safe) out.appendChild(safe);
      }
      return out;
    }
    const safeSvg = copy(parsed.documentElement);
    if (safeSvg) target.appendChild(safeSvg);
  } catch (_) {
    target.textContent = "题目含图示，当前无法显示。";
  }
}
function bindEvents() {
  document.querySelectorAll(".tab").forEach(btn => btn.onclick = () => setView(btn.dataset.view));
  ["subjectFilter","gradeFilter","termFilter","chapterFilter","difficultyFilter"].forEach(id => {
    $(id).onchange = async () => {
      const previousSubject = current.subject;
      updateFiltersFromUi();
      topicPage = 1;
      topicSearch = "";
      updateChapterOptions();
      if (current.subject !== previousSubject) await loadSubjectQuestions(current.subject);
      if (current.view === "practice") {
        await loadSubjectQuestions(current.subject);
        buildQueue(questionsCache.get(current.subject));
      }
      renderView();
    };
  });
}
async function init() {
  try {
    const [m, s, t, d, st, qi] = await Promise.all([
      getJson(DATA + "manifest.json"),
      getJson(DATA + "subjects.json"),
      getJson(DATA + "topics.json"),
      getJson(DATA + "dependencies.json"),
      getJson(DATA + "standards.json"),
      getJson(DATA + "question-index.json")
    ]);
    manifest = m; subjects = s.subjects; topics = t; dependencies = d; questionIndex = qi;
    manifest._standards = st;
    buildIndexes();
    renderShell();
    updateFilterControls();
    bindEvents();
    updateStats();
    await loadSubjectQuestions(current.subject);
    buildQueue(questionsCache.get(current.subject));
    renderView();
  } catch (error) {
    $("app").innerHTML = '<div class="load-error"><h1>学习数据加载失败</h1><p>' + esc(error.message || error) + '</p><p>请刷新页面；如果刚刚更新版本，等待 GitHub Pages 部署完成后再试。</p></div>';
  }
}
init();
})();