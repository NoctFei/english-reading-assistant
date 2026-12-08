// popup.js - MV3 popup script using Translator and LanguageDetector APIs

const sourceSelect = document.getElementById("sourceLang");
const targetSelect = document.getElementById("targetLang");
const inputEl = document.getElementById("inputText");
const outputEl = document.getElementById("output");
const charCountEl = document.getElementById("charCount");

const statusEl = document.getElementById("status");
const translateBtn = document.getElementById("translateBtn");
const swapBtn = document.getElementById("swapBtn");
const copyBtn = document.getElementById("copyBtn");
const speakBtn = document.getElementById("speakBtn");
const speakInputBtn = document.getElementById("speakInputBtn");
const speakInputLabel = document.getElementById("speakInputLabel");
const speakOutputLabel = document.getElementById("speakOutputLabel");
const speechRateSelect = document.getElementById("speechRateSelect");
const speechLoopToggle = document.getElementById("speechLoopToggle");
const wordByWordToggle = document.getElementById("wordByWordToggle");
const readingAssessmentBtn = document.getElementById("readingAssessmentBtn");
const readingAssessmentBtnLabel = document.getElementById("readingAssessmentBtnLabel");
const readingAssessment = document.getElementById("readingAssessment");
const readingAssessmentStatus = document.getElementById("readingAssessmentStatus");
const readingAssessmentDetails = document.getElementById("readingAssessmentDetails");
const autoToggle = document.getElementById("autoToggle");
const selectionToggle = document.getElementById("selectionToggle");
const floatingToggle = document.getElementById("floatingToggle");
const passwordRevealToggle = document.getElementById("passwordRevealToggle");
const autoToggleStatus = document.getElementById("autoToggleStatus");
const selectionToggleStatus = document.getElementById("selectionToggleStatus");
const floatingToggleStatus = document.getElementById("floatingToggleStatus");
const passwordRevealToggleStatus = document.getElementById("passwordRevealToggleStatus");

const manualPageBtn = document.getElementById("manualPageBtn");
const restorePageBtn = document.getElementById("restorePageBtn");
const feedbackBtn = document.getElementById("feedbackBtn");
const emailFeedbackBtn = document.getElementById("emailFeedbackBtn");

// 白名单相关元素
const whitelistInput = document.getElementById("whitelistInput");
const addWhitelistBtn = document.getElementById("addWhitelistBtn");
const addCurrentPageBtn = document.getElementById("addCurrentPageBtn");
const whitelistContainer = document.getElementById("whitelistContainer");
const whitelistCount = document.getElementById("whitelistCount");
const emptyWhitelist = document.getElementById("emptyWhitelist");


const downloadSection = document.getElementById("downloadSection");
let speechSessionId = 0;
let activeSpeechControl = null;
let activeRecognition = null;

function updateCharCount() {
  if (!charCountEl) return;
  const len = inputEl.value.length;
  charCountEl.textContent = `字数：${len}`;
  setInputSpeakEnabled(len > 0);
  setReadingAssessmentEnabled(len > 0);

  // Update character count styling based on length
  charCountEl.className = 'char-count';
  if (len > 1000) {
    charCountEl.classList.add('danger');
  } else if (len > 500) {
    charCountEl.classList.add('warning');
  }
}

inputEl.addEventListener("input", updateCharCount);
updateCharCount();

const downloadProgress = document.getElementById("downloadProgress");
const downloadPct = document.getElementById("downloadPct");
function setSpeakEnabled(enabled) {
  if (speakBtn) speakBtn.disabled = !enabled;
}
setSpeakEnabled(false);

/**
 * 控制输入文本朗读按钮，避免在没有可朗读内容时触发空语音。
 */
function setInputSpeakEnabled(enabled) {
  if (speakInputBtn) speakInputBtn.disabled = !enabled;
}
setInputSpeakEnabled(false);

/**
 * 控制跟读评分按钮，避免在没有参考文本时错误启动语音识别。
 */
function setReadingAssessmentEnabled(enabled) {
  if (readingAssessmentBtn && !activeRecognition) {
    readingAssessmentBtn.disabled = !enabled;
  }
}
setReadingAssessmentEnabled(false);

/**
 * 将扩展的语言代码转换为语音合成可识别的语言代码；自动检测时按文本特征选择常用语言。
 */
function getSpeechLanguage(languageCode, text) {
  if (languageCode && languageCode !== "auto") {
    const speechLanguageMap = {
      en: "en-US",
      "zh-Hans": "zh-CN",
      "zh-Hant": "zh-TW",
    };
    return speechLanguageMap[languageCode] || languageCode;
  }

  if (/^[a-z\s'’-]+$/i.test(text.trim())) return "en-US";
  if (/[\u4e00-\u9fff]/.test(text)) return "zh-CN";
  return navigator.language || "zh-CN";
}

/**
 * 读取当前的朗读速度；非法值时回退为正常速度。
 *
 * @returns {number} 供 SpeechSynthesisUtterance 使用的朗读速度。
 */
function getSpeechRate() {
  const rate = Number(speechRateSelect?.value);
  return [0.5, 0.75, 1, 1.25].includes(rate) ? rate : 1;
}

/**
 * 按“英文逐词”开关拆分朗读单元；非英文文本保持整句朗读，避免破坏中文语义。
 *
 * @param {string} text 待朗读文本。
 * @returns {string[]} 按顺序播放的朗读单元。
 */
function getSpeechUnits(text) {
  const normalizedText = String(text || "").trim();
  const canReadWordByWord = wordByWordToggle?.checked && /^[a-z\s'’-]+$/i.test(normalizedText);
  if (!canReadWordByWord) return normalizedText ? [normalizedText] : [];
  return normalizedText.match(/[a-z]+(?:['’-][a-z]+)*/gi) || [normalizedText];
}

/**
 * 更新朗读按钮的播放状态，使用户可通过再次点击当前按钮停止播放。
 *
 * @param {HTMLButtonElement|null} button 朗读按钮。
 * @param {HTMLElement|null} label 按钮文字元素。
 * @param {boolean} isPlaying 是否正在播放。
 */
function setSpeechButtonState(button, label, isPlaying) {
  if (!button || !label) return;
  button.dataset.speechPlaying = isPlaying ? "true" : "false";
  button.title = isPlaying ? "停止朗读" : "朗读";
  button.setAttribute("aria-label", isPlaying ? "停止朗读" : "朗读");
  label.textContent = isPlaying ? "停止" : "朗读";
}

/**
 * 停止当前朗读会话，并恢复正在使用的按钮状态。
 */
function stopSpeaking() {
  speechSessionId += 1;
  window.speechSynthesis?.cancel?.();
  if (activeSpeechControl) {
    setSpeechButtonState(activeSpeechControl.button, activeSpeechControl.label, false);
  }
  activeSpeechControl = null;
}

/**
 * 结束指定朗读会话；过期会话不会影响后来启动的新朗读。
 *
 * @param {number} sessionId 朗读会话编号。
 */
function finishSpeechSession(sessionId) {
  if (sessionId !== speechSessionId) return;
  if (activeSpeechControl) {
    setSpeechButtonState(activeSpeechControl.button, activeSpeechControl.label, false);
  }
  activeSpeechControl = null;
}

/**
 * 使用浏览器语音合成朗读文本，支持速度、循环和英文逐词播放，并可再次点击同一按钮停止。
 *
 * @param {string} text 待朗读文本。
 * @param {string} languageCode 来源或目标语言代码。
 * @param {HTMLButtonElement|null} button 发起朗读的按钮。
 * @param {HTMLElement|null} label 按钮文字元素。
 */
function speakText(text, languageCode, button = null, label = null) {
  const units = getSpeechUnits(text);
  if (units.length === 0) return;

  if (activeSpeechControl?.button === button && button?.dataset.speechPlaying === "true") {
    stopSpeaking();
    setStatus("已停止朗读。", "");
    return;
  }

  try {
    stopSpeaking();
    const sessionId = ++speechSessionId;
    activeSpeechControl = button ? { button, label } : null;
    setSpeechButtonState(button, label, true);
    const speechLanguage = getSpeechLanguage(languageCode, text);
    const speechRate = getSpeechRate();

    const playRound = () => {
      let unitIndex = 0;

      const playNextUnit = () => {
        if (sessionId !== speechSessionId) return;
        if (unitIndex >= units.length) {
          if (speechLoopToggle?.checked) {
            playRound();
          } else {
            finishSpeechSession(sessionId);
          }
          return;
        }

        const utterance = new SpeechSynthesisUtterance(units[unitIndex]);
        unitIndex += 1;
        utterance.lang = speechLanguage;
        utterance.rate = speechRate;
        utterance.pitch = 1.0;
        utterance.onend = playNextUnit;
        utterance.onerror = (event) => {
          if (sessionId !== speechSessionId || event.error === "canceled") return;
          // 浏览器可能因语音引擎切换或用户取消而结束朗读；界面会提示，无需记录为扩展错误。
          console.info("[英语阅读助手] 朗读未完成", { error: event.error || "unknown" });
          finishSpeechSession(sessionId);
          setStatus("朗读失败，请检查系统语音设置。", "warn");
        };
        window.speechSynthesis.speak(utterance);
      };

      playNextUnit();
    };

    playRound();
  } catch (e) {
    // 语音合成能力不可用时保留诊断信息，但不把可恢复问题显示为扩展错误。
    console.info("[英语阅读助手] 朗读未启动", { message: String(e?.message || e || "") });
    stopSpeaking();
    setStatus("朗读失败，可能浏览器不支持语音合成。", "warn");
  }
}

/**
 * 朗读输入框中的原文，优先使用用户选定的来源语言。
 */
function speakInput() {
  const text = inputEl.value.trim();
  if (!text) return;
  speakText(text, sourceSelect.value, speakInputBtn, speakInputLabel);
}

/**
 * 朗读翻译结果，使用目标语言帮助获得更合适的语音。
 */
function speakOutput() {
  const text = (outputEl.textContent || "").trim();
  if (!text) return;
  speakText(text, targetSelect.value || "zh-Hans", speakBtn, speakOutputLabel);
}

/**
 * 规范化参考文本和识别文本，用于本地计算跟读的文本匹配度。
 *
 * @param {string} text 原始文本。
 * @returns {string} 适合比较的无标点、无空白文本。
 */
function normalizeReadingText(text) {
  return String(text || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

/**
 * 计算两个字符序列的编辑距离，作为跟读文本相似度的基础。
 *
 * @param {string} source 参考文本。
 * @param {string} target 识别文本。
 * @returns {number} 最少编辑次数。
 */
function calculateLevenshteinDistance(source, target) {
  const sourceUnits = Array.from(source);
  const targetUnits = Array.from(target);
  let previousRow = Array.from({ length: targetUnits.length + 1 }, (_, index) => index);

  for (let sourceIndex = 0; sourceIndex < sourceUnits.length; sourceIndex += 1) {
    const currentRow = [sourceIndex + 1];
    for (let targetIndex = 0; targetIndex < targetUnits.length; targetIndex += 1) {
      const replacementCost = sourceUnits[sourceIndex] === targetUnits[targetIndex] ? 0 : 1;
      currentRow[targetIndex + 1] = Math.min(
        currentRow[targetIndex] + 1,
        previousRow[targetIndex + 1] + 1,
        previousRow[targetIndex] + replacementCost,
      );
    }
    previousRow = currentRow;
  }

  return previousRow[targetUnits.length];
}

/**
 * 根据浏览器识别结果计算 0 到 100 的文本匹配度；该分数不代表音素级发音评分。
 *
 * @param {string} expectedText 用户需要跟读的参考文本。
 * @param {string} recognizedText 浏览器语音识别出的文本。
 * @returns {number} 四舍五入后的匹配度。
 */
function calculateReadingMatchScore(expectedText, recognizedText) {
  const expected = normalizeReadingText(expectedText);
  const recognized = normalizeReadingText(recognizedText);
  const maxLength = Math.max(Array.from(expected).length, Array.from(recognized).length);
  if (maxLength === 0) return 0;
  const distance = calculateLevenshteinDistance(expected, recognized);
  return Math.max(0, Math.round((1 - distance / maxLength) * 100));
}

/**
 * 根据识别匹配度生成简洁、可操作的练习建议。
 *
 * @param {number} score 识别匹配度。
 * @returns {string} 给用户展示的练习建议。
 */
function getReadingAssessmentFeedback(score) {
  if (score >= 90) return "很棒，识别结果与参考文本高度一致。";
  if (score >= 70) return "不错，再放慢速度并注意每个词的结尾。";
  return "建议先点击朗读听一遍，再放慢速度分段跟读。";
}

/**
 * 在弹窗中展示跟读状态或结果；文本统一使用 textContent，避免把识别结果当作 HTML 执行。
 *
 * @param {string} status 主要状态文本。
 * @param {string} details 补充说明或识别结果。
 * @param {""|"listening"|"success"|"warn"} variant 展示颜色状态。
 */
function showReadingAssessment(status, details = "", variant = "") {
  if (!readingAssessment || !readingAssessmentStatus || !readingAssessmentDetails) return;
  readingAssessment.classList.remove("hidden", "listening", "success", "warn");
  if (variant) readingAssessment.classList.add(variant);
  readingAssessmentStatus.textContent = status;
  readingAssessmentDetails.textContent = details;
}

/**
 * 更新跟读评分按钮，保证录音期间有清晰的停止入口。
 *
 * @param {boolean} isListening 是否正在进行语音识别。
 */
function setReadingAssessmentButtonState(isListening) {
  if (!readingAssessmentBtn || !readingAssessmentBtnLabel) return;
  readingAssessmentBtn.disabled = false;
  readingAssessmentBtn.dataset.listening = isListening ? "true" : "false";
  readingAssessmentBtnLabel.textContent = isListening ? "停止评分" : "跟读评分";
  readingAssessmentBtn.title = isListening ? "停止本次跟读评分" : "朗读输入文本后获得识别匹配度";
}

/**
 * 将浏览器的语音识别错误转换为用户可理解的提示，且不记录语音或识别全文。
 *
 * @param {string} errorCode 浏览器返回的错误代码。
 * @returns {string} 面向用户的错误说明。
 */
function getRecognitionErrorMessage(errorCode) {
  const errorMessages = {
    "not-allowed": "麦克风权限未授予，请在浏览器中允许本扩展使用麦克风。",
    "service-not-allowed": "浏览器的语音识别服务不可用。",
    "audio-capture": "未检测到可用麦克风，请检查设备连接。",
    "no-speech": "没有听到有效语音，请靠近麦克风后重试。",
    network: "语音识别需要的浏览器服务暂不可用，请检查网络后重试。",
    "language-not-supported": "当前语言暂不支持跟读评分，请切换为英语或中文重试。",
  };
  return errorMessages[errorCode] || "跟读评分未完成，请稍后重试。";
}

/**
 * 开始一次跟读评分：由浏览器申请麦克风权限，识别完成后仅在本地比较文本相似度。
 */
function startReadingAssessment() {
  const referenceText = inputEl.value.trim();
  if (!referenceText) {
    setStatus("请先输入需要跟读的单词或短句。", "warn");
    return;
  }

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    showReadingAssessment("当前 Chrome 不支持跟读评分。", "你仍可使用朗读功能练习发音。", "warn");
    return;
  }

  try {
    const recognition = new SpeechRecognition();
    let receivedResult = false;
    let receivedError = false;
    activeRecognition = recognition;
    recognition.lang = getSpeechLanguage(sourceSelect.value, referenceText);
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onstart = () => {
      setReadingAssessmentButtonState(true);
      showReadingAssessment("正在聆听你的跟读…", "请清晰朗读输入框中的文本；再次点击“停止评分”可取消。", "listening");
      console.info("[英语阅读助手] 已开始跟读评分", { language: recognition.lang, referenceLength: referenceText.length });
    };
    recognition.onresult = (event) => {
      receivedResult = true;
      const recognizedText = Array.from(event.results)
        .map((result) => result[0]?.transcript || "")
        .join(" ")
        .trim();
      const score = calculateReadingMatchScore(referenceText, recognizedText);
      const variant = score >= 70 ? "success" : "warn";
      showReadingAssessment(`识别匹配度：${score}%`, `识别到：“${recognizedText || "未识别到内容"}”。${getReadingAssessmentFeedback(score)}`, variant);
      console.info("[英语阅读助手] 跟读评分完成", { score, recognizedLength: recognizedText.length });
    };
    recognition.onerror = (event) => {
      receivedError = true;
      if (event.error === "aborted") return;
      const message = getRecognitionErrorMessage(event.error);
      showReadingAssessment("跟读评分未完成", message, "warn");
      // 未授权、未检测到语音等属于预期的浏览器识别结果，已通过界面说明原因。
      console.info("[英语阅读助手] 跟读评分未完成", { error: event.error || "unknown" });
    };
    recognition.onend = () => {
      if (activeRecognition !== recognition) return;
      activeRecognition = null;
      setReadingAssessmentButtonState(false);
      setReadingAssessmentEnabled(inputEl.value.trim().length > 0);
      if (!receivedResult && !receivedError) {
        showReadingAssessment("本次跟读已结束", "没有收到识别结果，请重试并保持网络和麦克风可用。", "warn");
      }
    };

    recognition.start();
  } catch (error) {
    activeRecognition = null;
    setReadingAssessmentButtonState(false);
    showReadingAssessment("跟读评分未启动", "浏览器无法启动语音识别，请稍后重试。", "warn");
    // 启动识别失败通常可由用户重试或调整浏览器权限解决，不应计入扩展错误页。
    console.info("[英语阅读助手] 跟读评分未启动", { message: String(error?.message || error || "") });
  }
}


function setCopyEnabled(enabled) {
  if (copyBtn) copyBtn.disabled = !enabled;
}
setCopyEnabled(false);

async function copyOutput() {
  const text = (outputEl.textContent || "").trim();
  if (!text) return;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      // Fallback
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setStatus("已复制到剪贴板。", "ok");
    if (copyBtn) {
      const prev = copyBtn.textContent;
      copyBtn.textContent = "已复制";
      setTimeout(() => { if (copyBtn) copyBtn.textContent = prev || "复制"; }, 1000);
    }
  } catch (e) {
    console.warn("复制失败", e);
    setStatus("复制失败，请手动复制。", "warn");
  }
}


// A simple list of BCP-47 codes for demo purposes. Browsers may support a subset.
const LANGS = [
  ["auto", "自动检测"],

  ["en", "英语"],
  ["zh-Hans", "中文（简体 zh-Hans）"],
  ["zh-Hant", "中文（繁体 zh-Hant）"],
  ["ja", "日语"],
  ["ko", "韩语"],
  ["fr", "法语"],
  ["de", "德语"],
  ["es", "西班牙语"],
  ["ru", "俄语"],
  ["it", "意大利语"],
  ["pt", "葡萄牙语"],
];

function populateLangSelects() {
  sourceSelect.innerHTML = "";
  targetSelect.innerHTML = "";

  for (const [code, label] of LANGS) {
    const opt = document.createElement("option");
    opt.value = code;
    opt.textContent = label;
    if (code === "auto") sourceSelect.appendChild(opt);
    else sourceSelect.appendChild(opt.cloneNode(true));
  }

  for (const [code, label] of LANGS) {
    if (code === "auto") continue; // target can't be auto
    const opt = document.createElement("option");
    opt.value = code;
    opt.textContent = label;
    targetSelect.appendChild(opt);
  }

  // Defaults
  sourceSelect.value = "auto";
  targetSelect.value = "zh-Hans";
}

/**
 * 判断中文来源与中文目标的组合是否应默认转换为英语目标，避免出现中文翻译成中文。
 *
 * @param {string} sourceLanguage 来源语言代码。
 * @param {string} targetLanguage 当前目标语言代码。
 * @returns {boolean} 是否应将目标语言默认改为英语。
 */
function shouldPreferEnglishTargetForChineseSource(sourceLanguage, targetLanguage) {
  const chineseLanguageCodes = ["zh-Hans", "zh-Hant"];
  return chineseLanguageCodes.includes(sourceLanguage) && chineseLanguageCodes.includes(targetLanguage);
}

/**
 * 当用户手动将来源语言设为中文且目标仍为中文时，将目标语言默认切换为英语。
 * 用户仍可在自动切换后自行选择其他目标语言。
 *
 * @returns {boolean} 是否已自动切换目标语言。
 */
function applyPreferredTargetForChineseSource() {
  if (!shouldPreferEnglishTargetForChineseSource(sourceSelect.value, targetSelect.value)) {
    return false;
  }

  targetSelect.value = "en";
  setStatus("已检测到中文来源，目标语言已默认切换为英语。", "ok");
  return true;
}

function setStatus(msg, cls = "") {
  statusEl.textContent = msg;
  statusEl.className = `hint small ${cls}`.trim();
}

// 白名单管理函数
let whitelistPatterns = [];

// 加载白名单
async function loadWhitelist() {
  try {
    const result = await chrome.storage.sync.get(['whitelistPatterns']);
    whitelistPatterns = result.whitelistPatterns || [];
    updateWhitelistDisplay();
  } catch (e) {
    console.warn('加载白名单失败:', e);
    whitelistPatterns = [];
  }
}

// 保存白名单
async function saveWhitelist() {
  try {
    await chrome.storage.sync.set({ whitelistPatterns });
  } catch (e) {
    console.warn('保存白名单失败:', e);
    setStatus('保存白名单失败', 'err');
  }
}

// 验证输入的网址或路径
function validateInput(input) {
  // 基本的输入验证，确保不是空字符串且不包含危险字符
  if (!input || input.trim().length === 0) return false;
  
  const trimmed = input.trim();
  // 禁止一些危险字符，但允许通配符 *
  const dangerousChars = ['<', '>', '"', "'", '&'];
  if (dangerousChars.some(char => trimmed.includes(char))) {
    return false;
  }
  
  // 验证通配符语法
  if (trimmed.includes('*')) {
    // 检查通配符是否合法
    try {
      const regexPattern = trimmed
        .replace(/\./g, '\\.')
        .replace(/\*/g, '.*');
      new RegExp('^' + regexPattern + '$');
      return true;
    } catch (e) {
      return false;
    }
  }
  
  return true;
}

// 添加白名单项
async function addWhitelistItem(pattern) {
  if (!pattern || !pattern.trim()) {
    setStatus('请输入有效的网址或路径', 'warn');
    return;
  }
  
  const trimmedPattern = pattern.trim();
  
  // 检查是否已存在
  if (whitelistPatterns.includes(trimmedPattern)) {
    setStatus('该网址已存在于白名单中', 'warn');
    return;
  }
  
  // 验证输入
  if (!validateInput(trimmedPattern)) {
    setStatus('输入包含无效字符', 'err');
    return;
  }
  
  whitelistPatterns.push(trimmedPattern);
  await saveWhitelist();
  updateWhitelistDisplay();
  whitelistInput.value = '';
  setStatus('已添加到白名单', 'ok');
}

// 删除白名单项
async function removeWhitelistItem(pattern) {
  const index = whitelistPatterns.indexOf(pattern);
  if (index > -1) {
    whitelistPatterns.splice(index, 1);
    await saveWhitelist();
    updateWhitelistDisplay();
    setStatus('已从白名单中删除', 'ok');
  }
}

/**
 * 根据内存中的白名单渲染列表，并为动态生成的删除按钮绑定事件。
 */
function updateWhitelistDisplay() {
  whitelistCount.textContent = whitelistPatterns.length;
  
  if (whitelistPatterns.length === 0) {
    whitelistContainer.innerHTML = '<div id="emptyWhitelist" class="small" style="padding:16px;text-align:center;color:var(--muted);font-style:italic;">暂无白名单网址</div>';
    return;
  }
  
  const listHtml = whitelistPatterns.map((pattern, index) => `
    <div class="whitelist-item" style="display:flex;align-items:center;justify-content:space-between;padding:10px 12px;${index < whitelistPatterns.length - 1 ? 'border-bottom:1px solid #f0f0f0;' : ''}background:#ffffff;transition:background 0.2s ease;">
      <div style="flex:1;min-width:0;margin-right:8px;">
        <div class="small" style="color:#1d1d1f;font-family:SF Mono,-apple-system-monospace,Monaco,monospace;font-size:11px;line-height:1.4;word-break:break-all;">${escapeHtml(pattern)}</div>
      </div>
      <button class="remove-whitelist-btn" data-pattern="${escapeHtml(pattern)}" style="width:20px;height:20px;padding:0;background:#ff3b30;border:none;border-radius:10px;cursor:pointer;transition:all 0.2s ease;display:flex;align-items:center;justify-content:center;flex-shrink:0;" title="删除">
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      </button>
    </div>
  `).join('');
  
  whitelistContainer.innerHTML = listHtml;
  
  // 绑定删除按钮事件
  whitelistContainer.querySelectorAll('.remove-whitelist-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const pattern = btn.getAttribute('data-pattern');
      removeWhitelistItem(pattern);
    });
  });
}

// 添加当前网页到白名单
async function addCurrentPageToWhitelist() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.url) {
      setStatus('无法获取当前网页信息', 'err');
      return;
    }
    
    const url = tab.url;
    
    // 检查是否为支持的协议
    if (!/^https?:/.test(url)) {
      setStatus('仅支持 HTTP/HTTPS 网页', 'warn');
      return;
    }
    
    // 提取域名和路径
    const urlObj = new URL(url);
    const hostname = urlObj.hostname;
    const pathname = urlObj.pathname;
    
    // 生成匹配模式
    let suggestionPattern;
    if (pathname === '/' || pathname === '') {
      // 如果是首页，使用精确域名匹配
      suggestionPattern = hostname;
    } else {
      // 如果有路径，使用域名+路径匹配
      suggestionPattern = hostname + pathname;
    }
    
    // 检查是否已存在
    if (whitelistPatterns.includes(suggestionPattern)) {
      setStatus(`该模式已在白名单中：${suggestionPattern}`, 'warn');
      return;
    }
    
    // 添加到白名单
    whitelistPatterns.push(suggestionPattern);
    await saveWhitelist();
    updateWhitelistDisplay();
    
    setStatus(`已添加到白名单：${suggestionPattern}`, 'ok');
    
  } catch (e) {
    console.error('添加当前网页到白名单失败:', e);
    setStatus('添加失败：' + String(e?.message || e || ''), 'err');
  }
}

// HTML转义函数
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// 更新开关状态文本
function updateToggleStatus(toggleElement, statusElement, enabled) {
  if (statusElement) {
    statusElement.textContent = enabled ? '已开启' : '已关闭';
    statusElement.style.color = enabled ? '#10b981' : '#6b7280';
  }
}

// Unified check for unsupported/invalid language pair errors across Chrome versions
function isPairUnsupported(msg) {
  const s = String(msg || "");
  return /Unable to create translator|requested language options are not supported|source and target language|language conflict/i.test(s);
}


// Normalize language code for Translator API (e.g., map 'zh' -> 'zh-Hans')
function normalizeLang(code) {
  if (!code) return code;
  if (code === "zh") return "zh-Hans";
  return code;
}



function featureDetect() {
  const hasTranslator = typeof window.Translator !== "undefined";
  const hasDetector = typeof window.LanguageDetector !== "undefined";
  return { hasTranslator, hasDetector };
}

async function checkAvailability(sourceLanguage, targetLanguage) {
  if (!window.Translator || !Translator.availability) return null;
  try {
    return await Translator.availability({
      sourceLanguage: normalizeLang(sourceLanguage),
      targetLanguage: normalizeLang(targetLanguage),
    });
  } catch (e) {
    return null;
  }
}

async function detectLanguageIfNeeded(text, hasDetector) {
  if (!text || !hasDetector) return null;
  try {
    const detector = await LanguageDetector.create({ expectedInputLanguages: LANGS.filter(l => l[0] !== "auto").map(l => l[0]) });
    const results = await detector.detect(text);
    detector.destroy?.();
    if (Array.isArray(results) && results.length > 0) {
      // results are likely sorted by confidence
      return results[0].detectedLanguage || null;
    }
  } catch (e) {
    console.warn("Language detection failed", e);
  }
  return null;
}
function getNextTargetLang(current) {
async function translateWithAutoFallback(sourceLanguage, initialTarget, text) {
  const codes = LANGS.map(l => l[0]).filter(c => c !== "auto");
  let usedTarget = initialTarget;
  const startIdx = Math.max(0, codes.indexOf(initialTarget));
  let translator = null;

  for (let step = 0; step < codes.length; step++) {
    if (step > 0) {
      usedTarget = codes[(startIdx + step) % codes.length];
      // 避免与来源语言完全一致的目标语言
      if (usedTarget === sourceLanguage) {
        continue;
      }
      targetSelect.value = usedTarget;
      setStatus("目标语言与来源语言冲突，已自动顺延为：" + usedTarget + "，正在重试...", "warn");
    }

    // 每次尝试前销毁上一实例
    translator?.destroy?.();


	    // 保护：即使是第一次循环也避免与来源语言相同
	    if (usedTarget === sourceLanguage) {
	      continue;
	    }

    const avail = await checkAvailability(sourceLanguage, usedTarget);
    const needMonitor = avail === "downloadable" || avail === "downloading";

    let progressShown = false;
    let showTimer = null;
    try {
      if (needMonitor) {
        translator = await Translator.create({
          sourceLanguage: normalizeLang(sourceLanguage),
          targetLanguage: normalizeLang(usedTarget),
          monitor(monitor) {
            monitor.addEventListener("downloadprogress", (e) => {
              const pct = Math.floor((e.loaded || 0) * 100);
              if (!progressShown) {
                if (pct >= 100) return;
                showTimer = setTimeout(() => {
                  downloadSection.classList.remove("hidden");
                  progressShown = true;
                  downloadProgress.value = pct;
                  downloadPct.textContent = `${pct}%`;
                }, 150);
              } else {
                downloadProgress.value = pct;
                downloadPct.textContent = `${pct}%`;
              }
            });
          },
        });
      } else {
        translator = await Translator.create({ sourceLanguage: normalizeLang(sourceLanguage), targetLanguage: normalizeLang(usedTarget) });
      }

      const translation = await translator.translate(text);
      return { translation, translator, usedTarget };
    } catch (e) {
      const msg = String(e?.message || e || "");
      // 仅在语言冲突时报错时继续顺延
      if (isPairUnsupported(msg)) {
        // 顺延到下一轮尝试
        continue;
      }
      // 非语言冲突错误，直接抛出
      throw e;
    } finally {
      if (typeof showTimer !== "undefined" && showTimer) clearTimeout(showTimer);
    }
  }

  // 全部尝试失败
  throw new Error("Unable to create translator for the given source and target language (after trying alternatives)");
}

  const codes = LANGS.map(l => l[0]).filter(c => c !== "auto");
  const idx = codes.indexOf(current);
  if (idx < 0) return codes[0] || null;
  return codes[(idx + 1) % codes.length] || null;
}


async function doTranslate() {
  outputEl.textContent = "";
  const text = inputEl.value.trim();
  if (!text) {
    setStatus("请输入要翻译的文本。", "warn");
    return;
  }

  const { hasTranslator, hasDetector } = featureDetect();
  if (!hasTranslator) {
    setStatus("当前浏览器不支持 Translator API（需要 Chrome 138+ 且安全上下文）。", "err");
    return;
  }

  translateBtn.disabled = true;
  translateBtn.classList.add('loading');
  setCopyEnabled(false);
  setStatus("正在准备翻译...", "");

  let sourceLanguage = sourceSelect.value;
  let targetLanguage = targetSelect.value;

  try {
    if (sourceLanguage === "auto") {
      const detected = await detectLanguageIfNeeded(text, hasDetector);
      if (detected) {
        sourceLanguage = detected;
        setStatus(`检测到来源语言：${detected}`, "ok");
      } else {
        setStatus("自动检测不可用；将回退为英文作为来源。", "warn");
        sourceLanguage = "en";
      }
    }

    // 自动检测到中文且目标仍为默认中文时，自动改为英语，避免语言冲突或无意义翻译。
    if (shouldPreferEnglishTargetForChineseSource(sourceLanguage, targetLanguage)) {
      targetLanguage = "en";
      targetSelect.value = targetLanguage;
      setStatus("已检测到中文来源，目标语言已默认切换为英语。", "ok");
    }

    const availability = await checkAvailability(sourceLanguage, targetLanguage);
    if (availability && availability !== "available") {
      setStatus(`模型可用性：${availability}。`, "warn");
    }

    // 如需下载模型时才显示进度条（避免已缓存时闪现100%）
    let translator;
    const needMonitor = availability === "downloadable" || availability === "downloading";
    let progressShown = false;

    let showTimer = null;
    let usedTarget = targetLanguage;

	    // 避免来源语言与目标语言相同导致不支持的语言对
	    if (sourceLanguage === usedTarget) {
	      const next = getNextTargetLang(usedTarget);
	      if (next && next !== usedTarget) {
	        usedTarget = next;
	        targetSelect.value = next;
	        setStatus("目标语言与来源语言相同，已自动顺延为：" + next + "，正在重试...", "warn");
	      } else {
	        throw new Error("The requested language options are not supported.");
	      }
	    }

    try {
      if (needMonitor) {
        translator = await Translator.create({
          sourceLanguage: normalizeLang(sourceLanguage),
          targetLanguage: normalizeLang(usedTarget),
          monitor(monitor) {
            monitor.addEventListener("downloadprogress", (e) => {
              const pct = Math.floor((e.loaded || 0) * 100);
              if (!progressShown) {
                if (pct >= 100) {
                  // 已经在本地或瞬时完成，不显示进度UI
                  return;
                }
                // 防止过快闪烁，延迟显示
                showTimer = setTimeout(() => {
                  downloadSection.classList.remove("hidden");
                  progressShown = true;
                  downloadProgress.value = pct;
                  downloadPct.textContent = `${pct}%`;
                }, 150);
              } else {
                downloadProgress.value = pct;
                downloadPct.textContent = `${pct}%`;
              }
            });
          },
        });
      } else {
        translator = await Translator.create({ sourceLanguage: normalizeLang(sourceLanguage), targetLanguage: normalizeLang(usedTarget) });
      }
    } catch (e) {
      const msg = String(e?.message || e || "");
      if (isPairUnsupported(msg)) {
        const next = getNextTargetLang(usedTarget);
        if (next && next !== usedTarget) {
          usedTarget = next;
          targetSelect.value = next;
          setStatus("目标语言与来源语言冲突，已自动顺延为：" + next + "，正在重试...", "warn");
          // 为简化，顺延重试不启用进度监控
          translator = await Translator.create({ sourceLanguage, targetLanguage: usedTarget });
        } else {
          throw e;
        }
      } else {
        throw e;
      }
    }

    // 简单模式：翻译完成后隐藏进度

    let translation;
    try {
      translation = await translator.translate(text);
    } catch (e) {
      const msg = String(e?.message || e || "");
      if (isPairUnsupported(msg)) {
        // 顺延目标语言并重试一次
        const next = getNextTargetLang(targetLanguage);
        if (next && next !== targetLanguage) {
          targetSelect.value = next;
          setStatus("目标语言与来源语言冲突，已自动顺延为：" + next + "，正在重试...", "warn");
          // 重建 translator 并重试
          const avail2 = await checkAvailability(sourceLanguage, next);
          if (avail2 === "downloadable" || avail2 === "downloading") {
            translator = await Translator.create({ sourceLanguage: normalizeLang(sourceLanguage), targetLanguage: normalizeLang(next) });
          } else {
            translator = await Translator.create({ sourceLanguage: normalizeLang(sourceLanguage), targetLanguage: normalizeLang(next) });
          }
          translation = await translator.translate(text);
        } else {
          throw e;
        }

      // 绑定复制按钮（若存在）
      // avoid duplicate listener on retry
      copyBtn?.removeEventListener("click", copyOutput);
      copyBtn?.addEventListener("click", copyOutput);

      } else {
        throw e;
      }
    }

    outputEl.textContent = translation;
    const hasText = !!(translation && translation.trim());
    setCopyEnabled(hasText);

    // 绑定朗读与复制按钮（若存在）
    // avoid duplicate listeners
    speakBtn?.removeEventListener("click", speakOutput);
    speakBtn?.addEventListener("click", speakOutput);
    copyBtn?.removeEventListener("click", copyOutput);
    copyBtn?.addEventListener("click", copyOutput);

    setSpeakEnabled(hasText);

    const quota = translator.inputQuota;
    if (quota) {
      setStatus(`完成。剩余输入配额：${quota.remaining ?? "?"}/${quota.limit ?? "?"}`, "ok");
    } else {
      setStatus("完成。", "ok");
    }

    translator.destroy?.();

  } catch (err) {
    const msg = String(err?.message || err || "");
    if (isPairUnsupported(msg)) {
      setStatus("语言冲突，请更改为其他目标语言", "err");
    } else {
      setStatus(`错误：${msg}`, "err");
    }
  } finally {
    // 清理延迟显示定时器，隐藏/复位进度条
    if (typeof showTimer !== "undefined" && showTimer) clearTimeout(showTimer);
    downloadSection.classList.add("hidden");
    downloadProgress.value = 0;
    downloadPct.textContent = "0%";

    translateBtn.disabled = false;
    translateBtn.classList.remove('loading');
  }
}

populateLangSelects();
translateBtn.addEventListener("click", doTranslate);
speakInputBtn?.addEventListener("click", speakInput);
readingAssessmentBtn?.addEventListener("click", () => {
  if (activeRecognition) {
    activeRecognition.stop();
    return;
  }
  startReadingAssessment();
});
// 交换来源与目标语言（若来源为自动检测，则目标在中英间切换，来源保持自动）
swapBtn?.addEventListener("click", () => {
  const prevSource = sourceSelect.value;
  const prevTarget = targetSelect.value;
  if (prevSource === "auto") {
    targetSelect.value = prevTarget === "zh-Hans" ? "en" : "zh-Hans";
  } else {
    sourceSelect.value = prevTarget;
    targetSelect.value = prevSource;
  }
  applyPreferredTargetForChineseSource();
  updateHints();
});

// 初始化：加载设置并同步 UI
(async () => {
  try {
    const s = await chrome.storage.sync.get(['autoTranslateEnabled', 'selectionTranslateEnabled', 'floatingButtonEnabled', 'passwordRevealEnabled', 'autoTranslateTargetLang']);
    const autoEnabled = !!s.autoTranslateEnabled;
    const selectionEnabled = !!s.selectionTranslateEnabled;
    const floatingEnabled = !!s.floatingButtonEnabled;
    const passwordRevealEnabled = !!s.passwordRevealEnabled;

    if (autoToggle) {
      autoToggle.checked = autoEnabled;
      updateToggleStatus(autoToggle, autoToggleStatus, autoEnabled);
    }
    if (selectionToggle) {
      selectionToggle.checked = selectionEnabled;
      updateToggleStatus(selectionToggle, selectionToggleStatus, selectionEnabled);
    }
    if (floatingToggle) {
      floatingToggle.checked = floatingEnabled;
      updateToggleStatus(floatingToggle, floatingToggleStatus, floatingEnabled);
    }
    if (passwordRevealToggle) {
      passwordRevealToggle.checked = passwordRevealEnabled;
      updateToggleStatus(passwordRevealToggle, passwordRevealToggleStatus, passwordRevealEnabled);
    }
    if (s.autoTranslateTargetLang) targetSelect.value = s.autoTranslateTargetLang;
    
    // 加载白名单
    await loadWhitelist();
  } catch {}

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id) {
      try {
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["contentScript.js"] });
      } catch {}
    }
  } catch {}
})();

// 白名单交互事件
addWhitelistBtn?.addEventListener('click', () => {
  const pattern = whitelistInput.value.trim();
  addWhitelistItem(pattern);
});

// 添加当前网页按钮事件
addCurrentPageBtn?.addEventListener('click', addCurrentPageToWhitelist);

// 白名单输入框回车键事件
whitelistInput?.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    const pattern = whitelistInput.value.trim();
    addWhitelistItem(pattern);
  }
});

// 白名单输入框实时验证
whitelistInput?.addEventListener('input', () => {
  const pattern = whitelistInput.value.trim();
  if (pattern && !validateInput(pattern)) {
    whitelistInput.style.borderColor = '#ff3b30';
    whitelistInput.title = '输入包含无效字符';
  } else {
    whitelistInput.style.borderColor = '#d1d1d6';
    whitelistInput.title = '';
  }
});

// 自动翻译开关：持久化并提示
autoToggle?.addEventListener('change', async (e) => {
  const enabled = !!e.target.checked;
  await chrome.storage.sync.set({ autoTranslateEnabled: enabled, autoTranslateTargetLang: targetSelect.value });
  updateToggleStatus(autoToggle, autoToggleStatus, enabled);
  setStatus(enabled ? '已开启：自动翻译网页' : '已关闭：自动翻译网页', enabled ? 'ok' : '');
});

// 选中翻译开关：持久化并通知content script

selectionToggle?.addEventListener('change', async (e) => {
  const enabled = !!e.target.checked;
  await chrome.storage.sync.set({ selectionTranslateEnabled: enabled });
  updateToggleStatus(selectionToggle, selectionToggleStatus, enabled);
  setStatus(enabled ? '已开启：选中文本翻译' : '已关闭：选中文本翻译', enabled ? 'ok' : '');

  // 通知当前标签页的content script更新选中翻译状态
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id) {
      await chrome.tabs.sendMessage(tab.id, {
        type: 'TOGGLE_SELECTION_TRANSLATION',
        enabled: enabled
      });
    }
  } catch (e) {
    // 忽略错误（可能是页面不支持或其他原因）
    console.warn('Failed to notify content script about selection translation toggle:', e);
  }
});

// 漂浮翻译按钮开关：持久化并通知content script
floatingToggle?.addEventListener('change', async (e) => {
  const enabled = !!e.target.checked;
  await chrome.storage.sync.set({ floatingButtonEnabled: enabled });
  updateToggleStatus(floatingToggle, floatingToggleStatus, enabled);
  setStatus(enabled ? '已开启：漂浮翻译按钮' : '已关闭：漂浮翻译按钮', enabled ? 'ok' : '');

  // 通知当前标签页的content script更新漂浮按钮状态
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id) {
      await chrome.tabs.sendMessage(tab.id, {
        type: 'TOGGLE_FLOATING_BUTTON',
        enabled: enabled,
        targetLang: targetSelect.value
      });
    }
  } catch (e) {
    // 忽略错误（可能是页面不支持或其他原因）
    console.warn('Failed to notify content script about floating button toggle:', e);
  }
});

// 密码显示按钮开关：持久化设置并让当前网页立即显示或移除辅助按钮。
passwordRevealToggle?.addEventListener('change', async (event) => {
  const enabled = !!event.target.checked;

  try {
    await chrome.storage.sync.set({ passwordRevealEnabled: enabled });
    updateToggleStatus(passwordRevealToggle, passwordRevealToggleStatus, enabled);
    setStatus(enabled ? '已开启：密码显示按钮' : '已关闭：密码显示按钮', enabled ? 'ok' : '');

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab?.id) {
        await chrome.tabs.sendMessage(tab.id, {
          type: 'TOGGLE_PASSWORD_REVEAL',
          enabled
        });
      }
    } catch (error) {
      // Chrome 内部页面等场景不能注入脚本；设置仍会在下一个普通网页生效。
      console.info('[英语阅读助手] 当前页面无法同步密码显示按钮状态', {
        errorName: error?.name || 'unknown'
      });
    }
  } catch (error) {
    // 存储失败时还原界面，避免 UI 状态与下次打开时的实际设置不一致。
    passwordRevealToggle.checked = !enabled;
    updateToggleStatus(passwordRevealToggle, passwordRevealToggleStatus, !enabled);
    setStatus('密码显示按钮设置保存失败，请重试。', 'err');
    console.warn('[英语阅读助手] 密码显示按钮设置保存失败', {
      errorName: error?.name || 'unknown'
    });
  }
});

// 手动：翻译当前网页
manualPageBtn?.addEventListener('click', async () => {
  try {
    await chrome.storage.sync.set({ autoTranslateTargetLang: targetSelect.value });
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return;
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["contentScript.js"] });
    await chrome.tabs.sendMessage(tab.id, { type: 'START_PAGE_TRANSLATION', targetLang: targetSelect.value });
    setStatus('已翻译当前网页', 'ok');
  } catch (e) {
    setStatus('网页翻译失败：' + String(e?.message || e || ''), 'err');
  }
});

// 手动：恢复原状
restorePageBtn?.addEventListener('click', async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return;
    await chrome.tabs.sendMessage(tab.id, { type: 'STOP_PAGE_TRANSLATION' });
    setStatus('已恢复原状', '');
  } catch (e) {
    setStatus('恢复失败：' + String(e?.message || e || ''), 'err');
  }
});

// 当目标语言改变时，保存设置；只有在自动翻译开启且页面已翻译时才实时切换
targetSelect?.addEventListener('change', async () => {
  await chrome.storage.sync.set({ autoTranslateTargetLang: targetSelect.value });

  // 只有在自动翻译开启时才自动翻译页面
  try {
    const settings = await chrome.storage.sync.get(['autoTranslateEnabled']);
    if (!settings.autoTranslateEnabled) {
      return; // 自动翻译未开启，不执行翻译
    }

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return;

    // 检查页面是否已经在翻译状态
    const response = await chrome.tabs.sendMessage(tab.id, { type: 'QUERY_STATUS' });
    if (response?.enabled) {
      // 页面已翻译，切换目标语言
      await chrome.tabs.sendMessage(tab.id, { type: 'START_PAGE_TRANSLATION', targetLang: targetSelect.value });
    }
  } catch (e) {
    // 忽略错误（可能是页面不支持或其他原因）
  }
});

// 反馈按钮：打开GitHub Issues页面
feedbackBtn?.addEventListener('click', () => {
  const feedbackUrl = 'https://github.com/AnYi-0/Translator/issues/';
  chrome.tabs.create({ url: feedbackUrl });
  setStatus('已打开GitHub反馈页面，感谢您的反馈！', 'ok');
});

// 邮箱反馈按钮：打开邮箱客户端
emailFeedbackBtn?.addEventListener('click', () => {
  const email = 'translator2025@163.com';
  const subject = encodeURIComponent('Translator插件反馈 - ');
  const body = encodeURIComponent(`您好！

请在下方描述您遇到的问题或建议：

问题描述：


重现步骤：
1. 
2. 
3. 

期望结果：


实际结果：


浏览器信息：
- Chrome版本：
- 插件版本：1.4.0
- 操作系统：

感谢您的反馈！`);
  
  const mailtoUrl = `mailto:${email}?subject=${subject}&body=${body}`;
  
  // 尝试直接打开邮箱客户端
  try {
    chrome.tabs.create({ url: mailtoUrl });
    setStatus('已打开邮箱客户端，感谢您的反馈！', 'ok');
  } catch (e) {
    // 如果直接打开失败，复制邮箱地址到剪贴板
    navigator.clipboard.writeText('translator2025@163.com').then(() => {
      setStatus('邮箱地址已复制到剪贴板：translator2025@163.com', 'ok');
    }).catch(() => {
      setStatus('请手动发送邮件至：translator2025@163.com', 'warn');
    });
  }
});

// Debug: Double-click feedback button to force show floating button
feedbackBtn?.addEventListener('dblclick', async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id) {
      await chrome.tabs.sendMessage(tab.id, { type: 'FORCE_SHOW_FLOATING_BUTTON' });
      setStatus('已强制显示漂浮按钮（调试功能）', 'ok');
    }
  } catch (e) {
    setStatus('强制显示失败：' + String(e?.message || e || ''), 'err');
  }
});

// 白名单测试函数（调试用）
function testWhitelistMatching() {
  const testUrls = [
    'https://google.com',
    'https://www.google.com',
    'https://translate.google.com',
    'https://google.com/search',
    'https://www.google.com/admin/index',
    'https://github.com',
    'https://www.github.com',
    'https://api.github.com'
  ];
  
  const testPatterns = [
    'google.com',          // 精确匹配 google.com
    '*.google.com',        // 匹配所有 google.com 子域名
    'google.com/search',   // 精确匹配特定路径
    'github.com'           // 精确匹配 github.com
  ];
  
  console.log('白名单精确匹配测试结果：');
  
  testPatterns.forEach(pattern => {
    console.log(`\n匹配模式: ${pattern}`);
    testUrls.forEach(url => {
      try {
        const urlObj = new URL(url);
        const hostname = urlObj.hostname;
        const pathname = urlObj.pathname;
        const fullPath = hostname + pathname;
        
        let matches = false;
        
        if (pattern.includes('*')) {
          // 通配符匹配
          const regexPattern = pattern
            .replace(/\./g, '\\.')
            .replace(/\*/g, '.*');
          const regex = new RegExp('^' + regexPattern + '$');
          matches = regex.test(hostname) || regex.test(fullPath);
        } else {
          // 精确匹配
          matches = hostname === pattern || fullPath === pattern;
        }
        
        console.log(`  ${url}: ${matches ? '✓ 匹配' : '✗ 不匹配'}`);
      } catch (e) {
        console.log(`  ${url}: 错误 - ${e.message}`);
      }
    });
  });
}

// 双击邮箱反馈按钮进行白名单测试
emailFeedbackBtn?.addEventListener('dblclick', () => {
  testWhitelistMatching();
  setStatus('白名单匹配测试完成，请查看控制台', 'ok');
});

// Optional: update availability hint when selects change
async function updateHints() {
  const src = sourceSelect.value === "auto" ? "en" : sourceSelect.value; // best-effort for hint
  const tgt = targetSelect.value;
  const avail = await checkAvailability(src, tgt);
  if (avail) setStatus(`模型可用性：${avail}`, "");
}
sourceSelect.addEventListener("change", () => {
  applyPreferredTargetForChineseSource();
  updateHints();
});
targetSelect.addEventListener("change", updateHints);

