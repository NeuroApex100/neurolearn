
"use strict";

const DATA_PATH = "data/";
const STORAGE_KEY = "neurolearn_progress_v2";

const chapters = [
  { file: "01_stroke.json", title: "بیماری‌های عروق مغزی و سکته" },
  { file: "02_epilepsy.json", title: "صرع و اختلالات تشنجی" },
  { file: "03_headache.json", title: "سردرد" },
  { file: "04_dementia.json", title: "دمانس و اختلالات حافظه" },
  { file: "05_coma.json", title: "کما" },
  { file: "06_demyelination.json", title: "ام‌اس و بیماری‌های دمیلینه‌کننده" },
  { file: "07_neuroinfection.json", title: "عفونت‌های سیستم عصبی" },
  { file: "08_viral_prion.json", title: "عفونت‌های ویروسی و پریونی" },
  { file: "09_degenerative.json", title: "بیماری‌های دژنراتیو" },
  { file: "10_sleep.json", title: "اختلالات خواب" }
];

const $ = (id) => document.getElementById(id);

const chapterSelect = $("chapterSelect");
const loadChapterBtn = $("loadChapterBtn");
const resumeBtn = $("resumeBtn");
const statusMessage = $("statusMessage");

const quizSection = $("quizSection");
const chapterTitle = $("chapterTitle");
const questionCounter = $("questionCounter");
const progressBar = $("progressBar");
const questionStem = $("questionStem");
const optionsContainer = $("optionsContainer");

const feedbackBox = $("feedbackBox");
const answerFeedback = $("answerFeedback");
const optionExplanations = $("optionExplanations");
const examTip = $("examTip");

const previousBtn = $("previousBtn");
const nextBtn = $("nextBtn");
const finishBtn = $("finishBtn");

const sessionSummary = $("sessionSummary");
const summaryAnswered = $("summaryAnswered");
const summaryCorrect = $("summaryCorrect");
const summaryPercent = $("summaryPercent");
const backToQuizBtn = $("backToQuizBtn");

const sessionChart = $("sessionChart");
const sessionTableBody = $("sessionTableBody");
const backupBtn = $("backupBtn");
const reviewBookmarksBtn = $("reviewBookmarksBtn");
const toggleBookmarkBtn = $("toggleBookmarkBtn");

let currentSession = null;
let currentQuestions = [];
let currentQuestionIndexes = [];
let totalChapterQuestionCount = 0;
let currentChapter = null;
let currentQuestionIndex = 0;
let savedData = loadSavedData();

let questionSelectionMode = "all";
let questionOrderMode = "asc";
let questionSelectionPreview = null;
let isBookmarkReviewMode = false;

// Google Analytics: فقط رویدادهای کلی و بدون متن سؤال یا پاسخ ارسال می‌شوند.
const ANALYTICS_CONSENT_KEY = "neurolearn_analytics_consent";

function trackEvent(eventName, parameters = {}) {
  try {
    if (
      localStorage.getItem(ANALYTICS_CONSENT_KEY) !== "granted" ||
      typeof window.gtag !== "function"
    ) {
      return;
    }
    window.gtag("event", eventName, parameters);
  } catch (error) {
    console.warn("Analytics event could not be sent:", error);
  }
}

function setupAnalyticsConsent() {
  let consent = null;
  try {
    consent = localStorage.getItem(ANALYTICS_CONSENT_KEY);
  } catch (error) {
    console.warn("Analytics consent could not be read:", error);
  }

  if (consent === "granted") {
    if (typeof window.gtag === "function") {
      window.gtag("consent", "update", { analytics_storage: "granted" });
      window.gtag("event", "page_view");
    }
    return;
  }

  if (consent === "denied") return;

  const banner = document.createElement("aside");
  banner.id = "analyticsConsentBanner";
  banner.setAttribute("role", "dialog");
  banner.setAttribute("aria-label", "تنظیمات حریم خصوصی و آمارگیری");
  banner.style.cssText = [
    "position:fixed", "z-index:9999", "bottom:16px", "right:16px",
    "left:16px", "max-width:720px", "margin:0 auto", "padding:16px",
    "background:#fff", "color:#202b38", "border:1px solid #dce4ee",
    "border-radius:12px", "box-shadow:0 4px 24px rgba(0,0,0,.18)",
    "font-family:inherit", "direction:rtl", "line-height:1.8"
  ].join(";");

  const message = document.createElement("p");
  message.textContent =
    "برای بهبود NeuroLearn، می‌توانیم آمار کلی بازدید و استفاده از فصل‌ها را با Google Analytics جمع‌آوری کنیم. متن سؤال‌ها، پاسخ‌های شما و اطلاعات هویتی در این آمار ارسال نمی‌شود. انتخاب شما در همین مرورگر ذخیره می‌شود.";
  message.style.margin = "0 0 12px";

  const actions = document.createElement("div");
  actions.style.cssText = "display:flex;gap:8px;flex-wrap:wrap";

  const accept = document.createElement("button");
  accept.type = "button";
  accept.textContent = "موافقت و فعال‌سازی آمارگیری";
  accept.style.cssText =
    "padding:9px 14px;border:0;border-radius:8px;background:#1769aa;color:#fff;cursor:pointer;font:inherit";

  const reject = document.createElement("button");
  reject.type = "button";
  reject.textContent = "عدم موافقت";
  reject.style.cssText =
    "padding:9px 14px;border:1px solid #9aa8b6;border-radius:8px;background:#fff;color:#202b38;cursor:pointer;font:inherit";

  accept.addEventListener("click", () => {
    try {
      localStorage.setItem(ANALYTICS_CONSENT_KEY, "granted");
    } catch (error) {
      console.warn("Analytics consent could not be saved:", error);
    }
    if (typeof window.gtag === "function") {
      window.gtag("consent", "update", { analytics_storage: "granted" });
      window.gtag("event", "page_view");
    }
    banner.remove();
  });

  reject.addEventListener("click", () => {
    try {
      localStorage.setItem(ANALYTICS_CONSENT_KEY, "denied");
    } catch (error) {
      console.warn("Analytics consent could not be saved:", error);
    }
    if (typeof window.gtag === "function") {
      window.gtag("consent", "update", { analytics_storage: "denied" });
    }
    banner.remove();
  });

  actions.append(accept, reject);
  banner.append(message, actions);
  document.body.appendChild(banner);
}

function loadSavedData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { sessions: {}, history: [], bookmarks: {} };
    }

    const parsed = JSON.parse(raw);
    const oldHistory = Array.isArray(parsed.history) ? parsed.history : [];
    const historyByChapter = {};
    oldHistory.forEach((record) => {
      const chapterKey = record && record.chapterFile ? record.chapterFile : "__legacy_unknown_chapter__";
      if (!historyByChapter[chapterKey]) historyByChapter[chapterKey] = [];
      historyByChapter[chapterKey].push(record);
    });
    const retainedHistory = Object.values(historyByChapter)
      .flatMap((records) => records.slice(-5));
    return {
      sessions: parsed.sessions || {},
      history: retainedHistory,
      bookmarks: parsed.bookmarks && typeof parsed.bookmarks === "object" ? parsed.bookmarks : {}
    };
  } catch (error) {
    console.warn("Could not read saved progress:", error);
    return { sessions: {}, history: [], bookmarks: {} };
  }
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(savedData));
    renderHistory();
    updateBookmarkReviewButton();
  } catch (error) {
    console.error("Could not save progress:", error);
    statusMessage.textContent =
      "ذخیره‌سازی مرورگر در دسترس نیست؛ فضای ذخیره‌سازی را بررسی کنید.";
  }
}

function setStatus(message) {
  statusMessage.textContent = message;
}

function getQuestionList(data) {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.questions)) return data.questions;
  return [];
}

function getQuestionText(question) {
  return question.stem ||
    question.question ||
    question.text ||
    "متن سؤال موجود نیست.";
}

function getOptions(question) {
  if (Array.isArray(question.options)) {
    return question.options.map((option) => {
      if (typeof option === "string") return option;
      return option && (option.text || option.label) || "";
    });
  }

  return [];
}

function getCorrectIndex(question) {
  let value = question.correctIndex;

  if (value === undefined) value = question.answerIndex;
  if (value === undefined) value = question.correctAnswer;

  if (typeof value === "string") {
    const letters = ["A", "B", "C", "D"];
    const letterIndex = letters.indexOf(value.trim().toUpperCase());
    if (letterIndex !== -1) return letterIndex;

    const number = Number(value);
    if (Number.isInteger(number)) value = number;
  }

  if (Number.isInteger(value)) {
    // این برنامه از اندیس صفرمبنا استفاده می‌کند.
    return value;
  }

  return -1;
}

function getExplanation(question) {
  return question.explanation ||
    question.rationale ||
    question.answerExplanation ||
    "";
}

function getOptionExplanation(question, index) {
  const explanations =
    question.optionExplanations ||
    question.wrongOptionExplanations ||
    [];

  if (Array.isArray(explanations)) {
    return explanations[index] || "";
  }

  if (explanations && typeof explanations === "object") {
    return explanations[index] ||
      explanations[String.fromCharCode(65 + index)] ||
      "";
  }

  return "";
}

function getExamTip(question) {
  return question.examTip || question.examTrap || "";
}

function getSelectionModeLabel(mode) {
  if (mode === "odd") return "سؤالات فرد";
  if (mode === "even") return "سؤالات زوج";
  return "تمام سؤالات";
}

function getOrderModeLabel(mode) {
  return mode === "desc" ? "از آخر به اول" : "از اول به آخر";
}

function getSelectedQuizConfig() {
  const selectionControl = $("questionSelectionMode");
  const orderControl = $("questionOrderMode");

  return {
    selectionMode: selectionControl ? selectionControl.value : questionSelectionMode,
    orderMode: orderControl ? orderControl.value : questionOrderMode
  };
}

function buildQuestionIndexes(total, selectionMode, orderMode) {
  const indexes = [];

  for (let index = 0; index < total; index += 1) {
    const questionNumber = index + 1;
    const isSelected =
      selectionMode === "all" ||
      (selectionMode === "odd" && questionNumber % 2 === 1) ||
      (selectionMode === "even" && questionNumber % 2 === 0);

    if (isSelected) indexes.push(index);
  }

  if (orderMode === "desc") indexes.reverse();
  return indexes;
}

function getSavedQuestionIndexes(session, total) {
  // نشست‌های نسخه‌های قبلی questionIndexes نداشتند؛ آن‌ها همه سؤال‌ها
  // را با ترتیب اصلی اجرا می‌کردند و باید بدون از دست رفتن پیشرفت بازیابی شوند.
  if (!Array.isArray(session.questionIndexes)) {
    return Array.from({ length: total }, (_, index) => index);
  }

  const seen = new Set();
  const validIndexes = session.questionIndexes
    .map((value) => Number(value))
    .filter((index) => {
      if (!Number.isInteger(index) || index < 0 || index >= total || seen.has(index)) {
        return false;
      }
      seen.add(index);
      return true;
    });

  return validIndexes.length
    ? validIndexes
    : Array.from({ length: total }, (_, index) => index);
}

function createQuestionSelectionControls() {
  if ($("questionSelectionPanel")) return;

  const panel = document.createElement("section");
  panel.id = "questionSelectionPanel";
  panel.className = "question-selection-panel";
  panel.setAttribute("aria-label", "تنظیمات آزمون");

  const heading = document.createElement("h3");
  heading.textContent = "تنظیمات آزمون";

  const grid = document.createElement("div");
  grid.className = "question-selection-grid";

  const selectionField = document.createElement("div");
  selectionField.className = "question-selection-field";
  const selectionLabel = document.createElement("label");
  selectionLabel.htmlFor = "questionSelectionMode";
  selectionLabel.textContent = "انتخاب سؤالات";
  const selectionSelect = document.createElement("select");
  selectionSelect.id = "questionSelectionMode";
  selectionSelect.setAttribute("aria-label", "انتخاب سؤالات برای آزمون");
  [
    ["all", "تمام سؤالات"],
    ["odd", "فقط سؤالات فرد (۱، ۳، ۵، ...)"],
    ["even", "فقط سؤالات زوج (۲، ۴، ۶، ...)" ]
  ].forEach(([value, label]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    selectionSelect.appendChild(option);
  });
  selectionSelect.value = questionSelectionMode;
  selectionSelect.addEventListener("change", () => {
    questionSelectionMode = selectionSelect.value;
    updateQuestionSelectionPreview();
  });
  selectionField.append(selectionLabel, selectionSelect);

  const orderField = document.createElement("div");
  orderField.className = "question-selection-field";
  const orderLabel = document.createElement("label");
  orderLabel.htmlFor = "questionOrderMode";
  orderLabel.textContent = "ترتیب نمایش";
  const orderSelect = document.createElement("select");
  orderSelect.id = "questionOrderMode";
  orderSelect.setAttribute("aria-label", "ترتیب نمایش سؤالات");
  [
    ["asc", "از سؤال ۱ به سمت آخر"],
    ["desc", "از آخرین سؤال به سمت سؤال ۱"]
  ].forEach(([value, label]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    orderSelect.appendChild(option);
  });
  orderSelect.value = questionOrderMode;
  orderSelect.addEventListener("change", () => {
    questionOrderMode = orderSelect.value;
    updateQuestionSelectionPreview();
  });
  orderField.append(orderLabel, orderSelect);

  grid.append(selectionField, orderField);

  const help = document.createElement("p");
  help.className = "question-selection-help";
  help.textContent =
    "شماره فرد و زوج بر اساس شماره اصلی سؤال در بانک همان فصل محاسبه می‌شود. برای ادامه آزمون نیمه‌تمام، تنظیمات ذخیره‌شده همان آزمون بازیابی خواهد شد.";

  const preview = document.createElement("p");
  preview.id = "questionSelectionPreview";
  preview.className = "question-selection-preview";
  questionSelectionPreview = preview;

  panel.append(heading, grid, help, preview);

  const controls = chapterSelect.closest(".chapter-controls");
  if (controls && controls.parentElement) {
    controls.insertAdjacentElement("afterend", panel);
  } else if (statusMessage && statusMessage.parentElement) {
    statusMessage.insertAdjacentElement("beforebegin", panel);
  } else {
    document.body.insertBefore(panel, document.body.firstChild);
  }

  updateQuestionSelectionPreview();
}

function updateQuestionSelectionPreview(totalQuestions = null) {
  if (!questionSelectionPreview) return;

  const config = getSelectedQuizConfig();
  questionSelectionMode = config.selectionMode;
  questionOrderMode = config.orderMode;

  const selectedChapter = chapters.find((item) => item.file === chapterSelect.value);
  const chapterName = selectedChapter ? selectedChapter.title : "فصل انتخاب‌شده";

  if (Number.isInteger(totalQuestions) && totalQuestions > 0) {
    const count = buildQuestionIndexes(
      totalQuestions,
      config.selectionMode,
      config.orderMode
    ).length;
    questionSelectionPreview.textContent =
      `${chapterName}: ${count} سؤال از ${totalQuestions} سؤال برای این آزمون انتخاب می‌شود.`;
  } else {
    const modeText = getSelectionModeLabel(config.selectionMode);
    const orderText = getOrderModeLabel(config.orderMode);
    questionSelectionPreview.textContent =
      `انتخاب فعلی: ${modeText}، ${orderText}.`;
  }
}


function getQuestionIdentity(question) {
  const explicitId = question.id ?? question.questionId ?? question.qid ?? question.uid;
  if (explicitId !== undefined && explicitId !== null && String(explicitId).trim()) {
    return String(explicitId).trim();
  }
  return String(getQuestionText(question)).trim();
}

function makeBookmarkKey(chapterFile, question) {
  return String(chapterFile) + "::" + getQuestionIdentity(question);
}

function countBookmarksForChapter(chapterFile) {
  if (!chapterFile) return 0;
  const prefix = String(chapterFile) + "::";
  return Object.keys(savedData.bookmarks || {}).filter((key) => key.startsWith(prefix)).length;
}

function updateBookmarkReviewButton() {
  if (!reviewBookmarksBtn) return;
  const chapterFile = chapterSelect ? chapterSelect.value : "";
  const count = countBookmarksForChapter(chapterFile);
  reviewBookmarksBtn.textContent = "مرور سؤالات نشان‌دار این فصل (" + count + ")";
  reviewBookmarksBtn.disabled = !chapterFile || count === 0;
}

function updateBookmarkButton() {
  if (!toggleBookmarkBtn || !currentQuestions.length || !currentChapter) return;
  const question = currentQuestions[currentQuestionIndex];
  const chapterFile = question._bookmarkChapterFile || currentChapter.file;
  const marked = Boolean(savedData.bookmarks[makeBookmarkKey(chapterFile, question)]);
  toggleBookmarkBtn.textContent = marked ? "★ این سؤال نشان‌دار است" : "☆ نشان‌دار کردن سؤال";
  toggleBookmarkBtn.classList.toggle("is-bookmarked", marked);
  toggleBookmarkBtn.setAttribute("aria-pressed", marked ? "true" : "false");
}

function toggleCurrentBookmark() {
  if (!currentQuestions.length || !currentChapter) return;
  const question = currentQuestions[currentQuestionIndex];
  const chapterFile = question._bookmarkChapterFile || currentChapter.file;
  const chapterTitle = question._bookmarkChapterTitle || currentChapter.title;
  const originalIndex = Number.isInteger(question._bookmarkSourceIndex)
    ? question._bookmarkSourceIndex
    : (currentQuestionIndexes[currentQuestionIndex] ?? currentQuestionIndex);
  const key = makeBookmarkKey(chapterFile, question);

  if (savedData.bookmarks[key]) {
    delete savedData.bookmarks[key];
    setStatus("نشان این سؤال از فهرست همین فصل برداشته شد.");
  } else {
    savedData.bookmarks[key] = {
      chapterFile,
      chapterTitle,
      questionIdentity: getQuestionIdentity(question),
      questionIndex: originalIndex,
      stem: getQuestionText(question),
      markedAt: new Date().toISOString()
    };
    setStatus("سؤال به فهرست نشان‌دارهای همین فصل اضافه شد.");
  }
  saveData();
  updateBookmarkButton();
  updateBookmarkReviewButton();
}

async function startBookmarkedReview() {
  const chapterFile = chapterSelect.value;
  const chapter = chapters.find((item) => item.file === chapterFile);
  if (!chapter) {
    setStatus("ابتدا فصل موردنظر را انتخاب کنید.");
    return;
  }

  const bookmarkCount = countBookmarksForChapter(chapter.file);
  if (!bookmarkCount) {
    setStatus("برای این فصل هنوز سؤالی نشان‌دار نشده است.");
    return;
  }

  reviewBookmarksBtn.disabled = true;
  setStatus("در حال بارگذاری سؤالات نشان‌دار فصل انتخاب‌شده...");
  try {
    const response = await fetch(DATA_PATH + chapter.file, { cache: "no-store" });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const data = await response.json();
    const allQuestions = getQuestionList(data);
    const indexes = [];
    const markedQuestions = [];

    allQuestions.forEach((question, index) => {
      if (!savedData.bookmarks[makeBookmarkKey(chapter.file, question)]) return;
      indexes.push(index);
      markedQuestions.push({
        ...question,
        _bookmarkChapterFile: chapter.file,
        _bookmarkChapterTitle: chapter.title,
        _bookmarkSourceIndex: index
      });
    });

    if (!markedQuestions.length) {
      setStatus("نشان‌های ذخیره‌شده با سؤالات فعلی این فصل تطابق ندارند.");
      return;
    }

    currentChapter = chapter;
    currentQuestionIndexes = indexes;
    totalChapterQuestionCount = allQuestions.length;
    currentQuestions = markedQuestions;
    currentQuestionIndex = 0;
    isBookmarkReviewMode = true;
    currentSession = {
      chapterFile: chapter.file,
      chapterTitle: chapter.title + " — مرور نشان‌دارها",
      startedAt: new Date().toISOString(),
      currentIndex: 0,
      answers: {},
      completed: false,
      isBookmarkReview: true,
      questionIndexes: indexes.slice(),
      totalChapterQuestions: allQuestions.length
    };

    chapterTitle.textContent = chapter.title + " — مرور سؤالات نشان‌دار";
    sessionSummary.hidden = true;
    quizSection.hidden = false;
    renderQuestion();
    setStatus(markedQuestions.length + " سؤال نشان‌دار از فصل «" + chapter.title + "» برای مرور آماده شد.");
  } catch (error) {
    console.error(error);
    setStatus("بارگذاری سؤالات نشان‌دار ناموفق بود. فایل فصل را بررسی کنید.");
  } finally {
    updateBookmarkReviewButton();
  }
}

function makeSessionKey(chapter) {
  return chapter.file;
}

function startNewSession(chapter, questions, config = getSelectedQuizConfig()) {
  const key = makeSessionKey(chapter);
  const oldSession = savedData.sessions[key];

  // اگر نشست نیمه‌تمام وجود دارد، آن را ناخواسته بازنویسی نکن.
  if (oldSession && !oldSession.completed) {
    const continueOld = window.confirm(
      "برای این فصل یک نشست نیمه‌تمام وجود دارد.\n" +
      "برای ادامه همان نشست، گزینه «ادامه آخرین نشست» را بزنید.\n\n" +
      "آیا می‌خواهید نشست جدیدی با تنظیمات انتخاب‌شده شروع کنید؟"
    );

    if (!continueOld) {
      resumeSession(chapter, questions);
      return;
    }
  }

  const questionIndexes = buildQuestionIndexes(
    questions.length,
    config.selectionMode,
    config.orderMode
  );

  if (!questionIndexes.length) {
    setStatus("با تنظیمات انتخاب‌شده سؤالی برای آزمون وجود ندارد.");
    return;
  }

  isBookmarkReviewMode = false;
  currentChapter = chapter;
  totalChapterQuestionCount = questions.length;
  currentQuestionIndexes = questionIndexes;
  currentQuestions = questionIndexes.map((index) => questions[index]);
  currentQuestionIndex = 0;

  currentSession = {
    chapterFile: chapter.file,
    chapterTitle: chapter.title,
    startedAt: new Date().toISOString(),
    currentIndex: 0,
    answers: {},
    completed: false,
    selectionMode: config.selectionMode,
    orderMode: config.orderMode,
    questionIndexes: questionIndexes.slice(),
    totalChapterQuestions: questions.length
  };

  chapterTitle.textContent =
    `${chapter.title} — ${getSelectionModeLabel(config.selectionMode)} — ${getOrderModeLabel(config.orderMode)}`;

  savedData.sessions[key] = currentSession;
  saveData();
  trackEvent("chapter_start", {
    chapter_file: chapter.file,
    chapter_title: chapter.title,
    selection_mode: config.selectionMode,
    question_order: config.orderMode,
    selected_question_count: currentQuestions.length
  });
  sessionSummary.hidden = true;
  quizSection.hidden = false;
  renderQuestion();
  setStatus(
    `نشست جدید آغاز شد: ${currentQuestions.length} سؤال انتخاب شده است. پیشرفت شما به‌صورت خودکار ذخیره می‌شود.`
  );
}

function resumeSession(chapter, questions) {
  const key = makeSessionKey(chapter);
  const session = savedData.sessions[key];

  if (!session || session.completed) {
    setStatus("برای این فصل نشست نیمه‌تمامی پیدا نشد؛ یک نشست جدید شروع کنید.");
    return;
  }

  isBookmarkReviewMode = false;
  currentChapter = chapter;
  totalChapterQuestionCount = questions.length;
  currentQuestionIndexes = getSavedQuestionIndexes(session, questions.length);
  currentQuestions = currentQuestionIndexes.map((index) => questions[index]);
  currentSession = session;

  // برای نشست‌های قدیمی، تنظیمات پیش‌فرض همه سؤال‌ها و ترتیب صعودی است.
  currentSession.selectionMode =
    ["all", "odd", "even"].includes(currentSession.selectionMode)
      ? currentSession.selectionMode
      : "all";
  currentSession.orderMode = currentSession.orderMode === "desc" ? "desc" : "asc";
  currentSession.questionIndexes = currentQuestionIndexes.slice();
  currentSession.totalChapterQuestions = questions.length;

  // تنظیمات انتخاب‌گر نیز با نشست بازیابی‌شده هماهنگ می‌شوند.
  const selectionControl = $("questionSelectionMode");
  const orderControl = $("questionOrderMode");
  if (selectionControl) selectionControl.value = currentSession.selectionMode;
  if (orderControl) orderControl.value = currentSession.orderMode;
  questionSelectionMode = currentSession.selectionMode;
  questionOrderMode = currentSession.orderMode;
  updateQuestionSelectionPreview(questions.length);

  currentQuestionIndex = Math.min(
    Math.max(Number(session.currentIndex) || 0, 0),
    Math.max(currentQuestions.length - 1, 0)
  );

  chapterTitle.textContent =
    `${chapter.title} — ${getSelectionModeLabel(currentSession.selectionMode)} — ${getOrderModeLabel(currentSession.orderMode)}`;

  trackEvent("chapter_resume", {
    chapter_file: chapter.file,
    chapter_title: chapter.title,
    selection_mode: currentSession.selectionMode,
    question_order: currentSession.orderMode
  });

  sessionSummary.hidden = true;
  quizSection.hidden = false;
  renderQuestion();
  setStatus("نشست قبلی با همان انتخاب و ترتیب ذخیره‌شده بازیابی شد.");
}

async function loadChapter(mode) {
  const file = chapterSelect.value;
  const chapter = chapters.find((item) => item.file === file);

  if (!chapter) {
    setStatus("لطفاً ابتدا یک فصل انتخاب کنید.");
    return;
  }

  setStatus("در حال بارگذاری سؤالات...");
  loadChapterBtn.disabled = true;
  resumeBtn.disabled = true;

  try {
    const response = await fetch(DATA_PATH + chapter.file, {
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error("HTTP " + response.status);
    }

    const data = await response.json();
    const questions = getQuestionList(data);

    if (!questions.length) {
      throw new Error("فایل فصل فاقد فهرست سؤال معتبر است.");
    }

    updateQuestionSelectionPreview(questions.length);
    const unfinished = savedData.sessions[chapter.file];

    if (mode === "resume") {
      if (unfinished && !unfinished.completed) {
        resumeSession(chapter, questions);
      } else {
        setStatus("نشست نیمه‌تمامی برای این فصل پیدا نشد.");
      }
    } else {
      startNewSession(chapter, questions, getSelectedQuizConfig());
    }
  } catch (error) {
    console.error(error);
    setStatus(
      "بارگذاری فصل ناموفق بود. مسیر فایل JSON و قالب آن را بررسی کنید."
    );
  } finally {
    loadChapterBtn.disabled = false;
    resumeBtn.disabled = false;
  }
}

function renderQuestion() {
  if (!currentQuestions.length || !currentSession) return;

  const question = currentQuestions[currentQuestionIndex];
  const options = getOptions(question);
  const savedAnswer = currentSession.answers[currentQuestionIndex];
  const correctIndex = getCorrectIndex(question);
  const originalQuestionNumber = (currentQuestionIndexes[currentQuestionIndex] ?? currentQuestionIndex) + 1;

  questionCounter.textContent =
    `سؤال ${originalQuestionNumber} از ${totalChapterQuestionCount} — تمرین ${currentQuestionIndex + 1} از ${currentQuestions.length}`;

  const answeredCount = Object.keys(currentSession.answers).length;
  progressBar.style.width =
    `${Math.min(100, (answeredCount / currentQuestions.length) * 100)}%`;

  questionStem.textContent = getQuestionText(question);
  updateBookmarkButton();
  optionsContainer.replaceChildren();

  options.forEach((optionText, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "option";

    const label = document.createElement("span");
    label.className = "option-label";
    label.textContent = String.fromCharCode(65 + index) + " —";

    const text = document.createElement("span");
    text.textContent = optionText;

    button.append(label, text);

    if (savedAnswer) {
      button.disabled = true;
      if (index === correctIndex) button.classList.add("correct");
      if (index === savedAnswer.selectedIndex && !savedAnswer.isCorrect) {
        button.classList.add("incorrect");
      }
    } else {
      button.addEventListener("click", () => selectAnswer(index));
    }

    optionsContainer.appendChild(button);
  });

  previousBtn.disabled = currentQuestionIndex === 0;
  nextBtn.textContent =
    currentQuestionIndex === currentQuestions.length - 1
      ? "مشاهده آمار نشست"
      : "سؤال بعدی";

  if (savedAnswer) {
    showFeedback(question, savedAnswer);
  } else {
    feedbackBox.hidden = true;
  }

  currentSession.currentIndex = currentQuestionIndex;
  saveData();
}

function selectAnswer(selectedIndex) {
  if (!currentSession || currentSession.completed) return;

  const question = currentQuestions[currentQuestionIndex];

  if (currentSession.answers[currentQuestionIndex]) return;

  const correctIndex = getCorrectIndex(question);
  const isCorrect = selectedIndex === correctIndex;

  currentSession.answers[currentQuestionIndex] = {
    selectedIndex,
    isCorrect,
    answeredAt: new Date().toISOString()
  };
  trackEvent("quiz_answer", {
    chapter_file: currentChapter ? currentChapter.file : "unknown",
    is_correct: isCorrect
  });

  currentSession.currentIndex = currentQuestionIndex;
  saveData();
  renderQuestion();

  setStatus(
    isCorrect
      ? "پاسخ شما صحیح است."
      : "پاسخ شما ثبت شد. توضیح گزینه‌ها را مرور کنید."
  );
}

function showFeedback(question, savedAnswer) {
  feedbackBox.hidden = false;

  const correctIndex = getCorrectIndex(question);
  const correctText =
    correctIndex >= 0
      ? getOptions(question)[correctIndex] || ""
      : "پاسخ صحیح در فایل مشخص نشده است.";

  answerFeedback.textContent =
    (savedAnswer.isCorrect ? "آفرین، پاسخ شما صحیح است. " :
      "پاسخ شما صحیح نیست. ") +
    "پاسخ صحیح: " + correctText +
    (getExplanation(question) ? "\n\n" + getExplanation(question) : "");

  optionExplanations.replaceChildren();

  getOptions(question).forEach((option, index) => {
    const explanation = getOptionExplanation(question, index);
    if (!explanation) return;

    const item = document.createElement("div");
    item.className = "option-explanation";

    // برچسب گزینه در ستون مستقل قرار می‌گیرد.
    const strong = document.createElement("strong");
    strong.className = "option-explanation-label";
    strong.dir = "ltr";
    strong.textContent = String.fromCharCode(65 + index);

    const text = document.createElement("span");
    text.className = "option-explanation-text";

    // جهت پایه متن فارسی است؛ واژه‌های انگلیسی درون جمله
    // به‌وسیله الگوریتم دوجهته مرورگر نمایش داده می‌شوند.
    text.dir = "rtl";
    text.textContent = explanation;

    item.append(strong, text);
    optionExplanations.appendChild(item);
  });

  const tip = getExamTip(question);
  examTip.hidden = !tip;
  examTip.textContent = tip ? "نکته/تله آزمونی: " + tip : "";
}

function goToQuestion(index) {
  if (index < 0 || index >= currentQuestions.length) return;

  currentQuestionIndex = index;
  currentSession.currentIndex = index;
  saveData();
  renderQuestion();
}

function calculateStats(session) {
  const answers = Object.values(session.answers || {});
  const answered = answers.length;
  const correct = answers.filter((answer) => answer.isCorrect).length;

  return {
    answered,
    correct,
    percent: answered ? Math.round((correct / answered) * 100) : 0
  };
}

function finishSession() {
  if (!currentSession || !currentChapter) return;

  const stats = calculateStats(currentSession);
  if (isBookmarkReviewMode) {
    summaryAnswered.textContent = stats.answered;
    summaryCorrect.textContent = stats.correct;
    summaryPercent.textContent = stats.percent + "٪";
    quizSection.hidden = true;
    sessionSummary.hidden = false;
    setStatus("مرور سؤالات نشان‌دار پایان یافت؛ این مرور در آمار نشست‌های آزمون ثبت نمی‌شود.");
    return;
  }

  const key = makeSessionKey(currentChapter);

  currentSession.completed = true;
  currentSession.finishedAt = new Date().toISOString();
  currentSession.stats = stats;
  trackEvent("session_complete", {
    chapter_file: currentChapter.file,
    chapter_title: currentChapter.title,
    answered_count: stats.answered,
    correct_count: stats.correct,
    score_percent: stats.percent,
    total_questions: currentQuestions.length
  });

  savedData.sessions[key] = currentSession;
  savedData.history.push({
    chapterFile: currentChapter.file,
    chapterTitle: currentChapter.title,
    startedAt: currentSession.startedAt,
    finishedAt: currentSession.finishedAt,
    answered: stats.answered,
    correct: stats.correct,
    percent: stats.percent,
    totalQuestions: currentQuestions.length,
    chapterTotalQuestions: totalChapterQuestionCount,
    selectionMode: currentSession.selectionMode || "all",
    orderMode: currentSession.orderMode || "asc"
  });

  // فقط پنج نشست آخر هر فصل نگهداری می‌شود؛ تاریخچه فصل‌های دیگر مستقل است.
  const thisChapterHistory = savedData.history
    .filter((record) => record.chapterFile === currentChapter.file)
    .slice(-5);
  savedData.history = savedData.history.filter(
    (record) => record.chapterFile !== currentChapter.file
  ).concat(thisChapterHistory);

  saveData();

  summaryAnswered.textContent = stats.answered;
  summaryCorrect.textContent = stats.correct;
  summaryPercent.textContent = stats.percent + "٪";

  quizSection.hidden = true;
  sessionSummary.hidden = false;
  renderHistory();
  setStatus(
    `نشست پایان یافت: ${currentQuestions.length} سؤال در این آزمون در نظر گرفته شد و آمار آن ذخیره شد.`
  );
}

function formatHistoryTitle(record) {
  const title = record.chapterTitle || record.chapterFile || "";
  if (!title) return "";

  const hasSettings = record.selectionMode || record.orderMode;
  if (!hasSettings) return title;

  return `${title} (${getSelectionModeLabel(record.selectionMode || "all")}، ${getOrderModeLabel(record.orderMode || "asc")})`;
}

function renderHistory() {
  const selectedFile = chapterSelect ? chapterSelect.value : "";
  const selectedChapter = chapters.find((chapter) => chapter.file === selectedFile);
  const recent = selectedFile
    ? savedData.history.filter((record) => record.chapterFile === selectedFile).slice(-5).reverse()
    : [];

  sessionChart.replaceChildren();
  sessionTableBody.replaceChildren();

  if (!selectedChapter) {
    const empty = document.createElement("p");
    empty.className = "chart-empty";
    empty.textContent = "برای مشاهده آمار، ابتدا یک فصل را از فهرست بالا انتخاب کنید.";
    sessionChart.appendChild(empty);
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 6;
    cell.textContent = "فصلی انتخاب نشده است.";
    row.appendChild(cell);
    sessionTableBody.appendChild(row);
    return;
  }

  if (!recent.length) {
    const empty = document.createElement("p");
    empty.className = "chart-empty";
    empty.textContent = "هنوز نشست تکمیل‌شده‌ای برای این فصل ثبت نشده است.";
    sessionChart.appendChild(empty);
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 6;
    cell.textContent = "برای این فصل هنوز آماری وجود ندارد.";
    row.appendChild(cell);
    sessionTableBody.appendChild(row);
    return;
  }

  recent.slice().reverse().forEach((record, index) => {
    const item = document.createElement("div");
    item.className = "chart-item";
    const percent = document.createElement("div");
    percent.className = "chart-percent";
    percent.textContent = record.percent + "٪";
    const barArea = document.createElement("div");
    barArea.className = "chart-bar-area";
    const bar = document.createElement("div");
    bar.className = "chart-bar";
    bar.style.height = Math.max(2, record.percent) + "%";
    bar.title = `${selectedChapter.title}: ${record.percent} درصد`;
    barArea.appendChild(bar);
    const label = document.createElement("div");
    label.className = "chart-label";
    const dateLabel = record.finishedAt
      ? new Date(record.finishedAt).toLocaleDateString("fa-IR")
      : `نشست ${index + 1}`;
    label.textContent = dateLabel;
    item.append(percent, barArea, label);
    sessionChart.appendChild(item);
  });

  recent.forEach((record, index) => {
    const row = document.createElement("tr");
    const date = record.finishedAt
      ? new Date(record.finishedAt).toLocaleDateString("fa-IR")
      : "—";
    const selectionLabel = getSelectionModeLabel(record.selectionMode || "all");
    const orderLabel = getOrderModeLabel(record.orderMode || "asc");
    [
      recent.length - index,
      `${selectionLabel}، ${orderLabel}`,
      date,
      record.answered,
      record.correct,
      record.percent + "٪"
    ].forEach((value) => {
      const cell = document.createElement("td");
      cell.textContent = String(value);
      row.appendChild(cell);
    });
    sessionTableBody.appendChild(row);
  });
}

function resumeLatestSession() {
  const unfinished = Object.values(savedData.sessions)
    .filter((session) => session && !session.completed)
    .sort((a, b) =>
      new Date(b.startedAt || 0) - new Date(a.startedAt || 0)
    )[0];

  if (!unfinished) {
    setStatus("نشست نیمه‌تمامی برای ادامه وجود ندارد.");
    return;
  }

  chapterSelect.value = unfinished.chapterFile;
  updateBookmarkReviewButton();
  renderHistory();
  loadChapter("resume");
}

function downloadBackup() {
  const blob = new Blob(
    [JSON.stringify(savedData, null, 2)],
    { type: "application/json;charset=utf-8" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "neurolearn-backup.json";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function initialize() {
  setupAnalyticsConsent();
  createQuestionSelectionControls();

  const historyPanel = sessionChart ? sessionChart.closest(".panel") : null;
  if (historyPanel) {
    const historyHeading = historyPanel.querySelector("h2");
    if (historyHeading) historyHeading.textContent = "آمار پنج نشست آخر فصل انتخاب‌شده";
  }
  const historyTable = sessionTableBody ? sessionTableBody.closest("table") : null;
  if (historyTable) {
    const secondHeader = historyTable.querySelector("thead th:nth-child(2)");
    if (secondHeader) secondHeader.textContent = "تنظیمات آزمون";
  }

  chapters.forEach((chapter) => {
    const option = document.createElement("option");
    option.value = chapter.file;
    option.textContent = chapter.title;
    chapterSelect.appendChild(option);
  });

  loadChapterBtn.addEventListener("click", () => loadChapter("new"));
  resumeBtn.addEventListener("click", resumeLatestSession);
  chapterSelect.addEventListener("change", () => {
    updateQuestionSelectionPreview();
    updateBookmarkReviewButton();
    renderHistory();
  });

  previousBtn.addEventListener("click", () => {
    goToQuestion(currentQuestionIndex - 1);
  });

  nextBtn.addEventListener("click", () => {
    if (currentQuestionIndex === currentQuestions.length - 1) {
      finishSession();
    } else {
      goToQuestion(currentQuestionIndex + 1);
    }
  });

  finishBtn.addEventListener("click", () => {
    const confirmed = window.confirm(
      "آیا می‌خواهید نشست را پایان دهید و آمار آن ثبت شود؟"
    );
    if (confirmed) finishSession();
  });

  backToQuizBtn.addEventListener("click", () => {
    sessionSummary.hidden = true;
    quizSection.hidden = false;
    renderQuestion();
  });

  backupBtn.addEventListener("click", downloadBackup);
  if (toggleBookmarkBtn) toggleBookmarkBtn.addEventListener("click", toggleCurrentBookmark);
  if (reviewBookmarksBtn) reviewBookmarksBtn.addEventListener("click", startBookmarkedReview);

  updateQuestionSelectionPreview();
  updateBookmarkReviewButton();
  renderHistory();
}

initialize();
