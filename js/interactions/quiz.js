(function () {
  "use strict";

  const quizPanel = document.querySelector("[data-result-page]");
  const questionSlot = document.querySelector(".question-slot");
  const questionPrompt = document.querySelector(".question-prompt");
  const questionCounter = document.querySelector("#question-counter");
  const optionButtons = Array.from(
    document.querySelectorAll("[data-option-index]"),
  );
  const optionLabels = optionButtons.map(button => button.querySelector(".option-text"));
  const resultPage = quizPanel?.dataset.resultPage || "/result";
  const progressLabel = document.querySelector("#progress-label");
  const progressBar = document.querySelector("#quiz-progress");
  const previousButton = document.querySelector("#quiz-previous");
  const forwardButton = document.querySelector("#quiz-forward");
  const statusLabel = document.querySelector("#quiz-status");
  /* 测试的固定特征量。修改这些值时，需要同步检查题库校验和结果页。 */
  const SAMPLE_SIZE = 28;
  const QUIZ_STATE_KEY = "deceptionIndexQuizStateV3";
  const QUIZ_RESULT_KEY = "deceptionIndexQuizResultV3";
  const motion = window.QuizMotion.create({
    panel: quizPanel, card: questionSlot,
  });

  let questionBank = [];
  let dimensionDefinitions = [];
  let questions = [];
  let currentQuestionIndex = 0;
  let answers = [];
  let dimensionVector = window.DimensionVector.create();
  let bankRevision = "";
  let isChangingQuestion = false;

  function setControlsDisabled(disabled) {
    quizPanel.dataset.busy = String(disabled);
    optionButtons.forEach((button) => {
      button.disabled = disabled;
    });
    previousButton.hidden = currentQuestionIndex === 0;
    previousButton.disabled = disabled || currentQuestionIndex === 0;
    const canJumpForward = currentQuestionIndex < answers.length && answers.length < questions.length;
    forwardButton.hidden = !canJumpForward;
    forwardButton.disabled = disabled || !canJumpForward;
    if (!disabled) window.dispatchEvent?.(new Event("quiz:idle"));
  }

  function useStorage(action, key, value) {
    try {
      return sessionStorage[action](key, value);
    } catch (cause) {
      const error = new Error("浏览器无法读取或保存测试进度。", { cause });
      error.reason = "storage_unavailable";
      throw error;
    }
  }

  function showError(error, phase) {
    motion.cancel();
    setControlsDisabled(true);
    isChangingQuestion = true;
    quizPanel.classList.remove("is-answering");
    quizPanel.dataset.loadState = "error";
    let message = "测试暂时无法继续，请重新打开页面。";
    if (error.reason === "storage_unavailable") message = "无法读取或保存测试进度，请检查浏览器存储设置后重试。";
    else if (error.reason === "pool_insufficient") message = "有效题目尚未满足测试要求，暂时无法开始测试。";
    else if (error.reason === "attempts_exhausted") message = "暂时无法生成问卷，请重新开始。";
    else if (phase === "load") message = window.location.protocol === "file:"
      ? "当前浏览器无法直接读取本地题库，请通过本地服务器打开测试。"
      : "题库加载失败，请检查网络并通过本地服务器打开页面。";
    else if (phase === "data") message = "题库数据无效，暂时无法开始测试。";
    statusLabel.textContent = message;
    progressLabel.textContent = "—";
    console.error(error);
    window.dispatchEvent?.(new Event("quiz:idle"));
  }

  function readSavedState() {
    const raw = useStorage("getItem", QUIZ_STATE_KEY);
    if (raw === null) return null;
    try { return JSON.parse(raw) ?? { invalid: true }; }
    catch { return { invalid: true }; }
  }

  function saveState(next = { currentQuestionIndex, answers, dimensionVector }) {
    useStorage("setItem", QUIZ_STATE_KEY, JSON.stringify({
      ...next,
      questionIds: questions.map((question) => question.id),
      selectionVersion: window.QuestionSampler.SELECTION_VERSION,
      bankRevision,
    }));
  }

  function scoresMatch(saved, current) {
    return saved && typeof saved === "object" && !Array.isArray(saved)
      && Object.keys(saved).length === Object.keys(current).length
      && Object.entries(current).every(([key, score]) => saved[key] === score);
  }

  function restoreOrSampleQuestions(saved) {
    if (saved && saved.selectionVersion === window.QuestionSampler.SELECTION_VERSION
      && saved.bankRevision === bankRevision
      && Array.isArray(saved.questionIds) && saved.questionIds.length === SAMPLE_SIZE
      && new Set(saved.questionIds).size === SAMPLE_SIZE
      && Number.isInteger(saved.currentQuestionIndex) && saved.currentQuestionIndex >= 0
      && saved.currentQuestionIndex <= SAMPLE_SIZE
      && Array.isArray(saved.answers) && saved.answers.length >= saved.currentQuestionIndex
      && saved.answers.length <= SAMPLE_SIZE) {
      const questionMap = new Map(questionBank.map((question) => [question.id, question]));
      const restored = saved.questionIds.map((id) => questionMap.get(id));
      if (restored.every(Boolean) && window.QuestionSampler.validateSelection(restored).valid
        && saved.answers.every((answer, index) => {
          const option = restored[index].options.find((item) => item.id === answer?.option);
          return answer?.questionId === restored[index].id && option && scoresMatch(answer.scores, option.scores);
        })) {
        questions = restored;
        currentQuestionIndex = saved.currentQuestionIndex;
        answers = saved.answers;
        return;
      }
    }
    const sample = window.QuestionSampler.sampleStratified(questionBank, SAMPLE_SIZE);
    questions = sample.questions;
    currentQuestionIndex = 0;
    answers = [];
    if (saved) statusLabel.textContent = "原测试进度已失效，已为你重新生成问卷。";
  }

  function renderQuestion() {
    const question = questions[currentQuestionIndex];

    if (!question) {
      finishQuiz();
      return;
    }

    quizPanel.dataset.questionId = question.id;
    quizPanel.dataset.questionType = question.stratum;
    progressLabel.textContent = `${currentQuestionIndex + 1} / ${questions.length}`;
    progressBar.max = questions.length;
    progressBar.value = currentQuestionIndex + 1;
    questionPrompt.textContent = question.prompt;
    questionCounter.textContent = `QUESTION ${currentQuestionIndex + 1} / ${questions.length}`;
    questionSlot.setAttribute(
      "aria-label",
      `第 ${currentQuestionIndex + 1} 题：${question.prompt}`,
    );

    quizPanel.classList.remove("is-answering");
    optionButtons.forEach((button, optionIndex) => {
      const option = question.options[optionIndex];
      button.classList.remove("is-selected");
      button.classList.remove("is-pressing");
      optionLabels[optionIndex].textContent = option.text;
      button.dataset.option = option.id;
      button.setAttribute("aria-pressed", String(answers[currentQuestionIndex]?.option === option.id));
      button.setAttribute("aria-label", `${option.id}：${option.text}`);
    });

    setControlsDisabled(isChangingQuestion);
    // 各视口统一使用整页滚动，换题回到题干。
    window.scrollTo?.({ top: 0, behavior: "instant" });
  }

  function finishQuiz() {
    const normalizedDimensions = window.DimensionNormalizer.normalize({
      rawVector: dimensionVector,
      dimensions: dimensionDefinitions,
      questions,
    });
    const layer3Structures =
      window.HigherOrderStructure.aggregate(normalizedDimensions);
    const layer4Evidence = window.Layer4Evidence.fromLayer3(layer3Structures);
    const layer5Mechanisms = window.Layer5Mechanisms.calculate(layer4Evidence);
    const layer6Integration = window.Layer6Integration.calculate(layer5Mechanisms);
    /*
     * 这里是答题流程调用评分模块的唯一位置。
     * calculateResult 不读取 DOM，也不重新查询题库，只依赖明确传入的数据。
     */
    const outcome = window.QuizScoring.calculateResult({
      answers,
      dimensions: dimensionDefinitions,
      layer6Integration,
    });
    /*
     * result 是写入 sessionStorage 的结果信封：
     * answers 保留原始选择；各层算法数据和 outcome 分字段保存，便于追踪。
     */
    const result = {
      completed: true,
      questionCount: questions.length,
      questionIds: questions.map((question) => question.id),
      answers,
      dimensionVector: [...dimensionVector],
      normalizedDimensions,
      layer3Structures,
      layer4Evidence,
      layer5Mechanisms,
      layer6Integration,
      dimensions: dimensionDefinitions.map(({ key, code, label }) => ({ key, code, label })),
      outcome,
      completedAt: new Date().toISOString(),
    };

    useStorage("setItem", QUIZ_RESULT_KEY, JSON.stringify(result));
    useStorage("removeItem", QUIZ_STATE_KEY);
    window.location.href = resultPage;
  }

  async function selectOption(optionIndex) {
    if (isChangingQuestion || !questions[currentQuestionIndex]) return;

    const question = questions[currentQuestionIndex];
    const option = question.options[optionIndex];
    if (!option) return;

    isChangingQuestion = true;
    const selectedButton = optionButtons[optionIndex];
    const keyboardFocus = selectedButton.matches?.(":focus-visible");
    selectedButton.classList.add("is-selected");
    selectedButton.classList.remove("is-pressing");
    quizPanel.classList.add("is-answering");
    setControlsDisabled(true);
    selectedButton.setAttribute("aria-pressed", "true");
    selectedButton.setAttribute("aria-label", `${option.id}：${option.text}，已选择`);

    try {
      await motion.change(() => {
        const answer = {
          questionId: question.id,
          option: option.id,
          scores: { ...option.scores },
        };
        // 回看时替换该题答案，保留其他题；按完整答案重算，避免旧分数重复累计。
        const nextAnswers = [...answers];
        nextAnswers[currentQuestionIndex] = answer;
        const next = {
          answers: nextAnswers,
          dimensionVector: window.DimensionVector.fromAnswers(nextAnswers, dimensionDefinitions),
          currentQuestionIndex: currentQuestionIndex + 1,
        };
        saveState(next);
        answers = next.answers;
        dimensionVector = next.dimensionVector;
        currentQuestionIndex = next.currentQuestionIndex;
        if (currentQuestionIndex >= questions.length) {
          finishQuiz();
          return false;
        }
        renderQuestion();
      }, 1, { confirmation: true });
      if (currentQuestionIndex < questions.length) {
        isChangingQuestion = false;
        setControlsDisabled(false);
        if (keyboardFocus) selectedButton.focus?.({ preventScroll: true });
      }
    } catch (error) {
      showError(error, "answer");
    }
  }

  async function navigateToQuestion(index) {
    if (isChangingQuestion || index < 0 || index >= questions.length || index > answers.length
      || index === currentQuestionIndex) return;
    isChangingQuestion = true;
    const focused = document.activeElement;
    const keyboardFocus = focused?.matches?.(":focus-visible");
    setControlsDisabled(true);
    try {
      const direction = Math.sign(index - currentQuestionIndex);
      await motion.change(() => {
        const next = { currentQuestionIndex: index, answers, dimensionVector };
        saveState(next);
        currentQuestionIndex = index;
        renderQuestion();
      }, direction);
      isChangingQuestion = false;
      setControlsDisabled(false);
      if (keyboardFocus) {
        const target = !focused.disabled && !focused.hidden ? focused : optionButtons[0];
        target.focus?.({ preventScroll: true });
      }
    } catch (error) {
      showError(error, "navigation");
    }
  }

  // 悬停反馈交给 CSS；只有点击才移动游标，答案始终保留。
  previousButton.addEventListener("click", () => navigateToQuestion(currentQuestionIndex - 1));
  forwardButton.addEventListener("click", () => navigateToQuestion(answers.length));

  async function startQuiz() {
    const params = new URLSearchParams(window.location.search);
    setControlsDisabled(true);
    let phase = "load";
    try {
      const response = await fetch("/data/questions.json", { cache: "no-store" });
      if (!response.ok) throw new Error(`题库加载失败：HTTP ${response.status}`);
      const data = await response.json();
      phase = "data";
      window.QuestionSampler.assertQuestionBank(data);
      questionBank = data.questions;
      dimensionDefinitions = data.dimensions;
      bankRevision = data.bankRevision;
      let saved = null;
      if (params.get("restart") === "1") {
        useStorage("removeItem", QUIZ_STATE_KEY);
        useStorage("removeItem", QUIZ_RESULT_KEY);
        params.delete("restart");
        const search = params.toString();
        window.history.replaceState({}, "", `/quiz${search ? `?${search}` : ""}${window.location.hash || ""}`);
      } else {
        saved = readSavedState();
      }
      phase = "generate";
      restoreOrSampleQuestions(saved);
      dimensionVector = window.DimensionVector.fromAnswers(answers, dimensionDefinitions);
      saveState();
      quizPanel.dataset.loadState = "ready";
      if (currentQuestionIndex >= questions.length) finishQuiz();
      else renderQuestion();
    } catch (error) {
      showError(error, phase);
    }
  }

  optionButtons.forEach((button, optionIndex) => {
    button.addEventListener("pointerdown", (event) => {
      if (button.disabled || isChangingQuestion || !event.isPrimary || event.button !== 0) return;
      button.classList.add("is-pressing");
    });
    for (const type of ["pointerup", "pointercancel", "pointerleave", "lostpointercapture"]) {
      button.addEventListener(type, () => button.classList.remove("is-pressing"));
    }
    button.addEventListener("click", () => selectOption(optionIndex));
  });

  window.addEventListener("pageshow", event => {
    if (!event.persisted || quizPanel.dataset.loadState !== "ready" || currentQuestionIndex >= questions.length) return;
    // 从站外返回时，浏览器的页面快照可能仍包含已清除的进度。
    try {
      if (useStorage("getItem", QUIZ_STATE_KEY) === null) window.location.reload();
    } catch (error) {
      showError(error, "load");
    }
  });

  startQuiz();
})();
