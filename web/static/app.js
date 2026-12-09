async function readJsonResponse(res, fallbackMessage = "服务返回格式不正确") {
  try {
    const data = await res.json();
    return data && typeof data === "object" ? data : { ok: false, message: fallbackMessage };
  } catch (error) {
    return { ok: false, message: fallbackMessage };
  }
}

let settingsToken = "";
try { settingsToken = sessionStorage.getItem("gateballSettingsToken") || ""; } catch (error) {}
let settingsConfig = {};
let settingsEntryInFlight = false;
let settingsEntryAttempt = 0;

function settingsHeaders(json = false) {
  const headers = json ? { "Content-Type": "application/json" } : {};
  if (settingsToken) headers.Authorization = `Bearer ${settingsToken}`;
  return headers;
}

function rememberSettingsToken(token) {
  settingsToken = token || "";
  try {
    if (settingsToken) sessionStorage.setItem("gateballSettingsToken", settingsToken);
    else sessionStorage.removeItem("gateballSettingsToken");
  } catch (error) {}
}

const api = {
  async settingsLogin(password) {
    return readJsonResponse(await fetch("/api/settings/login", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }),
    }));
  },
  async settingsSession() {
    return readJsonResponse(await fetch("/api/settings/session", { cache: "no-store", headers: settingsHeaders() }));
  },
  async settingsLogout(token = settingsToken) {
    return readJsonResponse(await fetch("/api/settings/logout", {
      method: "POST", keepalive: true,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: "{}",
    }));
  },
  async state(signal) {
    const res = await fetch("/api/state", { cache: "no-store", signal });
    return res.json();
  },
  async action(payload, token = settingsToken, signal) {
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch("/api/action", {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal,
    });
    return res.json();
  },
  async rfLastSignal() {
    const res = await fetch("/api/rf/last", { cache: "no-store", headers: settingsHeaders() });
    return res.json();
  },
  async rfLearning() {
    const res = await fetch("/api/rf/learning", { cache: "no-store", headers: settingsHeaders() });
    return res.json();
  },
  async weatherSearch(query) {
    const res = await fetch(`/api/weather/search?q=${encodeURIComponent(query)}`, { cache: "no-store" });
    return res.json();
  },
  async resultsMonth(year, month) {
    const res = await fetch(`/api/results/month?year=${year}&month=${month}`, { cache: "no-store" });
    return res.json();
  },
  async resultsDay(date) {
    const res = await fetch(`/api/results/day?date=${encodeURIComponent(date)}`, { cache: "no-store" });
    return res.json();
  },
  async resultMatch(id) {
    const res = await fetch(`/api/results/match?id=${encodeURIComponent(id)}`, { cache: "no-store" });
    return res.json();
  },
  async networkStatus() {
    const res = await fetch("/api/network/status", { cache: "no-store", headers: settingsHeaders() });
    return readJsonResponse(res, "网络状态读取失败");
  },
  async networkScan() {
    const res = await fetch("/api/network/scan", { cache: "no-store", headers: settingsHeaders() });
    return readJsonResponse(res, "WiFi 扫描失败");
  },
  async networkConnect(payload) {
    const res = await fetch("/api/network/connect", {
      method: "POST",
      headers: settingsHeaders(true),
      body: JSON.stringify(payload),
    });
    return readJsonResponse(res, "WiFi 连接失败，热点会继续保留");
  },
  async musicTracks() {
    const res = await fetch("/api/music/tracks", { cache: "no-store" });
    return readJsonResponse(res, "音乐列表读取失败");
  },
  async teamNameAudio(payload) {
    const res = await fetch("/api/voice/team-name", {
      method: "POST",
      headers: settingsHeaders(true),
      body: JSON.stringify(payload),
    });
    return readJsonResponse(res, "队名语音生成失败");
  },
};

const DEFAULT_HOTSPOT_SSID = "HongxingMenqiu1";
const DEFAULT_HOTSPOT_PASSWORD = "1234567890";

const keyBindingSpecs = [
  { id: "ball_1", name: "1号球", payload: { action: "select", ball: 1 }, defaults: [{ code: "Digit1", key: "1", label: "1" }] },
  { id: "ball_2", name: "2号球", payload: { action: "select", ball: 2 }, defaults: [{ code: "Digit2", key: "2", label: "2" }] },
  { id: "ball_3", name: "3号球", payload: { action: "select", ball: 3 }, defaults: [{ code: "Digit3", key: "3", label: "3" }] },
  { id: "ball_4", name: "4号球", payload: { action: "select", ball: 4 }, defaults: [{ code: "Digit4", key: "4", label: "4" }] },
  { id: "ball_5", name: "5号球", payload: { action: "select", ball: 5 }, defaults: [{ code: "Digit5", key: "5", label: "5" }] },
  { id: "ball_6", name: "6号球", payload: { action: "select", ball: 6 }, defaults: [{ code: "Digit6", key: "6", label: "6" }] },
  { id: "ball_7", name: "7号球", payload: { action: "select", ball: 7 }, defaults: [{ code: "Digit7", key: "7", label: "7" }] },
  { id: "ball_8", name: "8号球", payload: { action: "select", ball: 8 }, defaults: [{ code: "Digit8", key: "8", label: "8" }] },
  { id: "ball_9", name: "9号球", payload: { action: "select", ball: 9 }, defaults: [{ code: "Digit9", key: "9", label: "9" }] },
  { id: "ball_10", name: "10号球", payload: { action: "select", ball: 10 }, defaults: [{ code: "Digit0", key: "0", label: "0" }] },
  { id: "toggle_timer", name: "开始/暂停/继续", payload: { action: "toggle_timer" }, defaults: [{ code: "Space", key: " ", label: "空格" }] },
  { id: "undo", name: "撤销", payload: { action: "undo" }, defaults: [{ code: "Minus", key: "-", label: "-" }] },
  { id: "advance", name: "得分", payload: { action: "advance" }, defaults: [{ code: "Equal", key: "=", label: "=" }] },
  { id: "swap_team_names", name: "换队名", payload: { action: "swap_team_names" }, defaults: [{ code: "Backquote", key: "`", label: "`" }, { code: "Backquote", key: "·", label: "·" }] },
  { id: "ten_second_countdown", name: "10秒倒计时", special: "ten-second-countdown", defaults: [{ code: "Backspace", key: "Backspace", label: "Backspace" }] },
  { id: "finish_dialog", name: "结束比赛", special: "finish-dialog", defaults: [{ code: "Enter", key: "Enter", label: "Enter" }] },
  { id: "finish_cancel", name: "结束取消", special: "finish-cancel", defaults: [{ code: "Escape", key: "Escape", label: "Esc" }] },
  { id: "toggle_music", name: "音乐播放/暂停", payload: { action: "toggle_music" }, defaults: [{ code: "KeyM", key: "m", label: "M" }] },
  { id: "remote_settings", name: "设置", special: "remote-settings-dialog", defaults: [{ code: "KeyS", key: "s", label: "S" }] },
];

const keyBindingSpecById = Object.fromEntries(keyBindingSpecs.map((spec) => [spec.id, spec]));
const DEFAULT_TITLE_COLOR = "#ffe23a";
const DEFAULT_TITLE_FONT_SCALE = 1;
const DEFAULT_TEAM_NAME_SCALE = 1;
const DEFAULT_TABLE_MARKER_SCALE = 1;
const MUSIC_DUCK_RELEASE_MS = 350;

let currentState = null;
let finishDialogOpen = false;
let finishPassword = "";
let finishVerifyInFlight = false;
let settingsDialogOpen = false;
let settingsPassword = "";
let settingsHydrated = false;
let swapTeamDialogOpen = false;
let editTeamDialogOpen = false;
let editTeamTarget = "";
let editTitleDialogOpen = false;
let remoteSettingsDialogOpen = false;
let settingsSaveInFlight = false;
let keyCaptureAction = "";
let pendingRfLearn = null;
let rfLearnPollTimer = null;
let rfLearnTimeoutTimer = null;
let rfDraftBindings = {};
let rfSlotDrafts = {};
let rfReceiverDraft = null;
let alertPromptAudio = null;
let errorPromptAudio = null;
let finishPromptAudio = null;
let voiceManifestCache = {};
let voiceAudio = null;
let musicAudio = null;
let musicTestAudio = null;
let musicTracks = [];
let musicItems = [];
let musicTracksLoaded = false;
let musicTracksRequest = null;
let musicDuckDepth = 0;
let lastMusicTrackId = "";
let lastMusicPlaybackEpoch = 0;
let lastMusicItemForAudio = "";
let lastMusicModeForAudio = "";
let musicTestPlaying = false;
let musicTestTrackId = "";
let musicTestGeneration = 0;
let musicSelectedItemDraft = null;
let musicProgressTimer = null;
let musicProgressTask = Promise.resolve();
let musicPendingStartKey = "";
let musicPlaybackBlockedTrackId = "";
let musicTrackEndInFlight = false;
let musicAdvanceRetryAfter = 0;
let musicAdvanceRetryTimer = null;
let musicDuckingUpdateTimer = null;
let appearancePreviewTask = Promise.resolve();
let savedAppearanceStyle = null;
let appearancePreviewDirty = false;
let appearancePreviewRevision = 0;
let tenSecondCountdownIntroAudio = null;
let tenSecondCountdownAudio = null;
let tenSecondCountdownTimer = null;
let tenSecondCountdownIntroTimers = [];
let tenSecondCountdownRunId = 0;
let tenSecondCountdownActive = false;
let lastRenderedCountdownId = "";
let lastRenderedCountdownDigit = null;
let scoreboardAudioEnabled = false;
let speechHistoryInitialized = false;
let lastSpokenHistoryKey = "";
let weatherSearchTimer = null;
let wakeLockSentinel = null;
let wakeLockWanted = false;
let stateEventSource = null;
let remoteConnected = false;
let remoteLastSync = 0;
let remoteActionPending = false;
let lastHandledRfSignalKey = "";
let resultsYear = new Date().getFullYear();
let resultsMonth = new Date().getMonth() + 1;
let selectedResultsDate = "";
let resultDays = new Map();
let currentStateReceivedAt = 0;
let countdownOverlayTimer = null;
let networkStatusLoaded = false;
let lastNetworkStatus = null;
let wifiScanInFlight = false;
let wifiConnectInFlight = false;
let readySpeechTimer = null;
let matchTransitionInFlight = false;
let finishAdvanceInFlight = false;
let finishAutoAdvanceTimer = null;
let remoteFinishPlaybackLocked = false;
let celebrationAnimationFrame = null;
let celebrationParticles = [];
let celebrationLastBurstAt = 0;
let celebrationLastFrameAt = 0;
let appliedTitleColor = "";
let appliedTitleFontScale = "";
let appliedTeamNameScale = "";
let appliedTableMarkerScale = "";
const renderedHtml = new WeakMap();
const teamNameAudioCache = new Map();
const guardedActions = new Set(["toggle_timer", "undo", "advance", "ten-second-countdown", "ten_second_countdown"]);
const guardedActionTimes = new Map();
const ACTION_GUARD_MS = 800;
const TIMEOUT_AUDIO_OFFSET_MS = 6000;
const READY_SPEECH_DELAY_MS = 30000;
const FINISH_SUMMARY_TAIL_CUT_MS = 500;
const MATCH_TRANSITION_HOLD_MS = 320;
const MATCH_TRANSITION_FALLBACK_MS = 45000;
const FINISH_AUTO_ADVANCE_MS = 5 * 60 * 1000;
const ERROR_PROMPT_LEAD_MS = 400;
const ERROR_PROMPT_FALLBACK_START_MS = 800;
const DEFAULT_GAMEPLAY_PLAYBACK_RATE = 1.2;
const DEFAULT_SYSTEM_VOLUME_PERCENT = 100;
const rfStatusLabels = {
  executed: "已执行",
  rf_disabled: "总开关关闭",
  unknown_remote: "未识别遥控器",
  remote_disabled: "遥控器已停用",
  unknown_button: "未识别按键",
  finish_requires_password: "结束比赛需要密码确认",
  duplicate: "重复信号已忽略",
  wrong_receiver: "信号来源不属于当前遥控器",
  ignored: "已忽略",
};
const rfActionLabels = {
  ball_1: "1号球",
  ball_2: "2号球",
  ball_3: "3号球",
  ball_4: "4号球",
  ball_5: "5号球",
  ball_6: "6号球",
  ball_7: "7号球",
  ball_8: "8号球",
  ball_9: "9号球",
  ball_10: "10号球",
  advance: "得分",
  undo: "撤销",
  toggle_timer: "开始/暂停",
  ten_second_countdown: "10秒倒计时",
  toggle_music: "音乐播放/暂停",
  finish_dialog: "结束比赛",
};
const rfSlotTabs = [
  { id: "rf1", label: "遥控器1" },
  { id: "rf2", label: "遥控器2" },
  { id: "rf3", label: "遥控器3" },
  { id: "keyboard", label: "键盘" },
];
const keyboardBindableActions = keyBindingSpecs;
const rfBindableActions = keyBindingSpecs.filter((spec) => !["finish_cancel", "remote_settings"].includes(spec.id));
let activeRfTab = "rf1";
const rfReceiverTypeLabels = {
  gpio: "GPIO 接收器",
  serial: "串口接收器（USB/UART）",
};
const VOICE_PROFILES = ["female", "male", "ko-female", "ko-male"];
const isKioskMode = new URLSearchParams(window.location.search).get("kiosk") === "1";
const shouldAutoOpenRemoteSettings = new URLSearchParams(window.location.search).get("settings") === "1";
const settingsReturnTarget = new URLSearchParams(window.location.search).get("return") || "";
let autoRemoteSettingsOpened = false;

function two(num) {
  return String(num).padStart(2, "0");
}

function withTimeout(promise, ms, message) {
  let timer = null;
  const timeout = new Promise((_, reject) => {
    timer = window.setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) window.clearTimeout(timer);
  });
}

function formatTime(seconds) {
  const min = Math.floor(seconds / 60);
  const sec = seconds % 60;
  return `${two(min)}:${two(sec)}`;
}

function finishPasswordLength() {
  return Math.min(6, Math.max(1, Number(currentState?.finishPasswordLength) || 4));
}

function settingsPasswordLength() {
  return Math.min(6, Math.max(1, Number(currentState?.settingsPasswordLength) || 4));
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);
}

async function requestScreenWakeLock() {
  if (!wakeLockWanted || document.hidden || !("wakeLock" in navigator)) return;
  if (wakeLockSentinel) return;
  try {
    wakeLockSentinel = await navigator.wakeLock.request("screen");
    wakeLockSentinel.addEventListener("release", () => {
      wakeLockSentinel = null;
      if (wakeLockWanted && !document.hidden) {
        window.setTimeout(requestScreenWakeLock, 500);
      }
    });
  } catch (error) {
    console.warn("Screen wake lock unavailable", error);
  }
}

function initScreenWakeLock() {
  if (!document.querySelector("[data-scoreboard], [data-remote]")) return;
  wakeLockWanted = true;
  requestScreenWakeLock();
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    requestScreenWakeLock();
  });
  document.addEventListener("pointerdown", requestScreenWakeLock);
  document.addEventListener("keydown", requestScreenWakeLock);
}

function isoDate(year, month, day) {
  return `${year}-${two(month)}-${two(day)}`;
}

function bindingForSpec(spec) {
  const custom = currentState?.keyBindings?.[spec.id];
  if (custom && (custom.code || custom.key)) return custom;
  return spec.defaults[0];
}

function allBindingsForSpec(spec) {
  const custom = currentState?.keyBindings?.[spec.id];
  if (custom && (custom.code || custom.key)) return [custom];
  return spec.defaults;
}

function eventMatchesBindingSpec(event, spec) {
  return allBindingsForSpec(spec).some((binding) => (
    (binding.code && event.code === binding.code) || (binding.key && event.key === binding.key)
  ));
}

function keyLabelFromEvent(event) {
  if (event.code?.startsWith("Numpad")) {
    const suffix = event.code.replace("Numpad", "");
    const names = {
      Add: "+",
      Subtract: "-",
      Multiply: "*",
      Divide: "/",
      Decimal: ".",
      Enter: "Enter",
    };
    return `键盘 ${names[suffix] || suffix}`;
  }
  if (event.key === " ") return "空格";
  if (event.key && event.key.length === 1) return event.key;
  return event.key || event.code;
}

function keyboardActionForEvent(event) {
  for (const spec of keyBindingSpecs) {
    if (eventMatchesBindingSpec(event, spec)) return spec;
  }
  return null;
}

function isMappedKeyboardEvent(event) {
  return Boolean(keyboardActionForEvent(event));
}

function shouldIgnoreGuardedAction(actionId) {
  if (!guardedActions.has(actionId)) return false;
  const now = Date.now();
  const last = guardedActionTimes.get(actionId) || 0;
  if (now - last < ACTION_GUARD_MS) return true;
  guardedActionTimes.set(actionId, now);
  return false;
}

function vibrateRemoteTap(event) {
  if (!document.querySelector("[data-remote]")) return;
  if (!event.isPrimary) return;
  if (!event.target.closest("button, .results-link")) return;
  if (!("vibrate" in navigator)) return;
  navigator.vibrate(8);
}

function runKeyboardAction(spec) {
  if (!spec) return;
  const isRemote = Boolean(document.querySelector("[data-remote]"));
  if (isRemote && (remoteFinishPlaybackLocked || !remoteConnected || remoteActionPending)) return;
  if (shouldIgnoreGuardedAction(spec.id)) return;
  if (spec.id === "toggle_timer" && currentState?.timeExpired && !currentState?.running && !currentState?.matchFinished) return;
  if (spec.id === "toggle_timer" && currentState?.matchFinished) return advanceToNextMatchWithTransition();
  if (spec.special === "ten-second-countdown") return startTenSecondCountdown();
  if (spec.special === "finish-dialog") return openFinishDialog();
  if (spec.special === "finish-cancel") return closeFinishDialog();
  if (spec.special === "remote-settings-dialog") {
    if (document.querySelector("[data-remote-settings-dialog]")) return openRemoteSettingsDialog();
    return openSettingsDialog();
  }
  if (spec.payload) {
    if (isRemote) sendRemoteAction(spec.payload);
    else sendAction(spec.payload, spec.id !== "toggle_music");
  }
}

function historyTime(entry) {
  const seconds = Number.isFinite(entry.remainingSeconds) ? entry.remainingSeconds : currentState.remainingSeconds;
  return formatTime(Math.max(0, seconds));
}

function clockTime(entry) {
  const value = entry.time || "";
  const match = value.match(/(\d{2}:\d{2}:\d{2})$/);
  return match ? match[1] : "";
}

function resultTime(value) {
  const match = String(value || "").match(/(\d{2}:\d{2})(?::\d{2})?$/);
  return match ? match[1] : "";
}

function defaultTeamName(selector) {
  return selector.includes("white") ? ["白队", "White Team"] : ["红队", "Red Team"];
}

function hasHangul(text) {
  return /[\u1100-\u11ff\u3130-\u318f\uac00-\ud7af]/.test(String(text || ""));
}

function teamNameLines(name) {
  const text = String(name || "").trim();
  const parts = text.split(/\s+/).filter(Boolean);
  if (parts.length < 2) return [text];

  const compactLength = parts.join("").length;
  const target = compactLength / 2;
  let bestIndex = 1;
  let bestDistance = Infinity;

  for (let index = 1; index < parts.length; index += 1) {
    const leftLength = parts.slice(0, index).join("").length;
    const distance = Math.abs(leftLength - target);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = index;
    }
  }

  return [
    parts.slice(0, bestIndex).join(" "),
    parts.slice(bestIndex).join(" "),
  ];
}

function setTeamName(selector, name) {
  const element = document.querySelector(selector);
  if (!element) return;
  const text = String(name || "").trim();
  if (element.dataset.renderedTeamName === text) return;
  element.dataset.renderedTeamName = text;
  element.replaceChildren();
  element.classList.remove("scrolling");
  element.classList.remove("multi-line-team-name");
  element.classList.toggle("has-hangul", hasHangul(text));
  element.classList.toggle("default-team-name", !text);
  element.style.removeProperty("font-size");
  element.style.removeProperty("--team-scroll-distance");

  if (!text) {
    defaultTeamName(selector).forEach((line, index) => {
      const span = document.createElement("span");
      span.className = index === 0 ? "team-name-primary" : "team-name-secondary";
      span.textContent = line;
      element.appendChild(span);
    });
    return;
  }

  const lines = teamNameLines(text);
  element.classList.toggle("multi-line-team-name", lines.length > 1);
  lines.forEach((line) => {
    const lineBox = document.createElement("span");
    lineBox.className = "team-name-line";

    const scrollText = document.createElement("span");
    scrollText.className = "team-name-scroll";
    scrollText.textContent = line;
    lineBox.appendChild(scrollText);
    element.appendChild(lineBox);
  });

  requestAnimationFrame(() => {
    syncTeamNameAutoSize(element);
  });
}

function updateTeamNameScrolling(element) {
  element.querySelectorAll(".team-name-line").forEach((lineBox) => {
    const scrollText = lineBox.querySelector(".team-name-scroll");
    if (!scrollText) return;
    const distance = Math.ceil(scrollText.scrollWidth - lineBox.clientWidth);
    lineBox.classList.toggle("scrolling", distance > 4);
    if (distance > 4) {
      lineBox.style.setProperty("--team-scroll-distance", `${distance}px`);
    } else {
      lineBox.style.removeProperty("--team-scroll-distance");
    }
  });
}

function syncTeamNameAutoSize(target) {
  const elements = target ? [target] : Array.from(document.querySelectorAll(".team-total .team-name"));
  const manualScale = normalizeTeamNameScale(window.getComputedStyle(document.documentElement).getPropertyValue("--team-name-scale") || DEFAULT_TEAM_NAME_SCALE);
  elements.forEach((element) => {
    if (!element.isConnected || element.clientWidth <= 0 || element.clientHeight <= 0) return;
    element.style.removeProperty("font-size");
    updateTeamNameScrolling(element);
    const baseSize = parseFloat(window.getComputedStyle(element).fontSize);
    if (!Number.isFinite(baseSize) || baseSize <= 0) return;
    element.style.fontSize = `${Math.round(baseSize * manualScale)}px`;
    updateTeamNameScrolling(element);
    let fit = 1;
    element.querySelectorAll(".team-name-line").forEach((lineBox) => {
      const scrollText = lineBox.querySelector(".team-name-scroll");
      if (!scrollText || scrollText.scrollWidth <= 0) return;
      fit = Math.max(fit, Math.min(1.35, (lineBox.clientWidth - 12) / scrollText.scrollWidth));
    });
    if (!element.querySelector(".team-name-line")) {
      const widthFit = (element.clientWidth - 16) / Math.max(1, element.scrollWidth);
      const heightFit = (element.clientHeight - 8) / Math.max(1, element.scrollHeight);
      fit = Math.max(1, Math.min(1.35, widthFit, heightFit));
    } else {
      const heightFit = (element.clientHeight - 8) / Math.max(1, element.scrollHeight);
      fit = Math.min(fit, Math.max(1, heightFit), 1.35);
    }
    element.style.fontSize = `${Math.round(baseSize * manualScale * fit)}px`;
    updateTeamNameScrolling(element);
  });
}

function voiceProfilePath() {
  const paths = {
    female: "voice-cn-female",
    male: "voice-cn-male",
    "ko-female": "voice-ko-female",
    "ko-male": "voice-ko-male",
  };
  return paths[currentState?.voiceProfile] || "voice-cn-female";
}

function voiceProfileName() {
  return currentState?.voiceProfile || "female";
}

function isDefaultTeamName(team, name) {
  const normalized = normalizeSpeechText(name);
  const defaults = {
    red: new Set(["", "红队", "홍팀", "Red Team"]),
    white: new Set(["", "白队", "백팀", "White Team"]),
  };
  return defaults[team]?.has(normalized) ?? !normalized;
}

function teamNameVoiceProfile(profile, name) {
  const isMale = profile === "male" || profile === "ko-male";
  const text = String(name || "");
  if (/[\uac00-\ud7af]/.test(text)) return isMale ? "ko-male" : "ko-female";
  if (/[\u3400-\u9fff]/.test(text)) return isMale ? "male" : "female";
  return profile || "female";
}

function normalizeSpeechText(text) {
  return String(text || "").replace(/\s+/g, " ").trim();
}

function voiceKeyForText(text) {
  const normalized = normalizeSpeechText(text);
  const exact = {
    "比赛开始": "match_start",
    "比赛暂停": "match_pause",
    "比赛继续": "match_resume",
    "等待开始": "match_waiting",
    "下一场比赛，等待开始": "next_match_waiting",
    "时间到": "time_up",
    "比赛结束": "match_finished",
    "请输入密码结束比赛": "finish_password_prompt",
    "密码错误": "password_wrong",
    "设置已保存": "settings_saved",
    "比赛标题已保存": "title_saved",
    "按键映射已保存": "key_binding_saved",
    "按键映射失败": "key_binding_failed",
    "请先选择球号": "selection_required",
    "暂停期间不能计分": "scoring_paused_denied",
    "红白队名已更换": "team_swap_saved",
    "队名为空": "team_name_empty",
    "红队队名已保存": "red_team_saved",
    "白队队名已保存": "white_team_saved",
    "未知队伍": "unknown_team",
    "未知操作": "unknown_action",
    "倒计时10秒": "countdown_10",
    "10秒倒计时": "countdown_10",
    "10秒倒计时已停止": "countdown_10_stopped",
  };
  if (exact[normalized]) return exact[normalized];

  let match = normalized.match(/^比赛时间剩余\s*(15|10|5|1)\s*分钟$/);
  if (match) return `time_remaining_${match[1]}min`;

  match = normalized.match(/^(\d{1,2})号球$/);
  if (match) return `ball_${match[1]}`;

  match = normalized.match(/^(\d{1,2})号球[，,](一门得分|二门得分|三门得分|中柱得分)$/);
  if (match) {
    const suffix = { 一门得分: "gate1", 二门得分: "gate2", 三门得分: "gate3", 中柱得分: "pillar" }[match[2]];
    return `ball_${match[1]}_${suffix}`;
  }

  match = normalized.match(/^(\d{1,2})号球已到上限$/);
  if (match) return `ball_${match[1]}_limit`;

  match = normalized.match(/^(\d{1,2})号球没有可撤销记录$/);
  if (match) return `ball_${match[1]}_no_undo`;

  match = normalized.match(/^撤销[，,](\d{1,2})号球[，,](一门得分|二门得分|三门得分|中柱得分|回到0分)$/);
  if (match) {
    const suffix = { 一门得分: "gate1", 二门得分: "gate2", 三门得分: "gate3", 中柱得分: "pillar", 回到0分: "zero" }[match[2]];
    return `undo_ball_${match[1]}_${suffix}`;
  }

  return "";
}

function playbackRateForVoiceKey(key) {
  const rate = Number(currentState?.voicePlaybackRate);
  return Number.isFinite(rate) ? Math.min(2, Math.max(0.8, rate)) : DEFAULT_GAMEPLAY_PLAYBACK_RATE;
}

function normalizeSystemVolumePercent(value) {
  const volume = Number(value);
  if (!Number.isFinite(volume)) return DEFAULT_SYSTEM_VOLUME_PERCENT;
  return Math.min(100, Math.max(0, Math.round(volume)));
}

function setManagedAudioBaseVolume(audio, baseVolume) {
  if (!audio) return audio;
  audio.dataset.baseVolume = String(Math.min(1, Math.max(0, Number(baseVolume) || 0)));
  applyManagedAudioVolume(audio);
  return audio;
}

function applyManagedAudioVolume(audio) {
  if (!audio) return;
  const baseVolume = Number(audio.dataset?.baseVolume ?? 1);
  audio.volume = Math.min(1, Math.max(0, baseVolume));
}

function isErrorVoiceKey(key) {
  return key === "password_wrong"
    || key === "key_binding_failed"
    || key === "selection_required"
    || key === "scoring_paused_denied"
    || key === "unknown_team"
    || key === "unknown_action"
    || /^ball_\d+_(limit|no_undo)$/.test(key || "");
}

function isErrorSpeechText(text) {
  return isErrorVoiceKey(voiceKeyForText(text));
}

async function getVoiceManifest(profilePath) {
  if (!voiceManifestCache[profilePath]) {
    const response = await fetch(`/audio/${profilePath}/manifest.json`, { cache: "force-cache" });
    if (!response.ok) throw new Error(`Voice manifest missing: ${profilePath}`);
    voiceManifestCache[profilePath] = await response.json();
  }
  return voiceManifestCache[profilePath];
}

function playVoiceFile(file, playbackRate = 1, tailCutMs = 0) {
  return new Promise((resolve) => {
    if (!file) {
      resolve();
      return;
    }
    let completed = false;
    let tailTimer = null;
    const complete = () => {
      if (completed) return;
      completed = true;
      if (tailTimer) window.clearTimeout(tailTimer);
      endSpeechAudio();
      resolve();
    };
    if (!voiceAudio) voiceAudio = new Audio();
    setManagedAudioBaseVolume(voiceAudio, 1);
    voiceAudio.pause();
    voiceAudio.currentTime = 0;
    voiceAudio.src = file;
    voiceAudio.defaultPlaybackRate = playbackRate;
    voiceAudio.playbackRate = playbackRate;
    voiceAudio.onloadedmetadata = () => {
      if (!tailCutMs || !Number.isFinite(voiceAudio.duration)) return;
      const durationMs = (voiceAudio.duration * 1000) / playbackRate;
      const waitMs = Math.max(60, durationMs - tailCutMs);
      tailTimer = window.setTimeout(complete, waitMs);
    };
    voiceAudio.onended = complete;
    voiceAudio.onerror = complete;
    beginSpeechAudio();
    const playResult = voiceAudio.play();
    if (playResult?.catch) {
      playResult.catch((error) => {
        console.warn("Voice audio failed", error);
        showScoreboardSoundPrompt();
        complete();
      });
    }
  });
}

async function playVoiceKey(key, playbackRate = playbackRateForVoiceKey(key), tailCutMs = 0) {
  const manifest = await getVoiceManifest(voiceProfilePath());
  await playVoiceFile(manifest.items?.[key]?.file, playbackRate, tailCutMs);
}

async function playVoiceItems(items, playbackRate = playbackRateForVoiceKey(""), tailCutMs = 0) {
  for (const item of items.filter(Boolean)) {
    if (item.key) {
      await playVoiceKey(item.key, playbackRate, tailCutMs);
    } else if (item.file) {
      await playVoiceFile(item.file, playbackRate, tailCutMs);
    }
  }
}

function playVoiceItemsWithCallback(items, onComplete, playbackRate = playbackRateForVoiceKey(""), tailCutMs = 0) {
  playVoiceItems(items, playbackRate, tailCutMs).then(() => onComplete?.()).catch((error) => {
    console.warn("Voice queue failed", error);
    onComplete?.();
  });
}

function scoreKey(score) {
  const value = Math.max(0, Math.min(100, Number(score) || 0));
  return `score_${value}`;
}

function scoreForTeam(snapshot, team) {
  return Number(team === "red" ? snapshot?.redTotal : snapshot?.whiteTotal) || 0;
}

async function teamNameVoiceItem(team, name) {
  if (isDefaultTeamName(team, name)) return null;
  const profile = teamNameVoiceProfile(voiceProfileName(), name);
  const cacheKey = `${profile}:${team}:${normalizeSpeechText(name)}`;
  if (!teamNameAudioCache.has(cacheKey)) {
    teamNameAudioCache.set(cacheKey, api.teamNameAudio({ profile, team, name }).catch((error) => ({ ok: false, message: error.message })));
  }
  const result = await teamNameAudioCache.get(cacheKey);
  return result?.ok && result.file ? { file: result.file } : null;
}

function precacheTeamNameAudio(team, name) {
  if (isDefaultTeamName(team, name)) return;
  const profiles = new Set(VOICE_PROFILES.map((profile) => teamNameVoiceProfile(profile, name)));
  profiles.forEach((profile) => {
    const cacheKey = `${profile}:${team}:${normalizeSpeechText(name)}`;
    if (!teamNameAudioCache.has(cacheKey)) {
      teamNameAudioCache.set(cacheKey, api.teamNameAudio({ profile, team, name }).catch((error) => ({ ok: false, message: error.message })));
    }
  });
}

async function teamScoreItems(team, name, score) {
  const items = [{ key: team === "red" ? "red_team" : "white_team" }];
  const nameItem = await teamNameVoiceItem(team, name);
  if (nameItem) items.push(nameItem);
  items.push({ key: "score_total" }, { key: scoreKey(score) });
  return items;
}

async function winnerItems(snapshot) {
  const redScore = scoreForTeam(snapshot, "red");
  const whiteScore = scoreForTeam(snapshot, "white");
  if (redScore === whiteScore) return [{ key: "draw_game" }];
  const team = redScore > whiteScore ? "red" : "white";
  const name = team === "red" ? snapshot?.redTeam : snapshot?.whiteTeam;
  const items = [{ key: team === "red" ? "winner_red_prefix" : "winner_white_prefix" }];
  const nameItem = await teamNameVoiceItem(team, name);
  if (nameItem) items.push(nameItem);
  items.push({ key: "winner_suffix" });
  return items;
}

async function finishSummaryItems(snapshot) {
  const items = [];
  items.push(...await teamScoreItems("red", snapshot?.redTeam, scoreForTeam(snapshot, "red")));
  items.push(...await teamScoreItems("white", snapshot?.whiteTeam, scoreForTeam(snapshot, "white")));
  items.push(...await winnerItems(snapshot));
  return items;
}

async function playFinishSummary(snapshot, options = {}) {
  const { openingKey = "time_up" } = options;
  const playbackRate = playbackRateForVoiceKey(openingKey);
  cancelReadySpeech();
  await playPromptAudio(getFinishPromptAudio(), "Finish prompt");
  if (openingKey) {
    await playVoiceKey(openingKey, playbackRate, FINISH_SUMMARY_TAIL_CUT_MS);
  }
  const items = await finishSummaryItems(snapshot);
  await playVoiceItems(items, playbackRate, FINISH_SUMMARY_TAIL_CUT_MS);
}

function waitMs(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function waitForAnimation(element, fallbackMs = 800) {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      element.removeEventListener("animationend", finish);
      resolve();
    };
    element.addEventListener("animationend", finish, { once: true });
    window.setTimeout(finish, fallbackMs);
  });
}

function elementCenter(element) {
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  if (!rect.width && !rect.height) return null;
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  };
}

function matchTransitionOrigin() {
  const remoteButton = document.querySelector("[data-remote] .timer-action");
  const remoteCenter = elementCenter(remoteButton);
  if (remoteCenter) return remoteCenter;

  const redTotal = document.querySelector("[data-scoreboard] [data-red-total]");
  const whiteTotal = document.querySelector("[data-scoreboard] [data-white-total]");
  if (redTotal && whiteTotal) {
    const redRect = redTotal.getBoundingClientRect();
    const whiteRect = whiteTotal.getBoundingClientRect();
    if ((redRect.width || redRect.height) && (whiteRect.width || whiteRect.height)) {
      return {
        x: (redRect.right + whiteRect.left) / 2,
        y: Math.max(redRect.bottom, whiteRect.bottom) + 18,
      };
    }
  }

  return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
}

async function runMatchTransition(updateState) {
  const overlay = document.querySelector("[data-match-transition]");
  const shape = document.querySelector("[data-match-transition-shape]");
  if (!overlay || !shape || matchTransitionInFlight) {
    await updateState?.();
    return;
  }
  matchTransitionInFlight = true;
  const shapes = ["circle", "diamond", "square", "ellipse-wide", "ellipse-tall"];
  const shapeName = shapes[Math.floor(Math.random() * shapes.length)];
  const origin = matchTransitionOrigin();
  overlay.style.setProperty("--transition-origin-x", `${origin.x}px`);
  overlay.style.setProperty("--transition-origin-y", `${origin.y}px`);
  overlay.classList.add("active");
  shape.className = `match-transition-shape ${shapeName}`;
  void shape.offsetWidth;
  try {
    shape.classList.add("cover");
    await waitForAnimation(shape);
    await waitMs(MATCH_TRANSITION_HOLD_MS);
    await updateState?.();
    shape.classList.remove("cover");
    void shape.offsetWidth;
    shape.classList.add("reveal");
    await waitForAnimation(shape);
  } finally {
    shape.className = "match-transition-shape";
    overlay.classList.remove("active");
    matchTransitionInFlight = false;
  }
}

async function advanceToNextMatchWithTransition() {
  if (finishAdvanceInFlight) return;
  cancelFinishAutoAdvance();
  finishAdvanceInFlight = true;
  try {
    await runMatchTransition(async () => {
      await sendAction({ action: "advance_to_next_match" }, false, { skipTransition: true });
    });
    scheduleReadySpeech();
  } catch (error) {
    console.warn("Advance to next match failed", error);
  } finally {
    finishAdvanceInFlight = false;
  }
}

function cancelFinishAutoAdvance() {
  if (!finishAutoAdvanceTimer) return;
  window.clearTimeout(finishAutoAdvanceTimer);
  finishAutoAdvanceTimer = null;
}

function scheduleFinishAutoAdvance() {
  cancelFinishAutoAdvance();
  if (!currentState?.matchFinished) return;
  finishAutoAdvanceTimer = window.setTimeout(() => {
    finishAutoAdvanceTimer = null;
    advanceToNextMatchWithTransition();
  }, FINISH_AUTO_ADVANCE_MS);
}

async function playFinishThenAdvance(snapshot, options = {}) {
  remoteFinishPlaybackLocked = Boolean(document.querySelector("[data-remote]"));
  if (remoteFinishPlaybackLocked) renderRemote();
  try {
    await Promise.race([playFinishSummary(snapshot, options), waitMs(MATCH_TRANSITION_FALLBACK_MS)]);
  } finally {
    if (remoteFinishPlaybackLocked) {
      remoteFinishPlaybackLocked = false;
      renderRemote();
    }
    scheduleFinishAutoAdvance();
  }
}

async function matchStartItems(snapshot = currentState) {
  const items = [{ key: "match_start" }];
  const redName = await teamNameVoiceItem("red", snapshot?.redTeam);
  const whiteName = await teamNameVoiceItem("white", snapshot?.whiteTeam);
  if (redName || whiteName) {
    items.push({ key: "red_team" });
    if (redName) items.push(redName);
    items.push({ key: "white_team" });
    if (whiteName) items.push(whiteName);
  }
  return items;
}

function speakWithBrowser(text, onComplete) {
  if (!text) {
    onComplete?.();
    return;
  }
  if (!("speechSynthesis" in window)) {
    onComplete?.();
    return;
  }
  speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = "zh-CN";
  utter.rate = playbackRateForVoiceKey("");
  utter.volume = 1;
  beginSpeechAudio();
  utter.onend = () => {
    endSpeechAudio();
    onComplete?.();
  };
  utter.onerror = (event) => {
    console.warn("Speech failed", event.error);
    endSpeechAudio();
    onComplete?.();
  };
  speechSynthesis.speak(utter);
}

function speak(text, onComplete) {
  if (!text) {
    onComplete?.();
    return;
  }
  const key = voiceKeyForText(text);
  if (!key) return speakWithBrowser(text, onComplete);
  playVoiceKey(key, playbackRateForVoiceKey(key)).then(() => onComplete?.()).catch(() => {
    showScoreboardSoundPrompt();
    onComplete?.();
  });
}

function prepareAudio(audio) {
  applyManagedAudioVolume(audio);
  const originalVolume = audio.volume;
  audio.pause();
  audio.currentTime = 0;
  audio.volume = 0;
  const playResult = audio.play();
  const reset = () => {
    audio.pause();
    audio.currentTime = 0;
    audio.volume = originalVolume;
  };
  window.setTimeout(reset, 80);
  if (playResult?.catch) {
    playResult.catch(() => {
      audio.volume = originalVolume;
    });
  }
}

function prepareTenSecondCountdownAudio() {
  prepareAudio(getTenSecondCountdownIntroAudio());
  prepareAudio(getTenSecondCountdownAudio());
}

function getFinishPromptAudio() {
  if (!finishPromptAudio) {
    finishPromptAudio = new Audio("/audio/finished.mp3");
    finishPromptAudio.preload = "auto";
    setManagedAudioBaseVolume(finishPromptAudio, 0.45);
  }
  applyManagedAudioVolume(finishPromptAudio);
  return finishPromptAudio;
}

function getAlertPromptAudio() {
  if (!alertPromptAudio) {
    alertPromptAudio = new Audio("/audio/alert.mp3");
    alertPromptAudio.preload = "auto";
    setManagedAudioBaseVolume(alertPromptAudio, 0.45);
  }
  applyManagedAudioVolume(alertPromptAudio);
  return alertPromptAudio;
}

function getErrorPromptAudio() {
  if (!errorPromptAudio) {
    errorPromptAudio = new Audio("/audio/error.mp3");
    errorPromptAudio.preload = "auto";
    setManagedAudioBaseVolume(errorPromptAudio, 0.55);
  }
  applyManagedAudioVolume(errorPromptAudio);
  return errorPromptAudio;
}

function getTenSecondCountdownAudio() {
  if (!tenSecondCountdownAudio) {
    tenSecondCountdownAudio = new Audio("/audio/timeout.mp3");
    tenSecondCountdownAudio.preload = "auto";
    setManagedAudioBaseVolume(tenSecondCountdownAudio, 0.6);
  }
  applyManagedAudioVolume(tenSecondCountdownAudio);
  return tenSecondCountdownAudio;
}

function getTenSecondCountdownIntroAudio() {
  if (!tenSecondCountdownIntroAudio) {
    tenSecondCountdownIntroAudio = new Audio("/audio/countdown.mp3");
    tenSecondCountdownIntroAudio.preload = "auto";
    setManagedAudioBaseVolume(tenSecondCountdownIntroAudio, 0.5);
  }
  applyManagedAudioVolume(tenSecondCountdownIntroAudio);
  return tenSecondCountdownIntroAudio;
}

function playAudio(audio, warningLabel) {
  applyManagedAudioVolume(audio);
  audio.pause();
  audio.currentTime = 0;
  const playResult = audio.play();
  if (playResult?.catch) {
    playResult.catch((error) => {
      console.warn(`${warningLabel} audio failed`, error);
      showScoreboardSoundPrompt();
    });
  }
}

function showScoreboardSoundPrompt() {
  if (isKioskMode) return;
  const button = document.querySelector("[data-sound-enable]");
  if (button && !scoreboardAudioEnabled) button.hidden = false;
}

function hideScoreboardSoundPrompt() {
  const button = document.querySelector("[data-sound-enable]");
  if (button) button.hidden = true;
}

function enableScoreboardSound() {
  scoreboardAudioEnabled = true;
  musicPlaybackBlockedTrackId = "";
  hideScoreboardSoundPrompt();
  prepareAudio(getAlertPromptAudio());
  prepareAudio(getErrorPromptAudio());
  prepareAudio(getFinishPromptAudio());
  prepareTenSecondCountdownAudio();
  syncMusicPlayback();
  speak("声音已启用");
}

function playTenSecondCountdownIntroAudio() {
  playAudio(getTenSecondCountdownIntroAudio(), "10 second countdown intro");
}

function playTenSecondCountdownAudio() {
  playAudio(getTenSecondCountdownAudio(), "10 second countdown");
}

function playPromptAudio(audio, warningLabel) {
  return new Promise((resolve) => {
    let completed = false;
    const complete = () => {
      if (completed) return;
      completed = true;
      endSpeechAudio();
      resolve();
    };
    audio.pause();
    audio.currentTime = 0;
    applyManagedAudioVolume(audio);
    audio.onended = complete;
    audio.onerror = complete;
    beginSpeechAudio();
    const playResult = audio.play();
    if (playResult?.catch) {
      playResult.catch((error) => {
        console.warn(`${warningLabel} audio failed`, error);
        complete();
      });
    }
  });
}

function playPromptLeadAudio(audio, warningLabel, leadMs, fallbackStartMs, onLead) {
  return new Promise((resolve) => {
    let completed = false;
    let leadTimer = null;
    const clearLeadTimer = () => {
      if (leadTimer) {
        window.clearTimeout(leadTimer);
        leadTimer = null;
      }
    };
    const startLead = () => {
      if (completed) return;
      clearLeadTimer();
      onLead?.();
    };
    const complete = () => {
      if (completed) return;
      completed = true;
      clearLeadTimer();
      endSpeechAudio();
      resolve();
    };
    audio.pause();
    audio.currentTime = 0;
    applyManagedAudioVolume(audio);
    audio.onended = complete;
    audio.onerror = complete;
    const durationMs = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration * 1000 : 0;
    const delayMs = durationMs ? Math.max(0, durationMs - leadMs) : fallbackStartMs;
    leadTimer = window.setTimeout(startLead, delayMs);
    beginSpeechAudio();
    const playResult = audio.play();
    if (playResult?.catch) {
      playResult.catch((error) => {
        console.warn(`${warningLabel} audio failed`, error);
        startLead();
        complete();
      });
    }
  });
}

function speakWithAlert(text) {
  playPromptAudio(getAlertPromptAudio(), "Alert prompt").then(() => speak(text));
}

function speakWithError(text) {
  playPromptLeadAudio(
    getErrorPromptAudio(),
    "Error prompt",
    ERROR_PROMPT_LEAD_MS,
    ERROR_PROMPT_FALLBACK_START_MS,
    () => speak(text)
  );
}

function speakWithPromptForText(text) {
  if (isErrorSpeechText(text)) {
    speakWithError(text);
  } else {
    speakWithAlert(text);
  }
}

function clearTenSecondCountdownTimers() {
  if (tenSecondCountdownTimer) {
    window.clearTimeout(tenSecondCountdownTimer);
    tenSecondCountdownTimer = null;
  }
  tenSecondCountdownIntroTimers.forEach((timer) => window.clearTimeout(timer));
  tenSecondCountdownIntroTimers = [];
}

function stopTenSecondCountdown(shouldNotify = true) {
  tenSecondCountdownRunId += 1;
  tenSecondCountdownActive = false;
  clearTenSecondCountdownTimers();
  stopCountdownOverlayTicker();
  if (currentState) {
    currentState.tenSecondCountdownId = null;
    currentState.tenSecondCountdownStartedAt = null;
  }
  if (voiceAudio) {
    voiceAudio.pause();
    voiceAudio.currentTime = 0;
  }
  getTenSecondCountdownIntroAudio().pause();
  getTenSecondCountdownAudio().pause();
  getTenSecondCountdownIntroAudio().currentTime = 0;
  getTenSecondCountdownAudio().currentTime = 0;
  if ("speechSynthesis" in window) speechSynthesis.cancel();
  clearCountdownOverlay();
  if (shouldNotify) {
    const send = document.querySelector("[data-remote]") ? sendRemoteAction : sendAction;
    send({ action: "cancel_ten_second_countdown" }, false).catch((error) => {
      console.warn("10 second countdown cancel event failed", error);
    });
  }
}

function startTenSecondCountdown() {
  if (tenSecondCountdownActive) {
    stopTenSecondCountdown();
    return;
  }
  tenSecondCountdownRunId += 1;
  const runId = tenSecondCountdownRunId;
  tenSecondCountdownActive = true;
  clearTenSecondCountdownTimers();
  prepareTenSecondCountdownAudio();
  playTenSecondCountdownIntroAudio();
  tenSecondCountdownTimer = window.setTimeout(() => {
    if (runId !== tenSecondCountdownRunId) return;
    tenSecondCountdownTimer = null;
    playTenSecondCountdownAudio();
  }, TIMEOUT_AUDIO_OFFSET_MS);
  window.setTimeout(() => {
    if (runId === tenSecondCountdownRunId) {
      tenSecondCountdownActive = false;
      renderRemote();
    }
  }, 10000);
  const send = document.querySelector("[data-remote]") ? sendRemoteAction : sendAction;
  send({ action: "ten_second_countdown" }, false).catch((error) => {
    console.warn("10 second countdown event failed", error);
  });
}

function playFinishPromptSound(onComplete) {
  playPromptAudio(getFinishPromptAudio(), "Finish prompt").then(() => speak("请输入密码结束比赛", onComplete));
}

function renderPillars(count) {
  if (count <= 0) return "";
  if (count === 1) return `<span class="pillar yellow"></span>`;
  if (count === 2) return `<span class="pillar green"></span><span class="pillar green"></span>`;
  return `<span class="pillar green"></span><span class="pillar-x">x${count}</span>`;
}

function matchStatusText() {
  if (currentState?.matchFinished) return "\u6bd4\u8d5b\u7ed3\u675f";
  if (currentState?.running) return "\u6bd4\u8d5b\u4e2d";
  if (currentState?.timeExpired) return "\u65f6\u95f4\u5230";
  if (currentState?.timerStarted) return "\u6bd4\u8d5b\u6682\u505c";
  return "\u7b49\u5f85\u5f00\u59cb";
}

function resizeCelebrationCanvas(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.max(1, Math.floor(window.innerWidth * dpr));
  const height = Math.max(1, Math.floor(window.innerHeight * dpr));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  return dpr;
}

function addCelebrationBurst(canvas, dpr) {
  const winner = document.body.classList.contains("finish-white-winner") ? "white" : (document.body.classList.contains("finish-red-winner") ? "red" : "draw");
  const sideBias = winner === "red" ? 0.24 : (winner === "white" ? 0.76 : (Math.random() > 0.5 ? 0.24 : 0.76));
  const x = (sideBias + (Math.random() - 0.5) * 0.2) * canvas.width;
  const y = (0.14 + Math.random() * 0.26) * canvas.height;
  const colors = winner === "white"
    ? ["#ffffff", "#f4f4f4", "#ffd43b", "#9ee7ff"]
    : ["#ffd43b", "#fff2a6", "#ff3b3b", "#ffffff"];
  const particleCount = winner === "draw" ? 32 : 48;
  for (let index = 0; index < particleCount; index += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = (1.2 + Math.random() * 3.8) * dpr;
    celebrationParticles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - (0.6 * dpr),
      life: 58 + Math.random() * 22,
      age: 0,
      size: (2 + Math.random() * 2.6) * dpr,
      color: colors[Math.floor(Math.random() * colors.length)],
    });
  }
}

function drawCelebrationFrame(timestamp) {
  const canvas = document.querySelector("[data-celebration-canvas]");
  if (!canvas || !document.body.classList.contains("finish-summary-active")) {
    stopCelebrationEffect();
    return;
  }
  const dpr = resizeCelebrationCanvas(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  if (!celebrationLastFrameAt) celebrationLastFrameAt = timestamp;
  const delta = Math.min(2, Math.max(0.6, (timestamp - celebrationLastFrameAt) / 16.7));
  celebrationLastFrameAt = timestamp;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!celebrationLastBurstAt || timestamp - celebrationLastBurstAt > 620) {
    addCelebrationBurst(canvas, dpr);
    celebrationLastBurstAt = timestamp;
  }
  ctx.globalCompositeOperation = "lighter";
  celebrationParticles = celebrationParticles.filter((particle) => {
    particle.age += delta;
    particle.x += particle.vx * delta;
    particle.y += particle.vy * delta;
    particle.vy += 0.045 * dpr * delta;
    const opacity = Math.max(0, 1 - particle.age / particle.life);
    if (opacity <= 0) return false;
    ctx.globalAlpha = opacity;
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size * opacity, 0, Math.PI * 2);
    ctx.fill();
    return true;
  });
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  celebrationAnimationFrame = requestAnimationFrame(drawCelebrationFrame);
}

function startCelebrationEffect() {
  if (!document.querySelector("[data-scoreboard]") || celebrationAnimationFrame) return;
  celebrationParticles = [];
  celebrationLastBurstAt = 0;
  celebrationLastFrameAt = 0;
  celebrationAnimationFrame = requestAnimationFrame(drawCelebrationFrame);
}

function stopCelebrationEffect() {
  const hadActiveEffect = Boolean(celebrationAnimationFrame || celebrationParticles.length || celebrationLastBurstAt || celebrationLastFrameAt);
  if (!hadActiveEffect) return;
  if (celebrationAnimationFrame) {
    cancelAnimationFrame(celebrationAnimationFrame);
    celebrationAnimationFrame = null;
  }
  celebrationParticles = [];
  celebrationLastBurstAt = 0;
  celebrationLastFrameAt = 0;
  const canvas = document.querySelector("[data-celebration-canvas]");
  const ctx = canvas?.getContext("2d");
  if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
}

function renderRows(team) {
  const numbers = team === "red" ? [1, 3, 5, 7, 9] : [2, 4, 6, 8, 10];
  const showSelection = shouldShowBallSelection();
  return numbers.map((number) => {
    const ball = currentState.balls.find((item) => item.number === number);
    const selected = showSelection && currentState.selectedBall === number ? " selected" : "";
    const cells = [0, 1, 2, 3].map((step) => {
      const active = ball.step === step ? " active" : "";
      return `<td><span class="slot${active}"></span></td>`;
    }).join("");
    return `
      <tr class="${selected}">
        <th>${number}</th>
        ${cells}
        <td class="pillar-cell">${renderPillars(ball.pillarCount)}</td>
        <td class="score">${ball.score}</td>
      </tr>
    `;
  }).join("");
}

function setRenderedHtml(element, html) {
  if (!element || renderedHtml.get(element) === html) return false;
  renderedHtml.set(element, html);
  element.innerHTML = html;
  return true;
}

function setTextIfChanged(element, value) {
  if (!element) return false;
  const text = String(value ?? "");
  if (element.textContent === text) return false;
  element.textContent = text;
  return true;
}

function renderScoreboard() {
  if (!currentState) return;
  const boardBody = document.body;
  const redScore = Number(currentState.redTotal) || 0;
  const whiteScore = Number(currentState.whiteTotal) || 0;
  boardBody.classList.toggle("finish-summary-active", Boolean(currentState.matchFinished));
  boardBody.classList.toggle("finish-red-winner", Boolean(currentState.matchFinished && redScore > whiteScore));
  boardBody.classList.toggle("finish-white-winner", Boolean(currentState.matchFinished && whiteScore > redScore));
  boardBody.classList.toggle("finish-draw", Boolean(currentState.matchFinished && redScore === whiteScore));
  if (currentState.matchFinished) {
    startCelebrationEffect();
  } else {
    stopCelebrationEffect();
  }
  const title = document.querySelector("[data-title]");
  setTextIfChanged(title, currentState.title);
  title.classList.toggle("has-hangul", hasHangul(currentState.title));
  applyTitleColor(currentState.titleColor);
  applyTitleFontScale(currentState.titleFontScale);
  applyTeamNameScale(currentState.teamNameScale, currentState.teamNameAutoSize);
  applyTableMarkerScale(currentState.tableMarkerAutoSize, currentState.tableMarkerScale);
  setTeamName("[data-red-team]", currentState.redTeam);
  setTeamName("[data-white-team]", currentState.whiteTeam);
  const redTotal = document.querySelector("[data-red-total]");
  const whiteTotal = document.querySelector("[data-white-total]");
  if (redTotal) {
    setTextIfChanged(redTotal, currentState.redTotal);
    redTotal.closest(".team-total")?.classList.toggle("score-double-digit", redScore >= 10 && redScore < 100);
    redTotal.closest(".team-total")?.classList.toggle("score-triple-digit", redScore >= 100);
  }
  if (whiteTotal) {
    setTextIfChanged(whiteTotal, currentState.whiteTotal);
    whiteTotal.closest(".team-total")?.classList.toggle("score-double-digit", whiteScore >= 10 && whiteScore < 100);
    whiteTotal.closest(".team-total")?.classList.toggle("score-triple-digit", whiteScore >= 100);
  }
  setTextIfChanged(document.querySelector("[data-time]"), formatTime(currentState.remainingSeconds));
  const timer = document.querySelector("[data-scoreboard-timer]");
  if (timer) {
    timer.classList.toggle("is-running", currentState.running);
    timer.classList.toggle("is-waiting", !currentState.running && !currentState.timeExpired && !currentState.timerStarted);
    timer.classList.toggle("is-paused", !currentState.running && !currentState.timeExpired && currentState.timerStarted);
    timer.classList.toggle("is-expired", currentState.timeExpired);
  }
  setTextIfChanged(document.querySelector("[data-match]"), `第 ${currentState.matchNumber} 场`);
  setTextIfChanged(document.querySelector("[data-status]"), matchStatusText());
  const courtName = document.querySelector("[data-court-name]");
  setTextIfChanged(courtName, currentState.courtName || "红星门球场1");
  renderRecentLog();
  const redRowsChanged = setRenderedHtml(document.querySelector("[data-red-rows]"), renderRows("red"));
  const whiteRowsChanged = setRenderedHtml(document.querySelector("[data-white-rows]"), renderRows("white"));
  if (redRowsChanged || whiteRowsChanged) {
    requestAnimationFrame(() => syncTableMarkerAutoSize(currentState.tableMarkerAutoSize, currentState.tableMarkerScale));
  }
  renderCountdownOverlay();
}

function renderRecentLog(selector = "[data-recent-log]", limit = 3) {
  const log = document.querySelector(selector);
  if (!log) return;
  const entries = (currentState.history || [])
    .filter((entry) => entry.action !== "select")
    .slice(-limit)
    .reverse();
  if (!entries.length) {
    setRenderedHtml(log, `<div class="log-line"><span class="log-main"><span class="log-time">[${formatTime(currentState.remainingSeconds)}]</span> ${currentState.lastMessage}</span></div>`);
    return;
  }
  setRenderedHtml(log, entries.map((entry) => (
    `<div class="log-line"><span class="log-main"><span class="log-time">[${historyTime(entry)}]</span> ${entry.message}</span><span class="log-clock">${clockTime(entry)}</span></div>`
  )).join(""));
}

function renderRemote() {
  if (!currentState) return;
  const remoteLocked = remoteFinishPlaybackLocked || !remoteConnected || remoteActionPending;
  const remoteTitle = document.querySelector("[data-remote-title]");
  remoteTitle.textContent = currentState.title;
  remoteTitle.classList.toggle("has-hangul", hasHangul(currentState.title));
  const remoteTime = document.querySelector("[data-remote-time]");
  const remoteState = document.querySelector("[data-remote-state]");
  const remoteStatusTime = document.querySelector(".remote-status-time");
  if (remoteTime) remoteTime.textContent = formatTime(currentState.remainingSeconds);
  if (remoteState) remoteState.textContent = matchStatusText();
  if (remoteStatusTime) {
    remoteStatusTime.classList.toggle("is-running", currentState.running);
    remoteStatusTime.classList.toggle("is-waiting", !currentState.running && !currentState.timeExpired && !currentState.timerStarted);
    remoteStatusTime.classList.toggle("is-paused", !currentState.running && !currentState.timeExpired && currentState.timerStarted);
    remoteStatusTime.classList.toggle("is-expired", currentState.timeExpired);
  }
  const timerAction = document.querySelector("[data-action='toggle_timer']");
  if (timerAction) {
    timerAction.textContent = currentState.matchFinished ? "下一场" : (currentState.running ? "暂停" : (currentState.timerStarted && !currentState.timeExpired ? "继续" : "开始"));
    timerAction.disabled = remoteLocked || (currentState.timeExpired && !currentState.running && !currentState.matchFinished);
    timerAction.classList.toggle("disabled", remoteLocked || (currentState.timeExpired && !currentState.running && !currentState.matchFinished));
  }
  const countdownAction = document.querySelector("[data-action='ten-second-countdown']");
  if (countdownAction) {
    countdownAction.textContent = tenSecondCountdownActive ? "⏰ 停止倒计时" : "⏰ 10秒倒计时";
  }
  const musicAction = document.querySelector("[data-action='toggle_music']");
  if (musicAction) {
    const musicReady = Boolean(currentState.musicEnabled && currentState.selectedMusicTrack);
    if (!musicAction.querySelector(".music-note")) musicAction.innerHTML = '<span class="music-note">♪</span>';
    musicAction.title = currentState.musicPlaying ? "暂停音乐" : "播放音乐";
    musicAction.setAttribute("aria-label", currentState.musicPlaying ? "暂停音乐" : "播放音乐");
    musicAction.disabled = remoteLocked || !musicReady;
    musicAction.classList.toggle("disabled", remoteLocked || !musicReady);
    musicAction.classList.toggle("playing", Boolean(currentState.musicPlaying));
  }
  setTeamName("[data-remote-status-red-team]", currentState.redTeam);
  setTeamName("[data-remote-status-white-team]", currentState.whiteTeam);
  document.querySelector("[data-remote-red-total]").textContent = currentState.redTotal;
  document.querySelector("[data-remote-white-total]").textContent = currentState.whiteTotal;
  document.querySelector(".remote-total-scoreline")?.classList.toggle("red-double-digit", Number(currentState.redTotal) >= 10);
  const selectedBall = remoteConnected && shouldShowBallSelection() ? currentState.selectedBall : null;
  const selection = document.querySelector("[data-remote-selection]");
  selection.textContent = selectedBall ? `已选 ${selectedBall} 号球` : (remoteConnected ? "请先点球号" : "正在等记分牌连接");
  document.querySelectorAll("[data-ball]").forEach((button) => {
    const number = Number(button.dataset.ball);
    const ball = currentState.balls.find((item) => item.number === number);
    button.disabled = remoteLocked;
    button.classList.toggle("active", number === selectedBall);
    button.setAttribute("aria-pressed", String(number === selectedBall));
    const badge = button.querySelector(".ball-score-badge");
    if (badge && ball) badge.textContent = String(ball.score);
  });
  document.querySelectorAll("[data-remote] .remote-actions button, [data-remote] .music-action").forEach((button) => {
    const action = button.dataset.action;
    const isScoreAction = action === "advance" || action === "undo";
    button.disabled = remoteLocked || (isScoreAction && (!selectedBall || currentState.matchFinished))
      || (action === "toggle_music" && !(currentState.musicEnabled && currentState.selectedMusicTrack));
    if (isScoreAction) {
      const label = action === "advance" ? "得分" : "撤销";
      button.textContent = selectedBall ? `${selectedBall} 号球${label}` : label;
    }
    button.classList.toggle("remote-finish-locked", remoteFinishPlaybackLocked);
  });
  document.querySelectorAll("[data-remote] .results-link").forEach((link) => {
    link.classList.toggle("remote-finish-locked", remoteFinishPlaybackLocked);
    link.setAttribute("aria-disabled", String(remoteFinishPlaybackLocked));
  });
  renderRecentLog("[data-remote-recent-log]", 6);
  renderCountdownOverlay();
}

function historyKey(entry) {
  if (!entry) return "";
  if (entry.id) return String(entry.id);
  return `${entry.time || ""}|${entry.remainingSeconds ?? ""}|${entry.action || ""}|${entry.message || ""}`;
}

function historyEntryAgeSeconds(entry) {
  const timestamp = Number.parseFloat(entry?.id || "");
  if (Number.isFinite(timestamp)) {
    const serverTime = Number(currentState?.serverTime);
    const nowSeconds = Number.isFinite(serverTime) ? serverTime : Date.now() / 1000;
    return nowSeconds - timestamp;
  }
  return Infinity;
}

function isFreshTimerWarning(entry) {
  return historyEntryAgeSeconds(entry) <= 8;
}

function shouldShowBallSelection() {
  const selectedAt = currentState?.selectedBallAt;
  return Number.isFinite(selectedAt) && estimatedServerTime() - selectedAt <= 30;
}

function clearCountdownOverlay() {
  const overlay = document.querySelector("[data-countdown-overlay]");
  const number = document.querySelector("[data-countdown-number]");
  overlay?.classList.remove("show");
  number?.classList.remove("tick");
  if (number) number.textContent = "";
  lastRenderedCountdownDigit = null;
}

function estimatedServerTime() {
  const serverTime = Number(currentState?.serverTime);
  if (!Number.isFinite(serverTime)) return NaN;
  if (!currentStateReceivedAt) return serverTime;
  return serverTime + ((Date.now() - currentStateReceivedAt) / 1000);
}

function hasActiveCountdownOverlay() {
  const countdownId = currentState?.tenSecondCountdownId || "";
  const startedAt = Number(currentState?.tenSecondCountdownStartedAt);
  const serverTime = estimatedServerTime();
  if (!countdownId || !Number.isFinite(startedAt) || !Number.isFinite(serverTime)) return false;
  const elapsed = serverTime - startedAt;
  return elapsed >= 0 && elapsed < 10;
}

function stopCountdownOverlayTicker() {
  if (!countdownOverlayTimer) return;
  window.clearInterval(countdownOverlayTimer);
  countdownOverlayTimer = null;
}

function syncCountdownOverlayTicker() {
  if (!hasActiveCountdownOverlay()) {
    stopCountdownOverlayTicker();
    return;
  }
  if (countdownOverlayTimer) return;
  countdownOverlayTimer = window.setInterval(() => {
    renderCountdownOverlay();
    if (!hasActiveCountdownOverlay()) stopCountdownOverlayTicker();
  }, 100);
}

function renderCountdownOverlay() {
  const overlay = document.querySelector("[data-countdown-overlay]");
  const number = document.querySelector("[data-countdown-number]");
  if (!overlay || !number) return;
  const countdownId = currentState?.tenSecondCountdownId || "";
  const startedAt = Number(currentState?.tenSecondCountdownStartedAt);
  const serverTime = estimatedServerTime();
  if (!countdownId || !Number.isFinite(startedAt) || !Number.isFinite(serverTime)) {
    clearCountdownOverlay();
    return;
  }

  const elapsed = serverTime - startedAt;
  const digit = 10 - Math.floor(Math.max(0, elapsed));
  if (elapsed < 0 || elapsed >= 10 || digit < 1) {
    clearCountdownOverlay();
    return;
  }

  overlay.classList.add("show");
  if (countdownId !== lastRenderedCountdownId || digit !== lastRenderedCountdownDigit) {
    lastRenderedCountdownId = countdownId;
    lastRenderedCountdownDigit = digit;
    number.classList.remove("tick");
    number.textContent = String(digit);
    void number.offsetWidth;
    number.classList.add("tick");
  }
}

function latestSpeakableHistoryEntry() {
  const scoreboard = Boolean(document.querySelector("[data-scoreboard]"));
  const speakableActions = scoreboard
    ? new Set([
      "select",
      "advance",
      "undo",
      "selection_required",
      "toggle_timer",
      "next_match",
      "timer_warning",
      "time_expired",
    ])
    : new Set(["timer_warning", "time_expired"]);
  return [...(currentState?.history || [])].reverse().find((entry) => speakableActions.has(entry.action));
}

function autoSpeakServerEvents() {
  const latest = latestSpeakableHistoryEntry();
  const key = historyKey(latest);
  if (!speechHistoryInitialized) {
    speechHistoryInitialized = true;
    lastSpokenHistoryKey = key;
    return;
  }
  if (latest && key && key !== lastSpokenHistoryKey) {
    lastSpokenHistoryKey = key;
    if (latest.action === "time_expired") {
      playFinishSummary(currentState);
    } else if (latest.action === "timer_warning") {
      if (isFreshTimerWarning(latest)) {
        speakWithAlert(latest.message);
      }
    } else if (latest.action === "toggle_timer") {
      if (latest.message === "比赛开始") {
        cancelReadySpeech();
        playPromptAudio(getAlertPromptAudio(), "Alert prompt")
          .then(() => matchStartItems(currentState))
          .then((items) => playVoiceItems(items));
      } else {
        speakWithPromptForText(latest.message);
      }
    } else if (latest.action === "next_match") {
      scheduleReadySpeech();
    } else if (latest.action === "select") {
      speak(latest.message);
    } else {
      speakWithPromptForText(latest.message);
    }
  }
}

function cancelReadySpeech() {
  if (!readySpeechTimer) return;
  window.clearTimeout(readySpeechTimer);
  readySpeechTimer = null;
}

function scheduleReadySpeech() {
  cancelReadySpeech();
  readySpeechTimer = window.setTimeout(() => {
    readySpeechTimer = null;
    if (currentState?.running || currentState?.timerStarted) return;
    speak("等待开始");
  }, READY_SPEECH_DELAY_MS);
}

function renderSettings() {
  if (!currentState || !remoteSettingsDialogOpen || !settingsToken) return;
  renderSettingsStatus();
  loadMusicTracks();
  const forms = document.querySelectorAll("[data-settings-form]");
  forms.forEach((form) => enhanceSettingsForm(form));
  if (!settingsHydrated) {
    forms.forEach((form) => {
    if (form.durationMinutes) form.durationMinutes.value = Math.round(currentState.durationSeconds / 60);
    if (form.voiceProfile) form.voiceProfile.value = currentState.voiceProfile || "female";
    if (form.voicePlaybackRate) form.voicePlaybackRate.value = Number(currentState.voicePlaybackRate || DEFAULT_GAMEPLAY_PLAYBACK_RATE).toFixed(1);
    if (form.systemVolumePercent) form.systemVolumePercent.value = normalizeSystemVolumePercent(currentState.systemVolumePercent);
    if (form.audioOutputMode) form.audioOutputMode.value = currentState.audioOutputMode || "auto";
    if (form.titleColor) form.titleColor.value = normalizeHexColor(currentState.titleColor);
    if (form.titleFontScale) form.titleFontScale.value = normalizeTitleFontScale(currentState.titleFontScale).toFixed(2);
    if (form.teamNameAutoSize) form.teamNameAutoSize.checked = currentState.teamNameAutoSize !== false;
    if (form.teamNameScale) form.teamNameScale.value = normalizeTeamNameScale(currentState.teamNameScale).toFixed(2);
    if (form.tableMarkerAutoSize) form.tableMarkerAutoSize.checked = currentState.tableMarkerAutoSize !== false;
    if (form.tableMarkerScale) form.tableMarkerScale.value = normalizeTableMarkerScale(currentState.tableMarkerScale).toFixed(2);
    syncMusicModeRadios(form);
    updateVoicePlaybackRateOutput(form);
    updateSystemVolumeOutput(form);
    updateTitleFontScaleOutput(form);
    updateTeamNameScaleOutput(form);
    updateTeamNameControls(form);
    updateTableMarkerScaleOutput(form);
    updateTableMarkerControls(form);
    if (form.weatherLocation) form.weatherLocation.value = currentState.weatherLocation || "";
    if (form.weatherLatitude) form.weatherLatitude.value = currentState.weatherLatitude ?? "";
    if (form.weatherLongitude) form.weatherLongitude.value = currentState.weatherLongitude ?? "";
    if (form.allowScoringWhenPaused) form.allowScoringWhenPaused.checked = currentState.allowScoringWhenPaused;
    });
    renderMusicSettings({ hydrate: true });
  }
  const appearanceForm = document.querySelector("[data-settings-panel='general'] [data-settings-form]");
  if (appearancePreviewDirty && appearanceForm) {
    applyTitleColor(appearanceForm.titleColor?.value);
    applyTitleFontScale(appearanceForm.titleFontScale?.value);
    applyTeamNameScale(appearanceForm.teamNameScale?.value, appearanceForm.teamNameAutoSize?.checked);
    applyTableMarkerScale(appearanceForm.tableMarkerAutoSize?.checked, appearanceForm.tableMarkerScale?.value);
  } else {
    applyTitleColor(currentState.titleColor);
    applyTitleFontScale(currentState.titleFontScale);
    applyTeamNameScale(currentState.teamNameScale, currentState.teamNameAutoSize);
    applyTableMarkerScale(currentState.tableMarkerAutoSize, currentState.tableMarkerScale);
  }
  renderNetworkSettings();
  if (!settingsHydrated) renderRfSettings({ captureDrafts: false });
  settingsHydrated = true;
  updateMusicOutput(musicSettingsForm());
}

function setFirstTextNode(element, text) {
  if (!element) return;
  const node = Array.from(element.childNodes).find((item) => item.nodeType === Node.TEXT_NODE && item.textContent.trim());
  if (node) {
    node.textContent = text;
  } else {
    element.insertBefore(document.createTextNode(text), element.firstChild);
  }
}

function enhanceSettingsForm(form) {
  if (!form || form.dataset.compactEnhanced === "1") return;
  form.dataset.compactEnhanced = "1";
  form.querySelectorAll("label").forEach((label) => label.classList.add("settings-field"));
  [
    "durationMinutes",
    "voiceProfile",
    "voicePlaybackRate",
    "systemVolumePercent",
    "audioOutputMode",
    "weatherLocation",
    "finishPassword",
    "settingsPassword",
    "courtName",
    "hotspotSsid",
    "hotspotPassword",
  ].forEach((name) => {
    const label = form.querySelector(`[name='${name}']`)?.closest("label");
    label?.classList.add("settings-row");
  });
  ["voicePlaybackRate", "systemVolumePercent"].forEach((name) => {
    form.querySelector(`[name='${name}']`)?.closest("label")?.classList.add("range-row");
  });
  enhanceTeamAndMarkerControls(form);
  enhanceMusicModeControl(form);
  enhanceNetworkForm(form);
}

function enhanceTeamAndMarkerControls(form) {
  const teamLabel = form.teamNameScale?.closest("label");
  const markerLabel = form.tableMarkerScale?.closest("label");
  if (!teamLabel || !markerLabel || teamLabel.dataset.sizeEnhanced === "1") return;
  const titleGroup = teamLabel.closest(".title-style-control");
  const wrapper = document.createElement("div");
  wrapper.className = "compact-settings-grid size-settings-grid";
  titleGroup?.after(wrapper);
  [teamLabel, markerLabel].forEach((label) => {
    label.classList.add("size-setting-card");
    Array.from(label.childNodes).forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE && node.textContent.trim()) node.remove();
    });
    const title = document.createElement("span");
    title.className = "size-setting-title";
    title.textContent = label === teamLabel ? "队名大小" : "球号/球标大小";
    label.insertBefore(title, label.firstChild);
    label.querySelector(".stepper-control")?.classList.add("compact-stepper");
    wrapper.appendChild(label);
  });
  const teamAuto = document.createElement("span");
  teamAuto.className = "check compact-check";
  teamAuto.innerHTML = '<input name="teamNameAutoSize" type="checkbox">自动';
  teamLabel.insertBefore(teamAuto, teamLabel.querySelector(".stepper-control"));
  const markerAutoLabel = form.tableMarkerAutoSize?.closest("label");
  if (markerAutoLabel && form.tableMarkerAutoSize) {
    const markerAuto = document.createElement("span");
    markerAuto.className = "check compact-check";
    markerAuto.appendChild(form.tableMarkerAutoSize);
    markerAuto.appendChild(document.createTextNode("自动"));
    markerLabel.insertBefore(markerAuto, markerLabel.querySelector(".stepper-control"));
    markerAutoLabel.remove();
  }
  teamLabel.dataset.sizeEnhanced = "1";
}

function enhanceMusicModeControl(form) {
  const select = form.querySelector("select[name='musicMode']");
  if (!select || select.dataset.radioEnhanced === "1") return;
  select.dataset.radioEnhanced = "1";
  select.classList.add("visually-hidden-control");
  const group = document.createElement("div");
  group.className = "segmented-radio music-mode-radio";
  [
    ["random", "随机播放"],
    ["sequence", "顺序播放"],
    ["loop", "单曲循环"],
  ].forEach(([value, label]) => {
    const item = document.createElement("label");
    item.innerHTML = `<input type="radio" name="musicModeChoice" value="${value}" data-music-mode-choice><span>${label}</span>`;
    group.appendChild(item);
  });
  select.after(group);
  group.addEventListener("change", (event) => {
    const input = event.target.closest("[data-music-mode-choice]");
    if (!input) return;
    select.value = input.value;
    previewMusicSettings(form);
  });
}

function syncMusicModeRadios(form) {
  const select = form?.querySelector?.("select[name='musicMode']");
  if (!select) return;
  form.querySelectorAll("[data-music-mode-choice]").forEach((input) => {
    input.checked = input.value === select.value;
  });
}

function enhanceNetworkForm(form) {
  if (!form.matches("[data-network-settings-form]")) return;
  setFirstTextNode(form.courtName?.closest("label"), "球场名称");
  setFirstTextNode(form.hotspotSsid?.closest("label"), "热点名称");
  setFirstTextNode(form.hotspotPassword?.closest("label"), "热点密码");
  const bootLabel = form.showBootWifiInfo?.closest("label");
  bootLabel?.classList.add("check", "compact-check");
  bootLabel?.querySelector("span") && (bootLabel.querySelector("span").textContent = "开机显示 WiFi 信息");
  const resetButton = form.querySelector("[data-action='reset-hotspot-defaults']");
  if (resetButton) resetButton.textContent = "恢复默认";
  form.querySelector("button[type='submit']") && (form.querySelector("button[type='submit']").textContent = "保存");
  form.classList.add("network-settings-form");
  document.querySelector("[data-action='scan-wifi']") && (document.querySelector("[data-action='scan-wifi']").textContent = "刷新");
  document.querySelector("[data-action='connect-wifi']") && (document.querySelector("[data-action='connect-wifi']").textContent = "连接");
}

function renderNetworkSettings() {
  const form = document.querySelector("[data-network-settings-form]");
  if (!form || !currentState || settingsHydrated) return;
  enhanceNetworkForm(form);
  form.courtName.value = currentState.courtName || "红星门球场1";
  if (form.hotspotSsid) form.hotspotSsid.value = currentState.hotspotSsid || DEFAULT_HOTSPOT_SSID;
  form.hotspotPassword.value = settingsConfig.hotspotPassword || "";
  if (form.showBootWifiInfo) form.showBootWifiInfo.checked = currentState.showBootWifiInfo !== false;
}

const renderedKeyBindings = new WeakMap();
function renderKeyBindings() {
  if (!remoteSettingsDialogOpen) return;
  const key = JSON.stringify([currentState?.keyBindings, keyCaptureAction]);
  document.querySelectorAll("[data-key-binding-list]").forEach((list) => {
    if (renderedKeyBindings.get(list) === key) return;
    renderedKeyBindings.set(list, key);
    list.replaceChildren();
    keyboardBindableActions.forEach((spec) => {
      const row = document.createElement("div");
      row.className = "key-binding-row";

      const name = document.createElement("span");
      name.className = "key-binding-name";
      name.innerHTML = renderRfActionVisual(spec);

      const button = document.createElement("button");
      button.type = "button";
      button.className = "key-binding-button";
      button.dataset.action = "capture-key-binding";
      button.dataset.bindingAction = spec.id;
      const binding = bindingForSpec(spec);
      button.textContent = keyCaptureAction === spec.id ? "请按键..." : (binding.label || binding.code || binding.key || "未设置");

      row.append(name, button);
      list.appendChild(row);
    });
  });
}

function switchSettingsTab(tabName) {
  document.querySelectorAll("[data-settings-tab]").forEach((button) => {
    button.classList.toggle("active", button.dataset.settingsTab === tabName);
  });
  document.querySelectorAll("[data-settings-panel]").forEach((panel) => {
    panel.classList.toggle("active", panel.dataset.settingsPanel === tabName);
  });
  if (tabName === "network") loadNetworkStatus();
  if (tabName === "music") loadMusicTracks({ force: true });
  if (tabName === "rf") renderRfSettings();
}

function setNetworkResult(text, isError = false, selector = "[data-network-result]") {
  const element = document.querySelector(selector);
  if (!element) return;
  element.textContent = text;
  element.classList.toggle("error", isError);
}

function renderNetworkStatus(status) {
  const box = document.querySelector("[data-network-status]");
  if (!box) return;
  const local = (status.localAddresses || []).map((address) => `http://${address}:8000`).join(" / ") || "未检测到";
  const fallback = status.fallbackAddress || "等待热点 IP";
  box.innerHTML = `
    <div><strong>球场：</strong>${escapeHtml(status.courtName || "红星门球场1")}</div>
    <div><strong>已保存热点配置：</strong>${escapeHtml(status.hotspotSsid || DEFAULT_HOTSPOT_SSID)} / ${escapeHtml(settingsConfig.hotspotPassword || "")}</div>
    <div><strong>热点地址检测：</strong>${escapeHtml(status.hotspotIp || "尚未检测到热点 IP")}</div>
    <div><strong>推荐入口：</strong>${escapeHtml(status.hotspotAddress || "http://gateball.local")} / ${escapeHtml(status.secondaryHotspotAddress || "http://menqiu.local")}</div>
    <div><strong>备用地址：</strong>${escapeHtml(fallback)}</div>
    <div><strong>本机地址：</strong>${escapeHtml(local)}</div>
    <div><strong>外部 WiFi：</strong>${escapeHtml(status.activeWifi || "未连接")}</div>
    <div><strong>互联网：</strong>${status.internetOk ? "可用" : "不可用"}</div>
    <div><strong>系统网络配置：</strong>${status.supported ? "可用" : "仅树莓派/Linux nmcli 可用"}</div>
  `;
}

async function loadNetworkStatus() {
  if (!document.querySelector("[data-network-status]")) return;
  try {
    const status = await withTimeout(api.networkStatus(), 8000, "网络状态读取超时");
    lastNetworkStatus = status;
    if (status.ok === false) {
      setNetworkResult(status.message || "网络状态读取失败", true);
    } else {
      renderNetworkStatus(status);
    }
    networkStatusLoaded = true;
  } catch (error) {
    setNetworkResult("网络状态读取失败", true);
  }
}

function signalLabel(signal) {
  const value = Number(signal) || 0;
  if (value >= 75) return "强";
  if (value >= 45) return "中";
  return "弱";
}

function updateVoicePlaybackRateOutput(form) {
  const input = form?.voicePlaybackRate;
  const output = form?.querySelector?.("[data-voice-playback-rate-output]");
  if (!input || !output) return;
  const rate = Number(input.value || DEFAULT_GAMEPLAY_PLAYBACK_RATE);
  output.textContent = `${(Number.isFinite(rate) ? rate : DEFAULT_GAMEPLAY_PLAYBACK_RATE).toFixed(1)}x`;
}

function updateSystemVolumeOutput(form) {
  const input = form?.systemVolumePercent;
  const output = form?.querySelector?.("[data-system-volume-output]");
  if (!input || !output) return;
  output.textContent = `${normalizeSystemVolumePercent(input.value)}%`;
}

function previewSystemVolume(form) {
  if (!form?.systemVolumePercent) return;
  const volume = normalizeSystemVolumePercent(form.systemVolumePercent.value);
  form.systemVolumePercent.value = volume;
  updateSystemVolumeOutput(form);
}

function stepSystemVolume(form, delta) {
  if (!form?.systemVolumePercent) return;
  const next = normalizeSystemVolumePercent(Number(form.systemVolumePercent.value) + delta);
  form.systemVolumePercent.value = next;
  previewSystemVolume(form);
}

function normalizeMusicVolumePercent(value) {
  const volume = Number(value);
  if (!Number.isFinite(volume)) return 35;
  return Math.min(100, Math.max(0, Math.round(volume)));
}

function normalizeMusicDuckPercent(value) {
  const volume = Number(value);
  if (!Number.isFinite(volume)) return 30;
  return Math.min(80, Math.max(10, Math.round(volume)));
}

function musicBaseVolumeMultiplier() {
  return normalizeMusicVolumePercent(currentState?.musicVolumePercent) / 100;
}

function musicEffectiveVolume() {
  let volume = musicBaseVolumeMultiplier();
  const serverDuckUntil = Number(currentState?.musicDuckingUntil || 0);
  const serverDucking = serverDuckUntil > serverNowSeconds();
  if ((musicDuckDepth > 0 || serverDucking) && currentState?.musicDuckDuringSpeech !== false) {
    volume *= normalizeMusicDuckPercent(currentState?.musicDuckPercent) / 100;
  }
  return Math.min(1, Math.max(0, volume));
}

function applyMusicVolume() {
  if (musicAudio) musicAudio.volume = musicEffectiveVolume();
}

function selectedMusicTrack() {
  const trackId = currentState?.selectedMusicTrack || "";
  if (!trackId) return null;
  const listed = musicTracks.find((track) => track.id === trackId);
  if (listed) return listed;
  // A song can be copied to the device after the kiosk loaded its catalog.
  // The server still validates this URL; playback need not wait for a page reload.
  const relativeName = trackId.includes(":") ? trackId.slice(trackId.indexOf(":") + 1) : trackId;
  return {
    id: trackId,
    name: relativeName,
    fileName: relativeName.split("/").pop(),
    url: `/api/music/file?id=${encodeURIComponent(trackId)}`,
  };
}

function musicItemForId(itemId) {
  return musicItems.find((item) => item.id === itemId) || null;
}

function musicTrackIdFromForm(form) {
  // A directory ID must stay a directory ID so the server can keep its playlist scope.
  const itemId = form?.selectedMusicTrack?.value || "";
  return musicItemForId(itemId) ? itemId : "";
}

function musicTestTrackFromForm(form) {
  const item = musicItemForId(musicTrackIdFromForm(form));
  if (!item) return null;
  if (item.type === "track") return musicTracks.find((track) => track.id === item.id) || null;
  if (item.type !== "directory") return null;
  const marker = item.id.match(/^dir:([^:]+):(.+)$/);
  if (!marker) return null;
  const source = marker[1];
  const relative = marker[2] === "." ? "" : `${marker[2].replace(/\/+$/, "")}/`;
  return musicTracks.find((track) => {
    if (!track.id.startsWith(`${source}:`)) return false;
    return !relative || track.name?.startsWith(relative);
  }) || null;
}

function musicSettingsForm() {
  return document.querySelector(".music-settings-form");
}

function getMusicAudio() {
  if (!musicAudio) {
    musicAudio = new Audio();
    musicAudio.preload = "auto";
    musicAudio.addEventListener("ended", handleMusicEnded);
    musicAudio.addEventListener("pause", () => {
      stopMusicProgressTimer();
      sendMusicProgress();
    });
    musicAudio.addEventListener("error", () => {
      musicPlaybackBlockedTrackId = lastMusicTrackId;
      musicPendingStartKey = "";
      stopMusicProgressTimer();
      loadMusicTracks({ force: true });
    });
  }
  applyMusicVolume();
  return musicAudio;
}

function beginSpeechAudio() {
  if (musicDuckingUpdateTimer) {
    window.clearTimeout(musicDuckingUpdateTimer);
    musicDuckingUpdateTimer = null;
  }
  musicDuckDepth += 1;
  applyMusicVolume();
  sendAction({ action: "set_music_ducking", active: true, durationMs: 8000 }, false, { noApply: true }).catch(() => {});
}

function endSpeechAudio() {
  window.setTimeout(() => {
    musicDuckDepth = Math.max(0, musicDuckDepth - 1);
    applyMusicVolume();
    if (musicDuckDepth <= 0) {
      if (musicDuckingUpdateTimer) window.clearTimeout(musicDuckingUpdateTimer);
      musicDuckingUpdateTimer = window.setTimeout(() => {
        sendAction({ action: "set_music_ducking", active: false }, false, { noApply: true }).catch(() => {});
      }, 80);
    }
  }, MUSIC_DUCK_RELEASE_MS);
}

function loadMusicTracks({ force = false } = {}) {
  if (musicTracksRequest) return musicTracksRequest;
  if (musicTracksLoaded && !force) return Promise.resolve();
  musicTracksRequest = (async () => {
    try {
      const result = await api.musicTracks();
      if (result.ok === false) throw new Error(result.message || "音乐列表读取失败");
      musicTracks = Array.isArray(result.tracks) ? result.tracks : [];
      musicItems = Array.isArray(result.items)
        ? result.items
        : musicTracks.map((track) => ({ ...track, type: "track" }));
      musicTracksLoaded = true;
      if (musicTestPlaying && !musicTracks.some((track) => track.id === musicTestTrackId)) stopMusicTest();
      renderMusicSettings({ hydrate: false });
      syncMusicPlayback();
    } catch (error) {
      console.warn("Music list refresh failed", error);
      if (!musicTracksLoaded) { musicTracks = []; musicItems = []; }
    } finally {
      musicTracksRequest = null;
    }
  })();
  return musicTracksRequest;
}

function renderMusicSettings({ hydrate = !settingsHydrated } = {}) {
  if (!currentState) return;
  document.querySelectorAll("[data-settings-form]").forEach((form) => {
    if (!form.selectedMusicTrack && !form.musicEnabled) return;
    if (hydrate && form.musicEnabled) form.musicEnabled.checked = Boolean(currentState.musicEnabled);
    if (form.selectedMusicTrack) {
      form.selectedMusicTrack.replaceChildren();
      const emptyOption = document.createElement("option");
      emptyOption.value = "";
      emptyOption.textContent = musicItems.length ? "请选择音乐或目录" : "未找到音乐文件";
      form.selectedMusicTrack.appendChild(emptyOption);
      musicItems.forEach((item) => {
        const option = document.createElement("option");
        option.value = item.id;
        const sourceText = item.source === "external" ? "外部" : "项目";
        option.textContent = item.type === "directory"
          ? `📁 ${item.name}/ (${sourceText})`
          : `♪ ${item.name || item.displayName || item.fileName} (${sourceText})`;
        form.selectedMusicTrack.appendChild(option);
      });
      form.selectedMusicTrack.value = musicSelectedItemDraft ?? currentState.selectedMusicItem ?? currentState.selectedMusicTrack ?? "";
    }
    if (hydrate && form.musicMode) form.musicMode.value = currentState.musicMode || "random";
    syncMusicModeRadios(form);
    if (hydrate && form.musicVolumePercent) form.musicVolumePercent.value = normalizeMusicVolumePercent(currentState.musicVolumePercent);
    if (hydrate && form.musicAutoPlayDuringMatch) form.musicAutoPlayDuringMatch.checked = currentState.musicAutoPlayDuringMatch !== false;
    if (hydrate && form.musicStopWhenMatchEnds) form.musicStopWhenMatchEnds.checked = Boolean(currentState.musicStopWhenMatchEnds);
    if (hydrate && form.musicDuckDuringSpeech) form.musicDuckDuringSpeech.checked = currentState.musicDuckDuringSpeech !== false;
    if (hydrate && form.musicDuckPercent) form.musicDuckPercent.value = normalizeMusicDuckPercent(currentState.musicDuckPercent);
    updateMusicOutput(form);
    });
}

function updateMusicOutput(form) {
  const volumeOutput = form?.querySelector?.("[data-music-volume-output]");
  if (volumeOutput) volumeOutput.textContent = `${normalizeMusicVolumePercent(form.musicVolumePercent?.value)}%`;
  const duckOutput = form?.querySelector?.("[data-music-duck-output]");
  if (duckOutput) duckOutput.textContent = `${normalizeMusicDuckPercent(form.musicDuckPercent?.value)}%`;
  const testButton = form?.querySelector?.("[data-action='test-music']");
  if (testButton) {
    testButton.textContent = musicTestPlaying && musicTestAudio ? "停止本机试听" : "本机试听";
    testButton.disabled = !musicTestPlaying && !musicTestTrackFromForm(form);
  }
  const currentTrackOutput = form?.querySelector?.("[data-current-music-track]");
  if (currentTrackOutput) {
    const track = selectedMusicTrack();
    const seconds = Math.max(0, Math.floor(Number(currentState?.musicPositionSeconds) || 0));
    const position = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    currentTrackOutput.textContent = track ? `当前曲目：${track.name || track.fileName}（续播位置 ${position}）` : "当前未选定曲目";
  }
  const deleteButton = form?.querySelector?.("[data-action='delete-music-item']");
  if (deleteButton) {
    const item = musicItemForId(form.selectedMusicTrack?.value || "");
    const canDelete = Boolean(item && item.deletable !== false);
    deleteButton.disabled = !canDelete;
    deleteButton.title = item
      ? (canDelete ? `删除当前${item.type === "directory" ? "目录" : "音乐"}` : "根音乐目录不能删除")
      : "请先选择音乐或目录";
  }
}

function previewMusicSettings(form) {
  if (!form) return;
  updateMusicOutput(form);
  if (musicTestAudio) musicTestAudio.volume = normalizeMusicVolumePercent(form.musicVolumePercent?.value) / 100;
}

function stopMusicProgressTimer() {
  if (musicProgressTimer) window.clearInterval(musicProgressTimer);
  musicProgressTimer = null;
}

function startMusicProgressTimer() {
  if (musicProgressTimer || !document.querySelector("[data-scoreboard]")) return;
  musicProgressTimer = window.setInterval(() => { sendMusicProgress(); }, 25000);
}

function musicProgressPayload() {
  if (!document.querySelector("[data-scoreboard]") || !musicAudio || musicAudio.ended || musicTrackEndInFlight || musicPendingStartKey) return null;
  if (!lastMusicTrackId || lastMusicTrackId !== currentState?.selectedMusicTrack) return null;
  if (lastMusicPlaybackEpoch !== (Number(currentState?.musicPlaybackEpoch) || 0)) return null;
  const positionSeconds = Number(musicAudio.currentTime);
  if (!Number.isFinite(positionSeconds) || positionSeconds < 0) return null;
  return {
    action: "music_progress",
    trackId: lastMusicTrackId,
    musicPlaybackEpoch: lastMusicPlaybackEpoch,
    positionSeconds,
  };
}

function sendMusicProgress({ keepalive = false } = {}) {
  const payload = musicProgressPayload();
  if (!payload) return musicProgressTask;
  if (keepalive) {
    fetch("/api/action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {});
    return musicProgressTask;
  }
  musicProgressTask = musicProgressTask.catch(() => {})
    .then(() => withTimeout(api.action(payload), 5000, "音乐进度保存超时"))
    .catch((error) => { console.warn("Music progress save failed", error); });
  return musicProgressTask;
}

function stopMusicPlayback({ reset = false } = {}) {
  musicPendingStartKey = "";
  stopMusicProgressTimer();
  if (!musicAudio) return;
  if (!musicAudio.paused) musicAudio.pause();
  if (reset) {
    musicAudio.removeAttribute("src");
    musicAudio.load();
    lastMusicTrackId = "";
    lastMusicPlaybackEpoch = 0;
    lastMusicItemForAudio = "";
    lastMusicModeForAudio = "";
  }
}

function playMusicAudio(audio, trackId) {
  if (!currentState?.musicPlaying || currentState.selectedMusicTrack !== trackId) return;
  let playResult;
  try {
    playResult = audio.play();
  } catch (error) {
    musicPlaybackBlockedTrackId = trackId;
    console.warn("Music playback failed", error);
    showScoreboardSoundPrompt();
    return;
  }
  const started = () => {
    if (!audio.paused) startMusicProgressTimer();
  };
  if (playResult?.then) {
    playResult.then(started).catch((error) => {
      musicPlaybackBlockedTrackId = trackId;
      stopMusicProgressTimer();
      console.warn("Music playback failed", error);
      showScoreboardSoundPrompt();
    });
  } else {
    started();
  }
}

function startMusicPlayback(track = selectedMusicTrack()) {
  if (!document.querySelector("[data-scoreboard]")) return;
  if (!currentState?.musicEnabled || !currentState.musicPlaying || !track) {
    stopMusicPlayback();
    return;
  }
  const audio = getMusicAudio();
  const epoch = Number(currentState.musicPlaybackEpoch) || 0;
  const sourceKey = `${track.id}:${epoch}`;
  const sourceUrl = new URL(track.url, window.location.href).href;
  audio.loop = false;
  applyMusicVolume();
  if (musicPendingStartKey === sourceKey) return;
  const modeOnlyEpochChange = lastMusicTrackId === track.id
    && lastMusicPlaybackEpoch !== epoch
    && !musicPendingStartKey
    && audio.src === sourceUrl
    && !audio.ended
    && lastMusicItemForAudio === (currentState.selectedMusicItem || "")
    && lastMusicModeForAudio !== currentState.musicMode;
  if (modeOnlyEpochChange) {
    lastMusicPlaybackEpoch = epoch;
    lastMusicModeForAudio = currentState.musicMode;
    if (!audio.paused) startMusicProgressTimer();
    else playMusicAudio(audio, track.id);
    return;
  }
  if (lastMusicTrackId !== track.id || lastMusicPlaybackEpoch !== epoch || audio.src !== sourceUrl) {
    stopMusicProgressTimer();
    if (!audio.paused) audio.pause();
    lastMusicTrackId = track.id;
    lastMusicPlaybackEpoch = epoch;
    lastMusicItemForAudio = currentState.selectedMusicItem || "";
    lastMusicModeForAudio = currentState.musicMode || "";
    musicPlaybackBlockedTrackId = "";
    musicPendingStartKey = sourceKey;
    audio.src = track.url;
    const resumeAt = Math.max(0, Number(currentState.musicPositionSeconds) || 0);
    const onMetadata = () => {
      audio.removeEventListener("loadedmetadata", onMetadata);
      if (musicPendingStartKey !== sourceKey) return;
      musicPendingStartKey = "";
      if (!currentState?.musicPlaying || currentState.selectedMusicTrack !== track.id || Number(currentState.musicPlaybackEpoch || 0) !== epoch) return;
      const latestDuration = Number(audio.duration);
      const target = Number.isFinite(latestDuration) ? Math.min(resumeAt, Math.max(0, latestDuration - 0.25)) : resumeAt;
      try { audio.currentTime = target; } catch (error) { console.warn("Music seek failed", error); }
      playMusicAudio(audio, track.id);
    };
    audio.addEventListener("loadedmetadata", onMetadata);
    audio.load();
    return;
  }
  if (audio.ended) {
    if (Date.now() >= musicAdvanceRetryAfter) handleMusicEnded();
    return;
  }
  if (!audio.paused) {
    startMusicProgressTimer();
    return;
  }
  if (musicPlaybackBlockedTrackId === track.id) return;
  playMusicAudio(audio, track.id);
}

async function handleMusicEnded() {
  if (!document.querySelector("[data-scoreboard]") || !lastMusicTrackId || musicTrackEndInFlight) return;
  const trackId = lastMusicTrackId;
  const musicPlaybackEpoch = lastMusicPlaybackEpoch;
  musicTrackEndInFlight = true;
  stopMusicProgressTimer();
  try {
    await musicProgressTask.catch(() => {});
    for (let attempt = 0; attempt < 3; attempt += 1) {
      if (!currentState?.musicPlaying || currentState.selectedMusicTrack !== trackId || Number(currentState.musicPlaybackEpoch || 0) !== musicPlaybackEpoch) break;
      try {
        const result = await withTimeout(api.action({ action: "music_track_ended", trackId, musicPlaybackEpoch }), 6000, "音乐切歌超时");
        if (result.state) applyState(result.state, { speakEvents: false });
        if (Number(currentState?.musicPlaybackEpoch || 0) !== musicPlaybackEpoch || currentState?.selectedMusicTrack !== trackId || !currentState?.musicPlaying) break;
      } catch (error) {
        console.warn("Music track advance failed", error);
      }
      if (attempt < 2) await new Promise((resolve) => window.setTimeout(resolve, 1500 * (attempt + 1)));
    }
    if (currentState?.musicPlaying && currentState.selectedMusicTrack === trackId && Number(currentState.musicPlaybackEpoch || 0) === musicPlaybackEpoch) {
      musicAdvanceRetryAfter = Date.now() + 15000;
      window.setTimeout(refresh, 1500);
      if (musicAdvanceRetryTimer) window.clearTimeout(musicAdvanceRetryTimer);
      musicAdvanceRetryTimer = window.setTimeout(() => {
        musicAdvanceRetryTimer = null;
        if (currentState?.musicPlaying && lastMusicTrackId === trackId && lastMusicPlaybackEpoch === musicPlaybackEpoch && musicAudio?.ended) handleMusicEnded();
      }, 15000);
    } else {
      musicAdvanceRetryAfter = 0;
      if (musicAdvanceRetryTimer) window.clearTimeout(musicAdvanceRetryTimer);
      musicAdvanceRetryTimer = null;
    }
  } finally {
    musicTrackEndInFlight = false;
    syncMusicPlayback();
  }
}

function getMusicTestAudio() {
  if (!musicTestAudio) {
    musicTestAudio = new Audio();
    musicTestAudio.preload = "auto";
    const audio = musicTestAudio;
    audio.addEventListener("ended", () => { if (musicTestAudio === audio) stopMusicTest(); });
    audio.addEventListener("error", () => {
      if (musicTestAudio !== audio) return;
      stopMusicTest();
      showMusicTestError(musicSettingsForm());
    });
  }
  return musicTestAudio;
}

function stopMusicTest() {
  musicTestGeneration += 1;
  musicTestPlaying = false;
  musicTestTrackId = "";
  if (musicTestAudio) {
    musicTestAudio.pause();
    try { musicTestAudio.currentTime = 0; } catch (error) {}
    musicTestAudio = null;
  }
  updateMusicOutput(musicSettingsForm());
}

function showMusicTestError(form) {
  const output = form?.querySelector?.("[data-music-save-result]");
  if (output) { output.textContent = "本机试听失败，请检查当前设备是否允许播放声音"; output.classList.add("error"); }
}

function startMusicTest(form) {
  const track = musicTestTrackFromForm(form);
  if (!track || !remoteSettingsDialogOpen || !settingsToken) return;
  stopMusicTest();
  const audio = getMusicTestAudio();
  audio.src = track.url;
  audio.loop = false;
  audio.volume = normalizeMusicVolumePercent(form.musicVolumePercent?.value) / 100;
  musicTestTrackId = track.id;
  musicTestPlaying = true;
  const generation = musicTestGeneration;
  let playResult;
  try {
    playResult = audio.play();
  } catch (error) {
    console.warn("Music test failed", error);
    stopMusicTest();
    showMusicTestError(form);
    return;
  }
  if (playResult?.then) {
    playResult.then(() => { if (musicTestGeneration === generation) updateMusicOutput(form); }).catch((error) => {
      if (musicTestGeneration !== generation || !remoteSettingsDialogOpen) return;
      console.warn("Music test failed", error);
      stopMusicTest();
      showMusicTestError(form);
    });
  }
  updateMusicOutput(form);
}

function syncMusicPlayback() {
  if (!document.querySelector("[data-scoreboard]")) {
    stopMusicPlayback();
    return;
  }
  if (!currentState) return;
  if (!currentState.musicEnabled || !currentState.selectedMusicTrack || !currentState.musicPlaying) {
    if (!currentState.musicPlaying) musicPlaybackBlockedTrackId = "";
    stopMusicPlayback();
    return;
  }
  if (musicTrackEndInFlight) return;
  startMusicPlayback();
}

function normalizeTitleFontScale(value) {
  const scale = Number(value);
  if (!Number.isFinite(scale)) return DEFAULT_TITLE_FONT_SCALE;
  return Math.min(1.4, Math.max(0.7, scale));
}

function normalizeTeamNameScale(value) {
  const scale = Number(value);
  if (!Number.isFinite(scale)) return DEFAULT_TEAM_NAME_SCALE;
  return Math.min(1.6, Math.max(0.6, scale));
}

function updateTitleFontScaleOutput(form) {
  const input = form?.titleFontScale;
  const output = form?.querySelector?.("[data-title-font-scale-output]");
  if (!input || !output) return;
  const scale = normalizeTitleFontScale(input.value);
  output.textContent = `${Math.round(scale * 100)}%`;
}

function applyTitleFontScale(value) {
  const scale = normalizeTitleFontScale(value);
  const cacheKey = scale.toFixed(2);
  if (appliedTitleFontScale === cacheKey) return;
  appliedTitleFontScale = cacheKey;
  document.documentElement.style.setProperty("--title-font-scale", cacheKey);
  document.querySelectorAll("[data-title]").forEach((title) => {
    title.style.removeProperty("font-size");
    const baseSize = parseFloat(window.getComputedStyle(title).fontSize);
    if (Number.isFinite(baseSize)) title.style.fontSize = `${Math.round(baseSize * scale)}px`;
  });
}

function updateTeamNameScaleOutput(form) {
  const input = form?.teamNameScale;
  const output = form?.querySelector?.("[data-team-name-scale-output]");
  if (!input || !output) return;
  const scale = normalizeTeamNameScale(input.value);
  output.textContent = `${Math.round(scale * 100)}%`;
}

function applyTeamNameScale(value, autoSize = currentState?.teamNameAutoSize) {
  const scale = autoSize === false ? normalizeTeamNameScale(value) : DEFAULT_TEAM_NAME_SCALE;
  const cacheKey = `${autoSize !== false}:${scale.toFixed(2)}`;
  if (appliedTeamNameScale === cacheKey) return;
  appliedTeamNameScale = cacheKey;
  document.documentElement.style.setProperty("--team-name-scale", scale.toFixed(2));
  requestAnimationFrame(() => syncTeamNameAutoSize());
}

function rfResultElement() {
  return document.querySelector("[data-rf-save-result]");
}

function setRfResult(text, isError = false) {
  const element = rfResultElement();
  if (!element) return;
  element.textContent = text;
  element.classList.toggle("error", isError);
}

function clearRfLearnPolling() {
  if (!rfLearnPollTimer) return;
  window.clearInterval(rfLearnPollTimer);
  rfLearnPollTimer = null;
}

function clearRfLearnTimeout() {
  if (!rfLearnTimeoutTimer) return;
  window.clearTimeout(rfLearnTimeoutTimer);
  rfLearnTimeoutTimer = null;
}

function cancelPendingRfLearn(message = "学习已取消") {
  if (!pendingRfLearn) return;
  sendAction({ action: "cancel_rf_learning" }, false, { noApply: true }).catch(() => {});
  const row = Array.from(document.querySelectorAll("[data-rf-binding-row]")).find((item) => (
    item.dataset.slotId === pendingRfLearn.slotId && item.dataset.rfActionId === pendingRfLearn.actionId
  ));
  const value = row?.querySelector("[data-rf-binding-value]");
  if (value && row) value.textContent = rfBindingCompactText(draftBindingFor(row.dataset.slotId, row.dataset.rfActionId, null));
  pendingRfLearn = null;
  clearRfLearnPolling();
  clearRfLearnTimeout();
  setRfResult(message);
}

function startRfLearnPolling() {
  clearRfLearnPolling();
  rfLearnPollTimer = window.setInterval(async () => {
    if (!pendingRfLearn) {
      clearRfLearnPolling();
      return;
    }
    try {
      const result = await api.rfLearning();
      const learning = result.learning || null;
      if (!learning || learning.id !== pendingRfLearn.sessionId) return;
      currentState = {
        ...(currentState || {}),
        serverTime: result.serverTime || serverNowSeconds(),
        rfLastSignal: learning.signal || null,
      };
      consumePendingRfLearn();
    } catch (error) {
      return;
    }
  }, 200);
}

function startRfLearnTimeout() {
  clearRfLearnTimeout();
  rfLearnTimeoutTimer = window.setTimeout(() => {
    cancelPendingRfLearn("10秒内没有收到信号，已取消学习");
  }, 10000);
}

async function beginRfBindingLearn(target) {
  keyCaptureAction = "";
  if (!receiverSettingsSavedForLearning()) return;
  const row = target.closest("[data-rf-binding-row]");
  const slotId = target.dataset.slotId || activeRfTab;
  const actionId = target.dataset.rfActionId || row?.dataset.rfActionId || "";
  const receiverIds = Array.from(target.closest("form")?.querySelectorAll("input[name='receiverIds']:checked") || []).map((input) => input.value);
  if (!receiverIds.length) {
    setRfResult("请先为这个遥控器选择至少一个接收来源", true);
    return;
  }
  const value = row?.querySelector("[data-rf-binding-value]");
  if (value) value.textContent = "准备接收...";
  let sessionId = "";
  try {
    const result = await sendAction({
      action: "begin_rf_learning",
      slotId,
      bindingAction: actionId,
      receiverIds,
    }, false, { noApply: true });
    sessionId = result?.state?.rfLearning?.id || "";
  } catch (error) {
    setRfResult("启动学习失败，请重试", true);
    return;
  }
  if (!sessionId) {
    setRfResult("启动学习失败，请重试", true);
    return;
  }
  pendingRfLearn = {
    sessionId,
    slotId,
    actionId,
    startedSignalKey: rfSignalKey(currentState?.rfLastSignal),
    startedAt: serverNowSeconds(),
  };
  renderRfDevicePanel();
  setRfResult("请按目标遥控器按键，收到新解码信号后会自动填入");
  window.setTimeout(() => {
    if (!pendingRfLearn) return;
    const activeRow = Array.from(document.querySelectorAll("[data-rf-binding-row]")).find((item) => (
      item.dataset.slotId === pendingRfLearn.slotId && item.dataset.rfActionId === pendingRfLearn.actionId
    ));
    const activeValue = activeRow?.querySelector("[data-rf-binding-value]");
    if (activeValue) activeValue.textContent = "等待遥控器信号...";
  }, 250);
  consumePendingRfLearn();
  startRfLearnPolling();
  startRfLearnTimeout();
}

function receiverSettingsSavedForLearning() {
  const form = document.querySelector("[data-rf-settings-form]");
  if (!form || !currentState) return true;
  const current = rfReceivers().map(normalizeRfReceiverForCompare);
  const changed = JSON.stringify(current) !== JSON.stringify(collectRfReceivers(form).map(normalizeRfReceiverForCompare));
  if (changed) {
    setRfResult("接收设置有修改，请先点击“保存接收设置”，再学习按键", true);
    return false;
  }
  return true;
}

function rememberVisibleRfReceiverDraft() {
  const form = document.querySelector("[data-rf-settings-form]");
  if (form) rfReceiverDraft = collectRfReceivers(form);
}

function renderRfSettings({ captureDrafts = true } = {}) {
  if (!currentState) return;
  const layout = document.querySelector("[data-rf-layout]");
  if (!layout) return;
  if (captureDrafts) {
    rememberVisibleRfSlotDraft();
    rememberVisibleRfReceiverDraft();
  }
  if (!rfSlotTabs.some((tab) => tab.id === activeRfTab)) activeRfTab = "rf1";
  const serialDevices = Array.isArray(currentState.rfSerialDevices) ? currentState.rfSerialDevices : [];
  const receivers = rfReceiverDraft || rfReceivers();
  layout.innerHTML = `
    <form class="settings-form rf-settings-form rf-receiver-form" data-rf-settings-form>
      <div class="rf-receiver-list">
        ${receivers.map((receiver) => `
          <div class="rf-receiver-card" data-rf-receiver-card data-receiver-id="${escapeHtml(receiver.id)}">
            <label>名称<input name="receiverName" maxlength="40" value="${escapeHtml(receiver.name)}"></label>
            ${renderSwitchControl("receiverEnabled", Boolean(receiver.enabled), "启用")}
            <label>接收方式<select name="receiverType" data-rf-receiver-type>
              ${Object.entries(rfReceiverTypeLabels).map(([value, label]) => `<option value="${value}" ${receiver.type === value ? "selected" : ""}>${escapeHtml(label)}</option>`).join("")}
            </select></label>
            <label class="rf-receiver-field ${receiver.type === "gpio" ? "" : "hidden"}" data-rf-receiver-field="gpio">
              GPIO编号<input name="receiverGpio" type="number" min="0" max="255" step="1" value="${escapeHtml(receiver.gpio)}">
            </label>
            <label class="rf-receiver-field ${receiver.type === "serial" ? "" : "hidden"}" data-rf-receiver-field="serial">
              串口设备<input name="receiverSerialDevice" list="rf-serial-devices" autocomplete="off" placeholder="选择历史设备或输入路径" value="${escapeHtml(receiver.serialDevice || "")}">
            </label>
          </div>
        `).join("")}
      </div>
      <datalist id="rf-serial-devices">${serialDevices.map((device) => `<option value="${escapeHtml(device)}"></option>`).join("")}</datalist>
      <div class="rf-receiver-save-row"><span>一个接收器可以分配给多个遥控器；切换类型不会清除已保存的串口路径。</span><button class="primary" type="submit">保存接收器</button></div>
      <strong data-rf-save-result></strong>
    </form>
    <div class="rf-device-tabs" data-active-rf-tab="${escapeHtml(activeRfTab)}">
      ${rfSlotTabs.map((tab) => `
        <button class="rf-device-tab ${activeRfTab === tab.id ? "active" : ""}" type="button" data-action="rf-device-tab" data-rf-tab="${tab.id}">${escapeHtml(tab.label)}</button>
      `).join("")}
    </div>
    <div class="rf-device-panel" data-rf-device-panel></div>
  `;
  renderRfDevicePanel({ captureDrafts: false });
  consumePendingRfLearn();
}

function renderSwitchControl(name, checked, label) {
  return `
    <label class="switch-control">
      <input name="${escapeHtml(name)}" type="checkbox" ${checked ? "checked" : ""}>
      <span aria-hidden="true"></span>
      ${label ? `<strong>${escapeHtml(label)}</strong>` : ""}
    </label>
  `;
}

function rfSlots() {
  const slots = Array.isArray(currentState?.rfRemoteSlots) ? currentState.rfRemoteSlots : [];
  return ["rf1", "rf2", "rf3"].map((id, index) => {
    const slot = slots.find((item) => item.id === id) || {};
    return {
      id,
      name: slot.name || `遥控器${index + 1}`,
      enabled: Boolean(slot.enabled),
      receiverIds: Array.isArray(slot.receiverIds) ? slot.receiverIds : ["rx1"],
      bindings: slot.bindings && typeof slot.bindings === "object" ? slot.bindings : {},
    };
  });
}

function rfReceivers() {
  const receivers = Array.isArray(currentState?.rfReceivers) ? currentState.rfReceivers : [];
  return receivers.map((receiver, index) => ({
    id: receiver.id || `rx${index + 1}`,
    name: receiver.name || `接收器${index + 1}`,
    enabled: Boolean(receiver.enabled),
    type: receiver.type === "gpio" ? "gpio" : "serial",
    gpio: Number.isFinite(Number(receiver.gpio)) ? Number(receiver.gpio) : 27,
    serialDevice: String(receiver.serialDevice || ""),
  }));
}

function normalizeRfReceiverForCompare(receiver) {
  return { id: receiver.id, name: receiver.name, enabled: Boolean(receiver.enabled), type: receiver.type,
    gpio: Number(receiver.gpio), serialDevice: String(receiver.serialDevice || "").trim() };
}

function rfSlotById(slotId) {
  return rfSlots().find((slot) => slot.id === slotId) || rfSlots()[0];
}

function rfBindingText(binding) {
  if (!binding) return "未学习";
  return rfCodeDisplay(binding);
}

function rfBindingCompactText(binding) {
  if (!binding) return "未学习";
  const { raw, address, button } = rfCodeParts(binding);
  if (address || button) return `${address || "-"}--${button || "-"}`;
  return raw || "未学习";
}

function rfSignalKey(signal) {
  if (!signal) return "";
  return [signal.id || signal.time || "", signal.raw || "", signal.address || "", signal.button || ""].join("|");
}

function rfCodeHex(value) {
  const text = String(value || "").trim();
  if (!text) return "-";
  try {
    const normalized = text.startsWith("0x") || text.startsWith("0X") ? BigInt(text) : (/^\d+$/.test(text) ? BigInt(text) : null);
    if (normalized !== null) {
      const hex = normalized.toString(16).toUpperCase();
      return hex.padStart(Math.ceil(hex.length / 2) * 2, "0").match(/../g).join(" ");
    }
  } catch (error) {
    return "-";
  }
  return Array.from(new TextEncoder().encode(text)).map((byte) => byte.toString(16).toUpperCase().padStart(2, "0")).join(" ");
}

function rfCodeParts(source) {
  const raw = String(source?.raw || source?.code || "").trim();
  let address = String(source?.address || "").trim();
  let button = String(source?.button || "").trim();
  if (!address && raw) address = raw.length > 1 ? raw.slice(0, -1) : raw;
  if (!button && raw) button = raw.slice(-1);
  return { raw, address, button };
}

function rfCodeDisplay(source) {
  const { raw, address, button } = rfCodeParts(source);
  const receiverPart = source?.receiverName ? `来源 ${source.receiverName}` : "";
  const remotePart = address ? `遥控器编码 ${address} [${rfCodeHex(address)}]` : "遥控器编码 -";
  const buttonPart = button ? `按键编码 ${button} [${rfCodeHex(button)}]` : "按键编码 -";
  const rawPart = raw ? `原始 ${raw} [${rfCodeHex(raw)}]` : "";
  return [receiverPart, remotePart, buttonPart, rawPart].filter(Boolean).join(" / ");
}

function rfBallNumberFromAction(actionId) {
  const match = String(actionId || "").match(/^ball_(\d+)$/);
  return match ? Number(match[1]) : null;
}

function renderRfActionLabel(spec) {
  const ballNumber = rfBallNumberFromAction(spec.id);
  if (!ballNumber) return `<span class="rf-action-text">${escapeHtml(spec.name)}</span>`;
  const teamClass = ballNumber % 2 === 1 ? "red" : "white";
  return `
    <span class="rf-ball-label ${teamClass}" title="${escapeHtml(spec.name)}" aria-label="${escapeHtml(spec.name)}">
      <span>${ballNumber}</span>
    </span>
  `;
}

function renderRfActionVisual(spec) {
  const ballNumber = rfBallNumberFromAction(spec.id);
  if (ballNumber) return renderRfActionLabel(spec);
  const visuals = {
    toggle_timer: { className: "timer-action", text: "▶Ⅱ", label: "开始/暂停" },
    undo: { className: "undo-action", text: "↩ 撤销", label: "撤销" },
    advance: { className: "score-action", text: "+ 得分", label: "得分" },
    swap_team_names: { className: "swap-team-action", text: "🔴⇄⚪ 换名", label: "换队名" },
    ten_second_countdown: { className: "countdown-action", text: "⏰10秒", label: "10秒倒计时" },
    finish_dialog: { className: "danger", text: "🏆结束", label: "结束比赛" },
    toggle_music: { className: "music-action", text: "♪", label: "音乐播放/暂停" },
    remote_settings: { className: "remote-settings-trigger", text: "⚙", label: "设置" },
  };
  const visual = visuals[spec.id] || { className: "secondary", text: spec.name, label: spec.name };
  return `
    <span class="rf-action-visual ${visual.className}" title="${escapeHtml(visual.label)}" aria-label="${escapeHtml(visual.label)}">
      <span>${escapeHtml(visual.text)}</span>
    </span>
  `;
}

function trashIconSvg() {
  return `
    <svg class="trash-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M3 6h18"></path>
      <path d="M8 6V4h8v2"></path>
      <path d="M6 6l1 15h10l1-15"></path>
      <path d="M10 10v7"></path>
      <path d="M14 10v7"></path>
    </svg>
  `;
}

function serverNowSeconds() {
  return Number(currentState?.serverTime) || Date.now() / 1000;
}

function pendingRfLearnText(slotId, actionId) {
  if (!pendingRfLearn || pendingRfLearn.slotId !== slotId || pendingRfLearn.actionId !== actionId) return "";
  return "等待遥控器信号...";
}

function draftBindingFor(slotId, actionId, savedBinding) {
  const slotDraft = rfDraftBindings[slotId];
  if (!slotDraft || !(actionId in slotDraft)) return savedBinding;
  return slotDraft[actionId];
}

function rfSlotPrimaryAddress(slotId) {
  const slot = rfSlotById(slotId);
  const binding = draftBindingFor(slotId, "ball_1", slot?.bindings?.ball_1);
  return rfCodeParts(binding).address;
}

function rememberDraftBinding(slotId, actionId, binding) {
  if (!slotId || !actionId) return;
  if (!rfDraftBindings[slotId]) rfDraftBindings[slotId] = {};
  rfDraftBindings[slotId][actionId] = binding;
}

function rememberVisibleRfSlotDraft() {
  const form = document.querySelector("[data-rf-slot-form]");
  if (!form) return;
  const slotId = form.dataset.slotId || activeRfTab;
  if (!slotId) return;
  rfSlotDrafts[slotId] = {
    name: form.rfSlotName?.value || "",
    enabled: Boolean(form.rfSlotEnabled?.checked),
    receiverIds: Array.from(form.querySelectorAll("input[name='receiverIds']:checked")).map((input) => input.value),
  };
}

function rfBindingDataAttributes(binding) {
  if (!binding) return "";
  return [
    `data-rf-raw="${escapeHtml(binding.raw || "")}"`,
    `data-rf-address="${escapeHtml(binding.address || "")}"`,
    `data-rf-button="${escapeHtml(binding.button || "")}"`,
    `data-rf-label="${escapeHtml(binding.label || "")}"`,
  ].join(" ");
}

function renderRfDevicePanel({ captureDrafts = true } = {}) {
  const panel = document.querySelector("[data-rf-device-panel]");
  if (!panel || !currentState) return;
  if (captureDrafts) rememberVisibleRfSlotDraft();
  if (activeRfTab === "keyboard") {
    panel.innerHTML = `
      <div class="settings-form keyboard-settings-form">
        <div class="rf-slot-head keyboard-slot-head">
          <button class="secondary" type="button" data-action="clear-key-bindings">恢复默认映射</button>
        </div>
        <div class="key-binding-panel embedded">
          <div class="key-binding-head">
            <span>功能</span>
            <span>按键</span>
          </div>
          <div class="key-binding-list" data-key-binding-list></div>
        </div>
        <p>点击右侧按键后按下新键，映射会立即保存。</p>
        <strong data-keyboard-save-result></strong>
      </div>
    `;
    renderKeyBindings();
    return;
  }
  const savedSlot = rfSlotById(activeRfTab);
  const slotDraft = rfSlotDrafts[savedSlot.id];
  const slot = slotDraft
    ? { ...savedSlot, name: slotDraft.name || savedSlot.name, enabled: slotDraft.enabled, receiverIds: slotDraft.receiverIds }
    : savedSlot;
  panel.innerHTML = `
    <form class="settings-form rf-slot-form" data-rf-slot-form data-slot-id="${escapeHtml(slot.id)}">
      <div class="rf-slot-head">
        <label>
          遥控器名称
          <input name="rfSlotName" autocomplete="off" maxlength="40" value="${escapeHtml(slot.name)}">
        </label>
        ${renderSwitchControl("rfSlotEnabled", Boolean(slot.enabled), "")}
        <button class="secondary danger" type="button" data-action="clear-rf-slot" data-slot-id="${escapeHtml(slot.id)}">全部清除</button>
      </div>
      <fieldset class="rf-slot-receivers">
        <legend>接收来源</legend>
        ${(rfReceiverDraft || rfReceivers()).map((receiver) => `
          <label class="rf-source-choice">
            <input type="checkbox" name="receiverIds" value="${escapeHtml(receiver.id)}" ${slot.receiverIds.includes(receiver.id) ? "checked" : ""}>
            <span>${escapeHtml(receiver.name)}</span>
            <small>${escapeHtml(receiver.type === "serial" ? (receiver.serialDevice || "未设置串口") : `GPIO ${receiver.gpio}`)}</small>
          </label>
        `).join("")}
      </fieldset>
      <div class="rf-action-list">
        ${rfBindableActions.map((spec) => {
          const binding = draftBindingFor(slot.id, spec.id, slot.bindings[spec.id]);
          const learningText = pendingRfLearnText(slot.id, spec.id);
          return `
            <div class="rf-action-row" data-rf-binding-row data-slot-id="${escapeHtml(slot.id)}" data-rf-action-id="${escapeHtml(spec.id)}" ${rfBindingDataAttributes(binding)}>
              <span class="rf-action-name">${renderRfActionVisual(spec)}</span>
              <span class="rf-binding-value" data-rf-binding-value>${escapeHtml(learningText || rfBindingCompactText(binding))}</span>
              <button class="secondary" type="button" data-action="learn-rf-binding" data-slot-id="${escapeHtml(slot.id)}" data-rf-action-id="${escapeHtml(spec.id)}">学习</button>
              <button class="rf-clear-button" type="button" data-action="clear-rf-binding" data-rf-action-id="${escapeHtml(spec.id)}" aria-label="清除${escapeHtml(spec.name)}" title="清除">${trashIconSvg()}</button>
            </div>
          `;
        }).join("")}
      </div>
      <button class="primary" type="submit">保存这个遥控器</button>
      <strong data-rf-slot-result></strong>
    </form>
  `;
}

function consumePendingRfLearn() {
  if (!pendingRfLearn) return;
  const signal = currentState?.rfLastSignal;
  const key = rfSignalKey(signal);
  if (!key || key === pendingRfLearn.startedSignalKey) return;
  if (!signal?.address && !signal?.button && !signal?.raw) return;
  const signalAddress = rfCodeParts(signal).address;
  const primaryAddress = pendingRfLearn.actionId === "ball_1" ? "" : rfSlotPrimaryAddress(pendingRfLearn.slotId);
  if (primaryAddress && signalAddress && signalAddress !== primaryAddress) {
    setRfResult(`遥控器地址不一致，已忽略：${signalAddress}，请使用1号球同一个遥控器`, true);
    pendingRfLearn.startedSignalKey = key;
    return;
  }
  activeRfTab = pendingRfLearn.slotId;
  renderRfDevicePanel();
  const row = Array.from(document.querySelectorAll("[data-rf-binding-row]")).find((item) => (
    item.dataset.slotId === pendingRfLearn.slotId && item.dataset.rfActionId === pendingRfLearn.actionId
  ));
  if (!row) return;
  const binding = {
    raw: signal.raw || [signal.address, signal.button].filter(Boolean).join(":"),
    address: signal.address || "",
    button: signal.button || "",
    label: rfCodeDisplay(signal),
  };
  setRfBindingRow(row, binding);
  sendAction({ action: "cancel_rf_learning" }, false, { noApply: true }).catch(() => {});
  pendingRfLearn = null;
  clearRfLearnPolling();
  clearRfLearnTimeout();
  setRfResult("已学习，点击保存后生效");
}

function collectRfReceivers(form) {
  return Array.from(form.querySelectorAll("[data-rf-receiver-card]")).map((card, index) => ({
    id: card.dataset.receiverId || `rx${index + 1}`,
    name: card.querySelector("[name='receiverName']")?.value.trim() || `接收器${index + 1}`,
    enabled: Boolean(card.querySelector("[name='receiverEnabled']")?.checked),
    type: card.querySelector("[name='receiverType']")?.value === "gpio" ? "gpio" : "serial",
    gpio: Number(card.querySelector("[name='receiverGpio']")?.value || 27),
    serialDevice: card.querySelector("[name='receiverSerialDevice']")?.value.trim() || "",
  }));
}

function collectRfSettingsPayload(form) {
  return {
    action: "update_rf_settings",
    rfRemoteEnabled: true,
    rfReceivers: collectRfReceivers(form),
    _resultSelector: "[data-rf-save-result]",
  };
}

function collectRfSlotPayload(form) {
  const bindings = {};
  form.querySelectorAll("[data-rf-binding-row]").forEach((row) => {
    const actionId = row.dataset.rfActionId || "";
    const raw = row.dataset.rfRaw || "";
    const address = row.dataset.rfAddress || "";
    const button = row.dataset.rfButton || "";
    const label = row.dataset.rfLabel || "";
    if (!actionId || (!raw && !address && !button)) return;
    bindings[actionId] = { raw, address, button, label };
  });
  return {
    action: "update_rf_remote_slot",
    slotId: form.dataset.slotId || activeRfTab,
    name: form.rfSlotName.value.trim() || rfSlotById(form.dataset.slotId || activeRfTab).name,
    enabled: form.rfSlotEnabled.checked,
    receiverIds: Array.from(form.querySelectorAll("input[name='receiverIds']:checked")).map((input) => input.value),
    bindings,
    _resultSelector: "[data-rf-slot-result]",
  };
}

function parseRfManualInput(value) {
  const text = String(value || "").trim();
  if (!text) return null;
  const parts = text.split(/[:：,\s]+/).filter(Boolean);
  if (parts.length >= 2) {
    return {
      raw: text,
      address: parts[0],
      button: parts.slice(1).join(" "),
      label: text,
    };
  }
  return { raw: text, address: "", button: "", label: text };
}

function setRfBindingRow(row, binding) {
  if (!row || !binding) return;
  row.dataset.rfRaw = binding.raw || "";
  row.dataset.rfAddress = binding.address || "";
  row.dataset.rfButton = binding.button || "";
  row.dataset.rfLabel = binding.label || binding.raw || [binding.address, binding.button].filter(Boolean).join(" / ");
  rememberDraftBinding(row.dataset.slotId, row.dataset.rfActionId, { ...binding, label: row.dataset.rfLabel });
  const value = row.querySelector("[data-rf-binding-value]");
  if (value) value.textContent = rfBindingText(binding);
}

function clearRfBindingRow(row) {
  if (!row) return;
  rememberDraftBinding(row.dataset.slotId, row.dataset.rfActionId, null);
  delete row.dataset.rfRaw;
  delete row.dataset.rfAddress;
  delete row.dataset.rfButton;
  delete row.dataset.rfLabel;
  const value = row.querySelector("[data-rf-binding-value]");
  if (value) value.textContent = "未学习";
}

function updateRfReceiverFields(form) {
  form?.querySelectorAll?.("[data-rf-receiver-card]").forEach((card) => {
    const receiverType = card.querySelector("[name='receiverType']")?.value || "serial";
    card.querySelectorAll("[data-rf-receiver-field]").forEach((field) => {
      field.classList.toggle("hidden", field.dataset.rfReceiverField !== receiverType);
    });
  });
}

function previewScoreboardStyle(form) {
  if (!form) return;
  appearancePreviewDirty = true;
  appearancePreviewRevision += 1;
  applyTitleColor(form.titleColor?.value);
  applyTitleFontScale(form.titleFontScale?.value);
  const teamAutoSize = form.teamNameAutoSize?.checked !== false;
  applyTeamNameScale(form.teamNameScale?.value, teamAutoSize);
  const autoSize = form.tableMarkerAutoSize?.checked !== false;
  const markerScale = normalizeTableMarkerScale(form.tableMarkerScale?.value);
  applyTableMarkerScale(autoSize, markerScale);
  updateTableMarkerControls(form);
  const payload = {
    action: "preview_title_style",
    titleColor: normalizeHexColor(form.titleColor?.value),
    titleFontScale: normalizeTitleFontScale(form.titleFontScale?.value),
    teamNameAutoSize: teamAutoSize,
    teamNameScale: normalizeTeamNameScale(form.teamNameScale?.value),
    tableMarkerAutoSize: autoSize,
    tableMarkerScale: markerScale,
  };
  const token = settingsToken;
  const revision = appearancePreviewRevision;
  appearancePreviewTask = appearancePreviewTask.catch(() => {}).then(() => {
    if (!remoteSettingsDialogOpen || !token || token !== settingsToken || revision !== appearancePreviewRevision) return;
    return api.action(payload, token);
  }).catch((error) => { console.warn("Appearance preview failed", error); });
}

function previewTitleStyle(form) {
  previewScoreboardStyle(form);
}

function stepTitleFontScale(form, delta) {
  const input = form?.titleFontScale;
  if (!input) return;
  const next = normalizeTitleFontScale(normalizeTitleFontScale(input.value) + delta);
  input.value = next.toFixed(2);
  updateTitleFontScaleOutput(form);
  previewTitleStyle(form);
}

function stepTeamNameScale(form, delta) {
  const input = form?.teamNameScale;
  if (!input) return;
  if (form.teamNameAutoSize) form.teamNameAutoSize.checked = false;
  const next = normalizeTeamNameScale(normalizeTeamNameScale(input.value) + delta);
  input.value = next.toFixed(2);
  updateTeamNameScaleOutput(form);
  updateTeamNameControls(form);
  previewScoreboardStyle(form);
}

function updateTeamNameControls(form) {
  const auto = form?.teamNameAutoSize?.checked !== false;
  form?.querySelectorAll?.("[data-action='team-name-size-down'], [data-action='team-name-size-up']").forEach((button) => {
    button.classList.toggle("auto-will-disable", auto);
    button.setAttribute("aria-pressed", auto ? "false" : "true");
  });
}

function normalizeTableMarkerScale(value) {
  const scale = Number(value);
  if (!Number.isFinite(scale)) return DEFAULT_TABLE_MARKER_SCALE;
  return Math.min(1.8, Math.max(0.5, scale));
}

function updateTableMarkerScaleOutput(form) {
  const input = form?.tableMarkerScale;
  const output = form?.querySelector?.("[data-table-marker-scale-output]");
  if (!input || !output) return;
  const scale = normalizeTableMarkerScale(input.value);
  output.textContent = `${Math.round(scale * 100)}%`;
}

function updateTableMarkerControls(form) {
  const auto = form?.tableMarkerAutoSize?.checked !== false;
  form?.querySelectorAll?.("[data-action='table-marker-size-down'], [data-action='table-marker-size-up']").forEach((button) => {
    button.classList.toggle("auto-will-disable", auto);
    button.setAttribute("aria-pressed", auto ? "false" : "true");
  });
}

function applyTableMarkerScale(autoSize, value) {
  const scale = autoSize === false ? normalizeTableMarkerScale(value) : DEFAULT_TABLE_MARKER_SCALE;
  const cacheKey = `${autoSize !== false}:${scale.toFixed(2)}`;
  if (appliedTableMarkerScale === cacheKey) return;
  appliedTableMarkerScale = cacheKey;
  document.documentElement.style.setProperty("--table-marker-scale", scale.toFixed(2));
  syncTableMarkerAutoSize(autoSize, value);
  requestAnimationFrame(() => syncTableMarkerAutoSize(autoSize, value));
}

function setPxVariable(name, value) {
  if (Number.isFinite(value)) document.documentElement.style.setProperty(name, `${Math.round(value)}px`);
}

function setPxStyle(selector, property, value) {
  if (!Number.isFinite(value)) return;
  const text = `${Math.round(value)}px`;
  document.querySelectorAll(selector).forEach((element) => {
    element.style[property] = text;
  });
}

function syncTableMarkerAutoSize(autoSize = currentState?.tableMarkerAutoSize, value = currentState?.tableMarkerScale) {
  const body = document.querySelector(".tables tbody");
  if (!body) return;
  const rowHeight = body.getBoundingClientRect().height / 5;
  if (!Number.isFinite(rowHeight) || rowHeight <= 0) return;
  const scale = autoSize === false ? normalizeTableMarkerScale(value) : DEFAULT_TABLE_MARKER_SCALE;
  const slotSize = rowHeight * .92 * scale;
  const ballFontSize = Math.max(10, Math.min(92, rowHeight * .7 * scale));
  const scoreFontSize = Math.max(10, Math.min(92, rowHeight * .7 * scale));
  const pillarSize = Math.max(5, Math.min(42, rowHeight * .26 * scale));
  const pillarXSize = Math.max(9, Math.min(58, rowHeight * .44 * scale));
  setPxVariable("--table-slot-size", Math.max(8, Math.min(112, slotSize)));
  setPxVariable("--table-ball-font-size", ballFontSize);
  setPxVariable("--table-score-font-size", scoreFontSize);
  setPxVariable("--table-pillar-size", pillarSize);
  setPxVariable("--table-pillar-x-size", pillarXSize);
  setPxStyle(".tables .slot", "width", Math.max(8, Math.min(112, slotSize)));
  setPxStyle(".tables tbody th", "fontSize", ballFontSize);
  setPxStyle(".tables .score", "fontSize", scoreFontSize);
  setPxStyle(".tables .pillar", "width", pillarSize);
  setPxStyle(".tables .pillar-x", "fontSize", pillarXSize);
}

function previewTableMarkerStyle(form) {
  previewScoreboardStyle(form);
}

function stepTableMarkerScale(form, delta) {
  const input = form?.tableMarkerScale;
  if (!input) return;
  if (form.tableMarkerAutoSize) form.tableMarkerAutoSize.checked = false;
  const next = normalizeTableMarkerScale(normalizeTableMarkerScale(input.value) + delta);
  input.value = next.toFixed(2);
  updateTableMarkerScaleOutput(form);
  previewTableMarkerStyle(form);
}

function normalizeHexColor(value) {
  const color = String(value || "").trim();
  return /^#[0-9a-fA-F]{6}$/.test(color) ? color.toLowerCase() : DEFAULT_TITLE_COLOR;
}

function hexToRgb(color) {
  const normalized = normalizeHexColor(color).slice(1);
  return {
    r: parseInt(normalized.slice(0, 2), 16),
    g: parseInt(normalized.slice(2, 4), 16),
    b: parseInt(normalized.slice(4, 6), 16),
  };
}

function applyTitleColor(color) {
  const normalized = normalizeHexColor(color);
  if (appliedTitleColor === normalized) return;
  appliedTitleColor = normalized;
  const { r, g, b } = hexToRgb(normalized);
  document.documentElement.style.setProperty("--title-color", normalized);
  document.documentElement.style.setProperty("--title-stroke-color", `rgba(${Math.min(255, r + 35)}, ${Math.min(255, g + 35)}, ${Math.min(255, b + 35)}, .9)`);
  document.documentElement.style.setProperty("--title-glow-tight", `rgba(${Math.min(255, r + 55)}, ${Math.min(255, g + 55)}, ${Math.min(255, b + 55)}, 1)`);
  document.documentElement.style.setProperty("--title-glow-mid", `rgba(${r}, ${g}, ${b}, .86)`);
  document.documentElement.style.setProperty("--title-glow-wide", `rgba(${r}, ${g}, ${b}, .42)`);
}

async function scanWifiNetworks() {
  const list = document.querySelector("[data-wifi-list]");
  if (!list) return;
  if (wifiScanInFlight) return;
  const button = document.querySelector("[data-action='scan-wifi']");
  const originalText = button?.textContent || "查找 WiFi 网络";
  wifiScanInFlight = true;
  if (button) {
    button.disabled = true;
    button.textContent = "正在查找...";
  }
  list.innerHTML = `<div class="weather-search-empty">正在查找 WiFi 网络...</div>`;
  setNetworkResult("");
  try {
    if (!networkStatusLoaded || !lastNetworkStatus) await loadNetworkStatus();
    if (lastNetworkStatus?.ok === false) {
      list.innerHTML = `<div class="weather-search-empty">${escapeHtml(lastNetworkStatus.message || "网络接口不可用，请重启服务")}</div>`;
      return;
    }
    if (lastNetworkStatus && !lastNetworkStatus.supported) {
      list.innerHTML = `<div class="weather-search-empty">当前系统不支持 WiFi 扫描。树莓派/Linux 安装 nmcli 后可用。</div>`;
      return;
    }
    const data = await withTimeout(api.networkScan(), 22000, "WiFi 扫描超时，请稍后重试");
    if (!data.ok) {
      list.innerHTML = `<div class="weather-search-empty">${escapeHtml(data.message || "WiFi 扫描失败")}</div>`;
      return;
    }
    if (!data.networks?.length) {
      list.innerHTML = `<div class="weather-search-empty">没有找到 WiFi 信号</div>`;
      return;
    }
    list.innerHTML = data.networks.map((network) => `
      <button class="wifi-option" type="button" data-action="select-wifi" data-ssid="${escapeHtml(network.ssid)}">
        <span>${escapeHtml(network.ssid)}</span>
        <span class="wifi-signal">${signalLabel(network.signal)} ${Number(network.signal) || 0}%</span>
      </button>
    `).join("");
  } catch (error) {
    list.innerHTML = `<div class="weather-search-empty">${escapeHtml(error.message || "WiFi 扫描失败")}</div>`;
  } finally {
    wifiScanInFlight = false;
    if (button) {
      button.disabled = false;
      button.textContent = originalText;
    }
  }
}

function selectWifiNetwork(target) {
  document.querySelectorAll(".wifi-option").forEach((button) => button.classList.remove("active"));
  target.classList.add("active");
  const input = document.querySelector("[data-wifi-ssid]");
  if (input) input.value = target.dataset.ssid || "";
  document.querySelector("[data-wifi-password]")?.focus();
}

function collectNetworkSettingsPayload(form) {
  const courtName = form.courtName?.value.trim() || "红星门球场1";
  return {
    action: "update_settings",
    courtName,
    hotspotSsid: form.hotspotSsid?.value.trim() || DEFAULT_HOTSPOT_SSID,
    hotspotPassword: form.hotspotPassword?.value.trim() || DEFAULT_HOTSPOT_PASSWORD,
    showBootWifiInfo: form.showBootWifiInfo ? form.showBootWifiInfo.checked : true,
    _resultSelector: "[data-network-save-result]",
  };
}

function validateNetworkSettings(form) {
  const result = document.querySelector("[data-network-save-result]");
  if (result) {
    result.textContent = "";
    result.classList.remove("error");
  }
  const ssid = form.hotspotSsid?.value.trim() || "";
  if (!ssid) {
    if (result) {
      result.textContent = "热点名称不能为空";
      result.classList.add("error");
    }
    form.hotspotSsid?.focus();
    return false;
  }
  if (ssid.length > 32) {
    if (result) {
      result.textContent = "热点名称最多 32 个字符";
      result.classList.add("error");
    }
    form.hotspotSsid?.focus();
    return false;
  }
  const password = form.hotspotPassword?.value.trim() || "";
  if (password.length < 8 || password.length > 63) {
    if (result) {
      result.textContent = "热点密码需要 8-63 位";
      result.classList.add("error");
    }
    form.hotspotPassword?.focus();
    return false;
  }
  return true;
}

function resetHotspotDefaults(button) {
  const form = button.closest("[data-network-settings-form]");
  if (!form) return;
  if (form.hotspotSsid) form.hotspotSsid.value = DEFAULT_HOTSPOT_SSID;
  if (form.hotspotPassword) form.hotspotPassword.value = DEFAULT_HOTSPOT_PASSWORD;
  if (form.showBootWifiInfo) form.showBootWifiInfo.checked = true;
  if (!validateNetworkSettings(form)) return;
  saveSettings(collectNetworkSettingsPayload(form));
}

async function connectSelectedWifi() {
  const ssid = document.querySelector("[data-wifi-ssid]")?.value.trim() || "";
  const password = document.querySelector("[data-wifi-password]")?.value || "";
  if (wifiConnectInFlight) return;
  if (!ssid) {
    setNetworkResult("请先选择 WiFi", true);
    return;
  }
  const button = document.querySelector("[data-action='connect-wifi']");
  const originalText = button?.textContent || "连接 WiFi";
  wifiConnectInFlight = true;
  if (button) {
    button.disabled = true;
    button.textContent = "正在连接...";
  }
  setNetworkResult("正在连接 WiFi...");
  try {
    const result = await withTimeout(api.networkConnect({ ssid, password }), 45000, "WiFi 连接超时，热点会继续保留");
    setNetworkResult(result.message || (result.ok ? "WiFi 连接成功" : "WiFi 连接失败"), !result.ok);
    loadNetworkStatus();
  } catch (error) {
    setNetworkResult(error.message || "WiFi 连接失败，热点会继续保留", true);
  } finally {
    wifiConnectInFlight = false;
    if (button) {
      button.disabled = false;
      button.textContent = originalText;
    }
  }
}

function clearWeatherResults(form) {
  const results = form?.querySelector("[data-weather-search-results]");
  if (results) results.replaceChildren();
}

async function searchWeatherLocation(input) {
  const form = input.closest("[data-settings-form]");
  const results = form?.querySelector("[data-weather-search-results]");
  if (!form || !results) return;
  const query = input.value.trim();
  form.weatherLatitude.value = "";
  form.weatherLongitude.value = "";
  results.replaceChildren();
  if (query.length < 2) return;

  const data = await api.weatherSearch(query);
  if (!data.ok || !data.results?.length) {
    const empty = document.createElement("div");
    empty.className = "weather-search-empty";
    empty.textContent = "没有找到位置，可试试拼音、上级城市，或清空使用自动定位";
    results.appendChild(empty);
    return;
  }

  data.results.forEach((item) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "weather-search-option";
    button.dataset.action = "select-weather-location";
    button.dataset.name = item.name;
    button.dataset.latitude = item.latitude;
    button.dataset.longitude = item.longitude;
    button.textContent = item.name;
    results.appendChild(button);
  });
}

function scheduleWeatherSearch(input) {
  if (weatherSearchTimer) window.clearTimeout(weatherSearchTimer);
  weatherSearchTimer = window.setTimeout(() => searchWeatherLocation(input), 400);
}

function selectWeatherLocation(target) {
  const form = target.closest("[data-settings-form]");
  if (!form) return;
  form.weatherLocation.value = target.dataset.name || "";
  form.weatherLatitude.value = target.dataset.latitude || "";
  form.weatherLongitude.value = target.dataset.longitude || "";
  clearWeatherResults(form);
}

function initResultsPage() {
  if (!document.querySelector("[data-results]")) return;
  const yearSelect = document.querySelector("[data-results-year]");
  const monthSelect = document.querySelector("[data-results-month]");
  const now = new Date();
  resultsYear = now.getFullYear();
  resultsMonth = now.getMonth() + 1;

  if (yearSelect) {
    yearSelect.replaceChildren();
    for (let year = resultsYear - 5; year <= resultsYear + 1; year += 1) {
      const option = document.createElement("option");
      option.value = String(year);
      option.textContent = `${year}年`;
      option.selected = year === resultsYear;
      yearSelect.appendChild(option);
    }
  }
  if (monthSelect) {
    monthSelect.replaceChildren();
    for (let month = 1; month <= 12; month += 1) {
      const option = document.createElement("option");
      option.value = String(month);
      option.textContent = `${month}月`;
      option.selected = month === resultsMonth;
      monthSelect.appendChild(option);
    }
  }
  loadResultsMonth();
}

async function loadResultsMonth() {
  if (!document.querySelector("[data-results]")) return;
  const data = await api.resultsMonth(resultsYear, resultsMonth);
  resultDays = new Map((data.days || []).map((day) => [day.date, day.count]));
  selectedResultsDate = "";
  renderResultsCalendar();
  renderResultsEmptyDay();
}

function renderResultsCalendar() {
  const grid = document.querySelector("[data-calendar-grid]");
  if (!grid) return;
  grid.replaceChildren();
  const firstWeekday = new Date(resultsYear, resultsMonth - 1, 1).getDay();
  const daysInMonth = new Date(resultsYear, resultsMonth, 0).getDate();

  for (let index = 0; index < firstWeekday; index += 1) {
    const empty = document.createElement("span");
    empty.className = "calendar-empty";
    grid.appendChild(empty);
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = isoDate(resultsYear, resultsMonth, day);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "calendar-day";
    button.dataset.action = "select-result-date";
    button.dataset.date = date;
    button.classList.toggle("has-results", resultDays.has(date));
    button.classList.toggle("selected", selectedResultsDate === date);
    button.innerHTML = `<span>${day}</span>${resultDays.has(date) ? '<i></i>' : ""}`;
    grid.appendChild(button);
  }
}

function renderResultsEmptyDay(message = "请选择有绿点的日期") {
  const title = document.querySelector("[data-selected-date-title]");
  const body = document.querySelector("[data-results-day-body]");
  if (title) title.textContent = selectedResultsDate || "请选择日期";
  if (body) body.innerHTML = `<tr><td colspan="6">${escapeHtml(message)}</td></tr>`;
}

async function selectResultDate(date) {
  selectedResultsDate = date;
  renderResultsCalendar();
  const title = document.querySelector("[data-selected-date-title]");
  if (title) title.textContent = date;
  const body = document.querySelector("[data-results-day-body]");
  if (!body) return;
  body.innerHTML = `<tr><td colspan="6">正在读取...</td></tr>`;
  const data = await api.resultsDay(date);
  const matches = data.matches || [];
  if (!matches.length) {
    renderResultsEmptyDay("当天没有比赛记录");
    return;
  }
  body.innerHTML = matches.map((match, index) => `
    <tr class="result-row" data-action="open-result-match" data-match-id="${match.id}">
      <td class="result-seq-cell">${index + 1}</td>
      <td class="result-time-cell">${resultTime(match.ended_at)}</td>
      <td class="ellipsis">${escapeHtml(match.red_team || "红队")}</td>
      <td class="score-cell">${match.red_score}</td>
      <td class="score-cell white-score-text">${match.white_score}</td>
      <td class="ellipsis">${escapeHtml(match.white_team || "白队")}</td>
    </tr>
  `).join("");
}

function ballStepLabel(step) {
  return ["0分", "一门", "二门", "三门"][Number(step)] || "0分";
}

function renderDetailTeamTable(team, title, balls) {
  return `
    <section class="detail-team-table ${team}-detail-table">
      <h3>${escapeHtml(title)}</h3>
      <table>
        <thead>
          <tr>
            <th>球号</th>
            <th>位置</th>
            <th>中柱</th>
            <th>分数</th>
          </tr>
        </thead>
        <tbody>
          ${balls.map((ball) => `
            <tr>
              <th><span class="detail-ball-number">${ball.number}</span></th>
              <td>${ballStepLabel(ball.step)}</td>
              <td class="pillar-cell">${renderPillars(ball.pillarCount || 0)}</td>
              <td class="score-cell">${ball.score}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </section>
  `;
}

async function openResultMatch(matchId) {
  const data = await api.resultMatch(matchId);
  if (!data.ok) return;
  const match = data.match;
  const balls = match.balls || [];
  const redBalls = balls.filter((ball) => ball.number % 2 === 1);
  const whiteBalls = balls.filter((ball) => ball.number % 2 === 0);
  const dialog = document.querySelector("[data-result-detail-dialog]");
  const box = document.querySelector("[data-result-detail-box]");
  if (!dialog || !box) return;
  box.innerHTML = `
    <header class="detail-head">
      <strong>${escapeHtml(match.title || "比赛成绩")}</strong>
      <span>${escapeHtml(match.ended_at || "")}</span>
    </header>
    <section class="detail-score-line">
      <div class="red-detail-score"><span>${escapeHtml(match.red_team || "红队")}</span><strong>${match.red_score}</strong></div>
      <b>:</b>
      <div class="white-detail-score"><span>${escapeHtml(match.white_team || "白队")}</span><strong>${match.white_score}</strong></div>
    </section>
    <div class="detail-tables">
      ${renderDetailTeamTable("red", "红队", redBalls)}
      ${renderDetailTeamTable("white", "白队", whiteBalls)}
    </div>
  `;
  dialog.classList.add("open");
}

function closeResultDetail() {
  document.querySelector("[data-result-detail-dialog]")?.classList.remove("open");
}

function handleRfSignalEffects(previousState, nextState) {
  if (!document.querySelector("[data-scoreboard]") && !document.querySelector("[data-remote]")) return;
  const signal = nextState?.rfLastSignal;
  const key = rfSignalKey(signal);
  if (!key || key === lastHandledRfSignalKey) return;
  if (previousState?.rfLastSignal && key === rfSignalKey(previousState.rfLastSignal)) return;
  lastHandledRfSignalKey = key;
  if (signal?.action === "finish_dialog" && signal?.status === "finish_requires_password") {
    if (finishDialogOpen) {
      closeFinishDialog();
      return;
    }
    openFinishDialog();
    return;
  }
  if (finishDialogOpen) {
    const digit = rfPasswordDigitForAction(signal?.action);
    if (digit !== "") appendFinishPasswordDigit(digit);
  }
}

function rfPasswordDigitForAction(actionId) {
  if (actionId === "toggle_music") return "0";
  const match = String(actionId || "").match(/^ball_(\d+)$/);
  if (!match) return "";
  const number = Number(match[1]);
  if (number >= 1 && number <= 9) return String(number);
  if (number === 10) return "0";
  return "";
}

function appendFinishPasswordDigit(digit) {
  if (!finishDialogOpen || !/^\d$/.test(String(digit))) return;
  if (finishPassword.length >= finishPasswordLength()) return;
  finishPassword += String(digit);
  finishVerifyInFlight = false;
  const input = document.querySelector("[data-finish-password]");
  if (input) input.value = finishPassword;
  const result = document.querySelector("[data-finish-result]");
  if (result) {
    result.textContent = "";
    result.classList.remove("error");
  }
  if (finishPassword.length >= finishPasswordLength()) tryFinishWithPassword();
}

function shouldTransitionBetweenStates(previousState, nextState, options = {}) {
  if (options.skipTransition || matchTransitionInFlight) return false;
  if (!previousState || !nextState) return false;
  return previousState.matchFinished
    && !nextState.matchFinished
    && !nextState.running
    && !nextState.timerStarted
    && Number(nextState.matchNumber || 0) > Number(previousState.matchNumber || 0);
}

function renderState(options = {}) {
  currentStateReceivedAt = Date.now();
  if (document.querySelector("[data-scoreboard]")) renderScoreboard();
  if (document.querySelector("[data-remote]")) renderRemote();
  if (shouldAutoOpenRemoteSettings && !autoRemoteSettingsOpened && document.querySelector("[data-remote-settings-dialog]")) {
    autoRemoteSettingsOpened = true;
    openRemoteSettingsDialog();
  }
  if (document.querySelector("[data-settings-form]")) renderSettings();
  renderKeyBindings();
  loadMusicTracks();
  syncMusicPlayback();
  syncCountdownOverlayTicker();
  if (options.speakEvents !== false) autoSpeakServerEvents();
}

function applyState(state, options = {}) {
  const previousState = currentState;
  handleRfSignalEffects(previousState, state);
  if (shouldTransitionBetweenStates(previousState, state, options)) {
    runMatchTransition(() => {
      currentState = state;
      renderState(options);
    });
    return;
  }
  currentState = state;
  if (!currentState?.matchFinished) cancelFinishAutoAdvance();
  renderState(options);
}

async function refresh() {
  try {
    applyState(await api.state());
  } catch (error) {
    return;
  }
}

function setRemoteConnection(connected) {
  remoteConnected = connected;
  const banner = document.querySelector("[data-remote-connection]");
  banner.dataset.connected = String(connected);
  const message = connected ? "已连接记分牌" : "连接中断，正在重连…";
  if (banner.textContent !== message) banner.textContent = message;
}

function receiveRemoteState(state) {
  if (!Array.isArray(state?.balls) || !Number.isFinite(state.serverTime)) return;
  remoteLastSync = Date.now();
  if (remoteConnected && state.serverTime < currentState?.serverTime) return;
  setRemoteConnection(true);
  applyState(state);
}

function startRemoteStateEvents() {
  stateEventSource?.close();
  remoteLastSync = Date.now();
  const source = new EventSource("/api/events?remote=1");
  stateEventSource = source;
  source.onmessage = (event) => {
    if (stateEventSource !== source || navigator.onLine === false) return;
    try {
      receiveRemoteState(JSON.parse(event.data));
    } catch (error) {
      console.warn("Remote state update failed", error);
    }
  };
  source.onerror = () => {
    if (stateEventSource !== source) return;
    setRemoteConnection(false);
    renderRemote();
  };
}

async function pollRemoteState() {
  try {
    const state = await api.state(AbortSignal.timeout(4000));
    if (navigator.onLine !== false) receiveRemoteState(state);
  } catch (error) {
    setRemoteConnection(false);
    renderRemote();
  } finally {
    window.setTimeout(pollRemoteState, 1000);
  }
}

function startStateEvents() {
  if (document.querySelector("[data-results]")) return;
  if (document.querySelector("[data-remote]")) {
    if (navigator.onLine === false) setRemoteConnection(false);
    window.addEventListener("offline", () => {
      setRemoteConnection(false);
      renderRemote();
    });
    if (!("EventSource" in window)) {
      pollRemoteState();
      return;
    }
    window.addEventListener("online", startRemoteStateEvents);
    window.setInterval(() => {
      if (Date.now() - remoteLastSync < 6000 || navigator.onLine === false) return;
      setRemoteConnection(false);
      renderRemote();
      startRemoteStateEvents();
    }, 1000);
    startRemoteStateEvents();
    return;
  }
  if (!("EventSource" in window)) {
    refresh();
    return;
  }
  refresh();
  stateEventSource = new EventSource("/api/events");
  stateEventSource.onmessage = (event) => {
    try {
      applyState(JSON.parse(event.data));
    } catch (error) {
      console.warn("State event parse failed", error);
    }
  };
}

async function sendAction(payload, shouldSpeak = true, applyOptions = {}) {
  const result = await api.action(payload, settingsToken, applyOptions.signal);
  if (applyOptions.signal && typeof result?.message !== "string") throw new Error("未收到操作结果");
  if (result.requiresSettingsLogin) {
    expireSettingsSession();
    openSettingsDialog();
    return result;
  }
  if (!applyOptions.noApply && result.state
      && (!applyOptions.signal || result.state.serverTime >= currentState?.serverTime)) {
    applyState(result.state, { speakEvents: false, ...applyOptions });
  }
  if (shouldSpeak) {
    if (payload.action === "toggle_timer") {
      if (result.message === "比赛开始") {
        cancelReadySpeech();
        playPromptAudio(getAlertPromptAudio(), "Alert prompt")
          .then(() => matchStartItems(result.state || currentState))
          .then((items) => playVoiceItems(items));
      } else {
        speakWithPromptForText(result.message);
      }
    } else if (payload.action === "select") {
      speak(result.message);
    } else {
      speakWithPromptForText(result.message);
    }
    const latest = latestSpeakableHistoryEntry();
    if (latest) {
      speechHistoryInitialized = true;
      lastSpokenHistoryKey = historyKey(latest);
    }
  }
  return result;
}

function showRemoteFeedback(message, attention = false) {
  const feedback = document.querySelector("[data-remote-feedback]");
  feedback.dataset.attention = String(attention);
  feedback.textContent = message;
}

async function sendRemoteAction(payload, shouldSpeak = payload.action !== "toggle_music") {
  if (!remoteConnected || remoteActionPending) return;
  if (payload.action === "advance" || payload.action === "undo") {
    if (!shouldShowBallSelection() || currentState.matchFinished) {
      renderRemote();
      return;
    }
    payload = { ...payload, expectedBall: currentState.selectedBall, expectedMatchId: currentState.matchId };
  }
  remoteActionPending = true;
  showRemoteFeedback("正在处理…");
  renderRemote();
  try {
    const result = await sendAction(payload, shouldSpeak, { signal: AbortSignal.timeout(4000) });
    const attention = !result.ok || /请先|不能|没有可撤销|已到上限/.test(result.message);
    showRemoteFeedback(result.message, attention);
    return result;
  } catch (error) {
    setRemoteConnection(false);
    showRemoteFeedback("未收到操作确认，重连后请核对比分。", true);
    if (stateEventSource && navigator.onLine !== false) startRemoteStateEvents();
  } finally {
    remoteActionPending = false;
    renderRemote();
  }
}

function openFinishDialog() {
  if (finishDialogOpen) {
    closeFinishDialog();
    return;
  }
  finishDialogOpen = true;
  finishPassword = "";
  finishVerifyInFlight = false;
  document.querySelector("[data-finish-dialog]")?.classList.add("open");
  const input = document.querySelector("[data-finish-password]");
  if (input) input.value = "";
  const result = document.querySelector("[data-finish-result]");
  if (result) {
    result.textContent = "";
    result.classList.remove("error");
  }
  sendAction({ action: "begin_finish_dialog" }, false, { noApply: true }).catch(() => {});
  window.setTimeout(() => input?.focus(), 0);
  playFinishPromptSound();
}

function closeFinishDialog() {
  const wasOpen = finishDialogOpen;
  finishDialogOpen = false;
  finishPassword = "";
  finishVerifyInFlight = false;
  const input = document.querySelector("[data-finish-password]");
  if (input) input.value = "";
  document.querySelector("[data-finish-dialog]")?.classList.remove("open");
  if (wasOpen) sendAction({ action: "cancel_finish_dialog" }, false, { noApply: true }).catch(() => {});
}

async function openSettingsDialog() {
  if (settingsDialogOpen || settingsEntryInFlight) return;
  const attempt = ++settingsEntryAttempt;
  if (settingsToken) {
    settingsEntryInFlight = true;
    try {
      const result = await api.settingsSession();
      if (attempt !== settingsEntryAttempt) return;
      if (result.ok) {
        enterSettings(result);
        return;
      }
      rememberSettingsToken("");
    } catch (error) {
      rememberSettingsToken("");
    } finally {
      settingsEntryInFlight = false;
    }
  }
  settingsDialogOpen = true;
  settingsPassword = "";
  const input = document.querySelector("[data-settings-password]");
  if (input) { input.value = ""; input.maxLength = settingsPasswordLength(); input.disabled = false; }
  const result = document.querySelector("[data-settings-result]");
  if (result) result.textContent = "";
  document.querySelector("[data-settings-dialog]")?.classList.add("open");
  window.setTimeout(() => { if (settingsDialogOpen) input?.focus({ preventScroll: true }); }, 80);
}

function closeSettingsDialog() {
  settingsEntryAttempt += 1;
  settingsDialogOpen = false;
  settingsEntryInFlight = false;
  settingsPassword = "";
  const input = document.querySelector("[data-settings-password]");
  if (input) { input.value = ""; input.disabled = false; }
  document.querySelector("[data-settings-dialog]")?.classList.remove("open");
}

async function tryEnterSettings() {
  if (!settingsDialogOpen || settingsEntryInFlight || settingsPassword.length < settingsPasswordLength()) return;
  settingsEntryInFlight = true;
  const attempt = ++settingsEntryAttempt;
  const input = document.querySelector("[data-settings-password]");
  if (input) input.disabled = true;
  const status = document.querySelector("[data-settings-result]");
  if (status) status.textContent = "正在检查…";
  try {
    const result = await api.settingsLogin(settingsPassword);
    if (attempt !== settingsEntryAttempt) {
      if (result.token) api.settingsLogout(result.token).catch(() => {});
      return;
    }
    closeSettingsDialog();
    if (result.ok) {
      rememberSettingsToken(result.token);
      enterSettings(result);
    } else {
      speakWithError("密码错误");
    }
  } catch (error) {
    if (attempt !== settingsEntryAttempt) return;
    closeSettingsDialog();
    playPromptAudio(getErrorPromptAudio(), "Settings login failed");
  }
}

function enterSettings(result) {
  settingsConfig = result.settings || {};
  if (result.state) currentState = result.state;
  if (!document.querySelector("[data-remote-settings-dialog]")) {
    window.location.href = "/remote?settings=1&return=scoreboard";
    return;
  }
  remoteSettingsDialogOpen = true;
  keyCaptureAction = "";
  settingsHydrated = false;
  musicSelectedItemDraft = null;
  rfDraftBindings = {};
  rfSlotDrafts = {};
  rfReceiverDraft = null;
  savedAppearanceStyle = appearanceStyleFromState(currentState);
  appearancePreviewDirty = false;
  document.querySelector("[data-remote-settings-dialog]")?.classList.add("open");
  renderSettings();
  renderKeyBindings();
}

function openRemoteSettingsDialog() {
  return openSettingsDialog();
}

function appearanceStyleFromState(state) {
  return {
    titleColor: state?.titleColor,
    titleFontScale: state?.titleFontScale,
    teamNameAutoSize: state?.teamNameAutoSize,
    teamNameScale: state?.teamNameScale,
    tableMarkerAutoSize: state?.tableMarkerAutoSize,
    tableMarkerScale: state?.tableMarkerScale,
  };
}

function restoreSavedAppearance() {
  if (!savedAppearanceStyle) return;
  applyTitleColor(savedAppearanceStyle.titleColor);
  applyTitleFontScale(savedAppearanceStyle.titleFontScale);
  applyTeamNameScale(savedAppearanceStyle.teamNameScale, savedAppearanceStyle.teamNameAutoSize);
  applyTableMarkerScale(savedAppearanceStyle.tableMarkerAutoSize, savedAppearanceStyle.tableMarkerScale);
}

function clearAppearancePreview(token) {
  appearancePreviewTask = appearancePreviewTask.catch(() => {}).then(async () => {
    const result = await api.action({ action: "clear_appearance_preview" }, token);
    if (result.state) applyState(result.state, { speakEvents: false });
  });
  return appearancePreviewTask;
}

function expireSettingsSession() {
  remoteSettingsDialogOpen = false;
  keyCaptureAction = "";
  stopMusicTest();
  restoreSavedAppearance();
  appearancePreviewDirty = false;
  clearRfLearnPolling();
  clearRfLearnTimeout();
  pendingRfLearn = null;
  settingsConfig = {};
  rfReceiverDraft = null;
  rfSlotDrafts = {};
  rfDraftBindings = {};
  musicSelectedItemDraft = null;
  settingsHydrated = false;
  rememberSettingsToken("");
  document.querySelector("[data-remote-settings-dialog]")?.classList.remove("open");
  document.querySelectorAll("input[name='hotspotPassword'], input[name='settingsPassword'], input[name='finishPassword'], [data-wifi-password]").forEach((input) => { input.value = ""; });
  const network = document.querySelector("[data-network-status]");
  if (network) network.textContent = "";
}

async function closeRemoteSettingsDialog() {
  cancelPendingRfLearn("学习已取消");
  const token = settingsToken;
  expireSettingsSession();
  if (token) {
    try { await withTimeout(clearAppearancePreview(token), 4000, "预览清理超时"); } catch (error) {}
    try { await api.settingsLogout(token); } catch (error) {}
  }
  if (settingsReturnTarget === "scoreboard") window.location.href = "/scoreboard";
}

function renderSettingsStatus() {
  const status = currentState?.deviceSettingsStatus;
  const output = document.querySelector("[data-device-settings-result]");
  if (output) {
    output.textContent = status?.message || "";
    output.classList.toggle("error", status?.status === "error");
  }

}

function collectSettingsPayload(form) {
  const payload = {
    action: "update_settings",
    _resultSelector: form.classList.contains("music-settings-form") ? "[data-music-save-result]" : "[data-save-result]",
  };
  if (form.durationMinutes) payload.durationMinutes = form.durationMinutes.value;
  if (form.voiceProfile) payload.voiceProfile = form.voiceProfile.value || "female";
  if (form.voicePlaybackRate) payload.voicePlaybackRate = form.voicePlaybackRate.value || DEFAULT_GAMEPLAY_PLAYBACK_RATE;
  if (form.systemVolumePercent) payload.systemVolumePercent = normalizeSystemVolumePercent(form.systemVolumePercent.value);
  if (form.audioOutputMode) payload.audioOutputMode = form.audioOutputMode.value || "auto";
  if (form.musicEnabled) payload.musicEnabled = form.musicEnabled.checked;
  if (form.selectedMusicTrack && musicTracksLoaded) payload.selectedMusicItem = musicTrackIdFromForm(form);
  if (form.musicMode) payload.musicMode = form.musicMode.value || "random";
  if (form.musicVolumePercent) payload.musicVolumePercent = normalizeMusicVolumePercent(form.musicVolumePercent.value);
  if (form.musicAutoPlayDuringMatch) payload.musicAutoPlayDuringMatch = form.musicAutoPlayDuringMatch.checked;
  if (form.musicStopWhenMatchEnds) payload.musicStopWhenMatchEnds = form.musicStopWhenMatchEnds.checked;
  if (form.musicDuckDuringSpeech) payload.musicDuckDuringSpeech = form.musicDuckDuringSpeech.checked;
  if (form.musicDuckPercent) payload.musicDuckPercent = normalizeMusicDuckPercent(form.musicDuckPercent.value);
  if (form.titleColor) payload.titleColor = normalizeHexColor(form.titleColor.value);
  if (form.titleFontScale) payload.titleFontScale = normalizeTitleFontScale(form.titleFontScale.value);
  if (form.teamNameAutoSize) payload.teamNameAutoSize = form.teamNameAutoSize.checked;
  if (form.teamNameScale) payload.teamNameScale = normalizeTeamNameScale(form.teamNameScale.value);
  if (form.tableMarkerAutoSize) payload.tableMarkerAutoSize = form.tableMarkerAutoSize.checked;
  if (form.tableMarkerScale) payload.tableMarkerScale = normalizeTableMarkerScale(form.tableMarkerScale.value);
  if (form.weatherLocation) payload.weatherLocation = form.weatherLocation.value || "";
  if (form.weatherLatitude) payload.weatherLatitude = form.weatherLatitude.value || "";
  if (form.weatherLongitude) payload.weatherLongitude = form.weatherLongitude.value || "";
  if (form.allowScoringWhenPaused) payload.allowScoringWhenPaused = form.allowScoringWhenPaused.checked;
  if (form.finishPassword) payload.finishPassword = form.finishPassword.value.replace(/\D/g, "").slice(0, 6);
  if (form.settingsPassword) payload.settingsPassword = form.settingsPassword.value.replace(/\D/g, "").slice(0, 6);
  return payload;
}

function validateWeatherLocation(form) {
  const location = form.weatherLocation?.value.trim() || "";
  const latitude = form.weatherLatitude?.value.trim() || "";
  const longitude = form.weatherLongitude?.value.trim() || "";
  if (!location || (latitude && longitude)) return true;

  const resultEl = document.querySelector("[data-save-result]");
  if (resultEl) {
    resultEl.textContent = "请先从天气搜索结果中选择位置，或清空位置使用自动定位";
    resultEl.classList.add("error");
  }
  form.weatherLocation?.focus();
  return false;
}

async function saveSettings(pendingPayload) {
  if (settingsSaveInFlight) return;
  if (!settingsToken) { openSettingsDialog(); return; }
  settingsSaveInFlight = true;
  const requestToken = settingsToken;
  const { _resultSelector, ...payload } = pendingPayload;
  const savedPreviewRevision = appearancePreviewRevision;
  const selector = _resultSelector || "[data-save-result]";
  const output = document.querySelector(selector);
  if (output) { output.textContent = "正在保存…"; output.classList.remove("error"); }
  rememberVisibleRfReceiverDraft();
  rememberVisibleRfSlotDraft();
  try {
    if (Object.prototype.hasOwnProperty.call(payload, "titleColor")) await appearancePreviewTask.catch(() => {});
    const result = await api.action(payload, requestToken);
    if (requestToken !== settingsToken || !remoteSettingsDialogOpen) return;
    if (result.requiresSettingsLogin) { expireSettingsSession(); openSettingsDialog(); return; }
    if (result.state) applyState(result.state, { speakEvents: false });
    if (!result.ok) {
      if (output) { output.textContent = result.message || "保存失败"; output.classList.add("error"); }
      return;
    }
    if (payload.action === "update_rf_remote_slot" || payload.action === "clear_rf_remote_slot") {
      delete rfDraftBindings[payload.slotId || activeRfTab];
      delete rfSlotDrafts[payload.slotId || activeRfTab];
      if (pendingRfLearn?.slotId === (payload.slotId || activeRfTab)) cancelPendingRfLearn("学习已取消");
    }
    if (payload.action === "update_rf_settings") rfReceiverDraft = null;
    if (Object.prototype.hasOwnProperty.call(payload, "selectedMusicItem") || payload.action === "delete_music_item") musicSelectedItemDraft = null;
    if (payload.action === "delete_music_item") {
      if (musicTracksRequest) await musicTracksRequest;
      await loadMusicTracks({ force: true });
    }
    const session = await api.settingsSession();
    if (requestToken !== settingsToken || !remoteSettingsDialogOpen) return;
    if (!session.ok) { expireSettingsSession(); openSettingsDialog(); return; }
    settingsConfig = session.settings || {};
    if (session.state) currentState = session.state;
    renderSettings();
    if (Object.prototype.hasOwnProperty.call(payload, "selectedMusicItem") || payload.action === "delete_music_item") {
      renderMusicSettings({ hydrate: true });
    }
    if (payload.action === "update_rf_settings" || payload.action === "update_rf_remote_slot" || payload.action === "clear_rf_remote_slot") {
      renderRfSettings({ captureDrafts: false });
    }
    if (Object.prototype.hasOwnProperty.call(payload, "titleColor")) {
      savedAppearanceStyle = appearanceStyleFromState(payload);
      if (appearancePreviewRevision === savedPreviewRevision) appearancePreviewDirty = false;
    }
    if (Object.prototype.hasOwnProperty.call(payload, "hotspotSsid")) loadNetworkStatus();
    renderKeyBindings();
    document.querySelectorAll("input[name='settingsPassword'], input[name='finishPassword']").forEach((input) => { input.value = ""; });
    const resultOutput = document.querySelector(selector);
    if (resultOutput) { resultOutput.textContent = result.message; resultOutput.classList.remove("error"); }
  } catch (error) {
    if (output) { output.textContent = "保存未完成，请重试"; output.classList.add("error"); }
  } finally {
    settingsSaveInFlight = false;
  }
}

async function saveKeyBindingFromEvent(event) {
  const spec = keyBindingSpecById[keyCaptureAction];
  if (!spec) return;
  const bindingAction = spec.id;
  keyCaptureAction = "";
  const result = await sendAction({
    action: "update_key_binding",
    bindingAction,
    code: event.code || "",
    key: event.key || "",
    label: keyLabelFromEvent(event),
  }, false);
  const output = document.querySelector("[data-keyboard-save-result]");
  if (output) {
    output.textContent = result.message || (result.ok ? "按键映射已保存" : "按键映射失败");
    output.classList.toggle("error", !result.ok);
  }
  renderKeyBindings();
}

function openSwapTeamDialog() {
  swapTeamDialogOpen = true;
  document.querySelector("[data-swap-team-dialog]")?.classList.add("open");
}

function closeSwapTeamDialog() {
  swapTeamDialogOpen = false;
  document.querySelector("[data-swap-team-dialog]")?.classList.remove("open");
}

function openEditTeamDialog(team) {
  editTeamTarget = team === "white" ? "white" : "red";
  editTeamDialogOpen = true;
  const isWhite = editTeamTarget === "white";
  const currentName = isWhite ? currentState?.whiteTeam : currentState?.redTeam;
  const dialog = document.querySelector("[data-edit-team-dialog]");
  const title = document.querySelector("[data-edit-team-title]");
  const input = document.querySelector("[data-edit-team-input]");
  if (title) title.textContent = isWhite ? "修改白队队名" : "修改红队队名";
  if (input) input.value = currentName || "";
  dialog?.classList.add("open");
  window.setTimeout(() => input?.focus(), 0);
}

function closeEditTeamDialog() {
  editTeamDialogOpen = false;
  editTeamTarget = "";
  document.querySelector("[data-edit-team-dialog]")?.classList.remove("open");
}

function saveEditedTeamName() {
  const input = document.querySelector("[data-edit-team-input]");
  const name = input ? input.value.trim() : "";
  sendAction({ action: "set_team_name", team: editTeamTarget, name });
  precacheTeamNameAudio(editTeamTarget, name);
  closeEditTeamDialog();
}

function openEditTitleDialog() {
  editTitleDialogOpen = true;
  const dialog = document.querySelector("[data-edit-title-dialog]");
  const input = document.querySelector("[data-edit-title-input]");
  if (input) input.value = currentState?.title || "";
  dialog?.classList.add("open");
  window.setTimeout(() => input?.focus(), 0);
}

function closeEditTitleDialog() {
  editTitleDialogOpen = false;
  document.querySelector("[data-edit-title-dialog]")?.classList.remove("open");
}

function saveEditedTitle() {
  const input = document.querySelector("[data-edit-title-input]");
  const title = input ? input.value.trim() : "";
  sendAction({ action: "set_title", title });
  closeEditTitleDialog();
}

function confirmSwapTeam() {
  sendAction({ action: "swap_team_names" });
  closeSwapTeamDialog();
}

async function tryFinishWithPassword() {
  if (finishVerifyInFlight || finishPassword.length < finishPasswordLength()) return;
  finishVerifyInFlight = true;
  const wasAlreadyFinished = Boolean(currentState?.matchFinished);
  const resultEl = document.querySelector("[data-finish-result]");
  if (resultEl) {
    resultEl.textContent = "正在检查...";
    resultEl.classList.remove("error");
  }
  try {
    const result = await sendAction({ action: "finish", password: finishPassword }, false);
    if (result.ok) {
      const snapshot = result.finishedMatch || currentState;
      closeFinishDialog();
      if (wasAlreadyFinished) {
        finishVerifyInFlight = false;
        finishPassword = "";
        advanceToNextMatchWithTransition();
      } else {
        playFinishThenAdvance(snapshot, { openingKey: "match_finished" });
      }
    } else {
      finishVerifyInFlight = false;
      finishPassword = "";
      closeFinishDialog();
      speakWithError("密码错误");
      const input = document.querySelector("[data-finish-password]");
      if (input) input.value = "";
      if (resultEl) {
        resultEl.textContent = "密码错误";
        resultEl.classList.add("error");
      }
    }
  } catch (error) {
    finishVerifyInFlight = false;
    finishPassword = "";
    closeFinishDialog();
    playPromptAudio(getErrorPromptAudio(), "Error prompt");
    const input = document.querySelector("[data-finish-password]");
    if (input) input.value = "";
    if (resultEl) {
      resultEl.textContent = "校验失败";
      resultEl.classList.add("error");
    }
  }
}

function isEditableTarget(target) {
  if (!target) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

function handlePasswordKey(event) {
  const digit = event.key >= "0" && event.key <= "9" ? event.key : "";
  if (swapTeamDialogOpen) {
    if (event.key === "Enter" || event.code === "NumpadEnter") confirmSwapTeam();
    if (event.key === "Backspace" || event.key === "Escape") closeSwapTeamDialog();
    return true;
  }
  if (editTeamDialogOpen) {
    if (event.key === "Enter" || event.code === "NumpadEnter") saveEditedTeamName();
    if (event.key === "Escape") closeEditTeamDialog();
    return event.key === "Enter" || event.code === "NumpadEnter" || event.key === "Escape";
  }
  if (editTitleDialogOpen) {
    if (event.key === "Enter" || event.code === "NumpadEnter") saveEditedTitle();
    if (event.key === "Escape") closeEditTitleDialog();
    return event.key === "Enter" || event.code === "NumpadEnter" || event.key === "Escape";
  }
  if (finishDialogOpen) {
    if (eventMatchesBindingSpec(event, keyBindingSpecById.finish_dialog)) return closeFinishDialog();
    if (eventMatchesBindingSpec(event, keyBindingSpecById.finish_cancel)) return closeFinishDialog();
    if (event.key === "Escape") return closeFinishDialog();
    if (digit && finishPassword.length < finishPasswordLength()) finishPassword += digit;
    if (event.key === "Backspace") {
      finishPassword = finishPassword.slice(0, -1);
      finishVerifyInFlight = false;
      const result = document.querySelector("[data-finish-result]");
      if (result) {
        result.textContent = "";
        result.classList.remove("error");
      }
    }
    const input = document.querySelector("[data-finish-password]");
    if (input) input.value = finishPassword;
    if (finishPassword.length >= finishPasswordLength()) tryFinishWithPassword();
    return true;
  }
  if (settingsDialogOpen) {
    if (event.key === "Escape") { closeSettingsDialog(); return true; }
    if (settingsEntryInFlight) return true;
    if (digit && settingsPassword.length < settingsPasswordLength()) settingsPassword += digit;
    if (event.key === "Backspace") settingsPassword = settingsPassword.slice(0, -1);
    const input = document.querySelector("[data-settings-password]");
    if (input) input.value = settingsPassword;
    if (settingsPassword.length >= settingsPasswordLength()) tryEnterSettings();
    return true;
  }

  return false;
}

document.addEventListener("keydown", (event) => {
  if (keyCaptureAction) {
    event.preventDefault();
    saveKeyBindingFromEvent(event);
    return;
  }
  if (settingsDialogOpen && isEditableTarget(event.target)) {
    if (event.key === "Escape") { event.preventDefault(); closeSettingsDialog(); }
    if (event.key === "Enter") event.preventDefault();
    return;
  }
  if (editTitleDialogOpen && isEditableTarget(event.target)) {
    if (event.key === "Enter" || event.code === "NumpadEnter") {
      event.preventDefault();
      saveEditedTitle();
    } else if (event.key === "Escape") {
      event.preventDefault();
      closeEditTitleDialog();
    }
    return;
  }
  if (editTeamDialogOpen && isEditableTarget(event.target)) {
    if (event.key === "Enter" || event.code === "NumpadEnter") {
      event.preventDefault();
      saveEditedTeamName();
    } else if (event.key === "Escape") {
      event.preventDefault();
      closeEditTeamDialog();
    }
    return;
  }
  if (remoteSettingsDialogOpen && event.key === "Escape" && !isEditableTarget(event.target)) {
    event.preventDefault();
    closeRemoteSettingsDialog();
    return;
  }
  if (remoteSettingsDialogOpen && isEditableTarget(event.target)) {
    return;
  }
  if (remoteSettingsDialogOpen) {
    event.preventDefault();
    return;
  }
  if (!finishDialogOpen && !settingsDialogOpen && !swapTeamDialogOpen && !editTeamDialogOpen && !editTitleDialogOpen && !remoteSettingsDialogOpen && isEditableTarget(event.target)) {
    return;
  }
  if (["Backspace", "Tab", "Enter", "+", "-", "*", "/"].includes(event.key) || isMappedKeyboardEvent(event)) {
    event.preventDefault();
  }
  if (handlePasswordKey(event)) return;
  const mapped = keyboardActionForEvent(event);
  if (mapped) runKeyboardAction(mapped);
});

document.addEventListener("click", (event) => {
  if (remoteFinishPlaybackLocked && document.querySelector("[data-remote]") && event.target.closest(".results-link")) {
    event.preventDefault();
    return;
  }
  const target = event.target.closest("[data-action]");
  if (!target) return;
  const action = target.dataset.action;
  if (remoteFinishPlaybackLocked && document.querySelector("[data-remote]")) {
    event.preventDefault();
    return;
  }
  if (shouldIgnoreGuardedAction(action)) {
    event.preventDefault();
    return;
  }
  if (action === "finish-dialog") return openFinishDialog();
  if (action === "ten-second-countdown") return startTenSecondCountdown();
  if (action === "edit-title-dialog") return openEditTitleDialog();
  if (action === "edit-team-dialog") return openEditTeamDialog(target.dataset.team);
  if (action === "swap-team-dialog") return openSwapTeamDialog();
  if (action === "settings-dialog") return openSettingsDialog();
  if (action === "remote-settings-dialog") return openRemoteSettingsDialog();
  if (action === "close-finish") return closeFinishDialog();
  if (action === "close-settings") return closeSettingsDialog();
  if (action === "close-remote-settings") return closeRemoteSettingsDialog();
  if (action === "close-swap-team") return closeSwapTeamDialog();
  if (action === "close-edit-team") return closeEditTeamDialog();
  if (action === "close-edit-title") return closeEditTitleDialog();
  if (action === "select-weather-location") return selectWeatherLocation(target);
  if (action === "select-result-date") return selectResultDate(target.dataset.date);
  if (action === "open-result-match") return openResultMatch(target.dataset.matchId);
  if (action === "enable-scoreboard-sound") return enableScoreboardSound();
  if (action === "settings-tab") return switchSettingsTab(target.dataset.settingsTab || "general");
  if (action === "rf-device-tab") {
    activeRfTab = target.dataset.rfTab || "rf1";
    renderRfSettings();
    return;
  }
  if (action === "scan-wifi") return scanWifiNetworks();
  if (action === "select-wifi") return selectWifiNetwork(target);
  if (action === "connect-wifi") return connectSelectedWifi();
  if (action === "reset-hotspot-defaults") return resetHotspotDefaults(target);
  if (action === "capture-key-binding") {
    cancelPendingRfLearn("学习已取消");
    keyCaptureAction = target.dataset.bindingAction || "";
    renderKeyBindings();
    return;
  }
  if (action === "learn-rf-binding") {
    beginRfBindingLearn(target);
    return;
  }
  if (action === "clear-rf-binding") {
    if (pendingRfLearn?.slotId === (target.dataset.slotId || activeRfTab)) {
      cancelPendingRfLearn("学习已取消");
    }
    clearRfBindingRow(target.closest("[data-rf-binding-row]"));
    setRfResult("已清除，点击保存后生效");
    return;
  }
  if (action === "clear-rf-slot") {
    if (!window.confirm("清除这个遥控器的全部按键？")) return;
    saveSettings({
      action: "clear_rf_remote_slot",
      slotId: target.dataset.slotId || activeRfTab,
      _resultSelector: "[data-rf-slot-result]",
    });
    return;
  }
  if (action === "clear-key-bindings") {
    if (!window.confirm("恢复键盘默认映射？")) return;
    saveSettings({
      action: "clear_key_bindings",
      _resultSelector: "[data-keyboard-save-result]",
    });
    return;
  }
  if (action === "toggle-rf-remote") {
    saveSettings({
      action: "update_rf_remote",
      id: target.dataset.rfId || "",
      enabled: target.dataset.rfEnabled === "1",
      _resultSelector: "[data-rf-save-result]",
    });
    return;
  }
  if (action === "rename-rf-remote") {
    const remote = (currentState?.rfRemotes || []).find((item) => item.id === target.dataset.rfId);
    const name = window.prompt("遥控器名称", remote?.name || "遥控器");
    if (!name) return;
    saveSettings({
      action: "update_rf_remote",
      id: target.dataset.rfId || "",
      name,
      _resultSelector: "[data-rf-save-result]",
    });
    return;
  }
  if (action === "delete-rf-remote") {
    if (!window.confirm("删除这个遥控器？")) return;
    saveSettings({
      action: "delete_rf_remote",
      id: target.dataset.rfId || "",
      _resultSelector: "[data-rf-save-result]",
    });
    return;
  }
  if (action === "simulate-rf-signal") {
    const firstBinding = rfSlots().flatMap((slot) => Object.values(slot.bindings || {}))[0] || {};
    const address = target.dataset.rfAddress || firstBinding.address || "";
    sendAction({
      action: "simulate_rf_signal",
      address,
      button: target.dataset.rfButton || "+",
      raw: target.dataset.rfRaw || firstBinding.raw || "",
    }, false).then((result) => {
      currentState = result.state;
      renderRfSettings();
      setRfResult(rfStatusLabels[result.message] || result.message, !result.ok);
    });
    return;
  }
  if (action === "reset-title-color") {
    const form = target.closest("[data-settings-form]");
    if (form?.titleColor) {
      form.titleColor.value = DEFAULT_TITLE_COLOR;
      previewTitleStyle(form);
    }
    return;
  }
  if (action === "title-size-down") {
    stepTitleFontScale(target.closest("[data-settings-form]"), -0.05);
    return;
  }
  if (action === "title-size-up") {
    stepTitleFontScale(target.closest("[data-settings-form]"), 0.05);
    return;
  }
  if (action === "team-name-size-down") {
    stepTeamNameScale(target.closest("[data-settings-form]"), -0.05);
    return;
  }
  if (action === "team-name-size-up") {
    stepTeamNameScale(target.closest("[data-settings-form]"), 0.05);
    return;
  }
  if (action === "system-volume-down") {
    stepSystemVolume(target.closest("[data-settings-form]"), -5);
    return;
  }
  if (action === "system-volume-up") {
    stepSystemVolume(target.closest("[data-settings-form]"), 5);
    return;
  }
  if (action === "test-system-volume") {
    previewSystemVolume(target.closest("[data-settings-form]"));
    playPromptAudio(getAlertPromptAudio(), "Volume test prompt").then(() => speak("声音测试"));
    return;
  }
  if (action === "test-music") {
    const form = target.closest("[data-settings-form]");
    if (musicTestPlaying) stopMusicTest();
    else startMusicTest(form);
    return;
  }
  if (action === "delete-music-item") {
    const form = target.closest("[data-settings-form]");
    const item = musicItemForId(form?.selectedMusicTrack?.value || "");
    if (!item || item.deletable === false) return;
    const itemTypeText = item.type === "directory" ? "目录" : "音乐";
    if (!window.confirm(`确定删除当前${itemTypeText}：${item.name || item.fileName}？`)) return;
    saveSettings({
      action: "delete_music_item",
      musicItemId: item.id,
      _resultSelector: "[data-music-save-result]",
    });
    return;
  }
  if (action === "table-marker-size-down") {
    stepTableMarkerScale(target.closest("[data-settings-form]"), -0.05);
    return;
  }
  if (action === "table-marker-size-up") {
    stepTableMarkerScale(target.closest("[data-settings-form]"), 0.05);
    return;
  }
  if (action === "confirm-swap-team") return confirmSwapTeam();
  if (action === "toggle_timer" && currentState?.timeExpired && !currentState?.running && !currentState?.matchFinished) return;
  if (action === "toggle_timer" && currentState?.matchFinished) {
    advanceToNextMatchWithTransition();
    return;
  }
  const payload = { action };
  if (target.dataset.ball) payload.ball = Number(target.dataset.ball);
  if (document.querySelector("[data-remote]")) sendRemoteAction(payload);
  else sendAction(payload, action !== "toggle_music");
});

document.addEventListener("input", (event) => {
  const rateInput = event.target.closest("input[name='voicePlaybackRate']");
  if (rateInput) updateVoicePlaybackRateOutput(rateInput.form);

  const systemVolumeInput = event.target.closest("input[name='systemVolumePercent']");
  if (systemVolumeInput) previewSystemVolume(systemVolumeInput.form);

  const musicControl = event.target.closest("input[name='musicVolumePercent'], input[name='musicDuckPercent'], input[name='musicEnabled'], input[name='musicAutoPlayDuringMatch'], input[name='musicStopWhenMatchEnds'], input[name='musicDuckDuringSpeech'], input[name='musicMode'], select[name='selectedMusicTrack']");
  if (musicControl) {
    if (musicControl.name === "selectedMusicTrack") {
      musicSelectedItemDraft = musicControl.value;
      if (musicTestPlaying) stopMusicTest();
    }
    previewMusicSettings(musicControl.form);
  }

  const titleColorInput = event.target.closest("input[name='titleColor']");
  if (titleColorInput) previewTitleStyle(titleColorInput.form);

  const teamNameAutoInput = event.target.closest("input[name='teamNameAutoSize']");
  if (teamNameAutoInput) {
    updateTeamNameControls(teamNameAutoInput.form);
    previewScoreboardStyle(teamNameAutoInput.form);
  }

  const tableMarkerAutoInput = event.target.closest("input[name='tableMarkerAutoSize']");
  if (tableMarkerAutoInput) {
    updateTableMarkerControls(tableMarkerAutoInput.form);
    previewTableMarkerStyle(tableMarkerAutoInput.form);
  }

  const weatherInput = event.target.closest("[data-weather-location-input]");
  if (weatherInput) {
    scheduleWeatherSearch(weatherInput);
    return;
  }
  const finishInput = event.target.closest("[data-finish-password]");
  if (finishInput) {
    if (finishInput.value.includes("*")) {
      closeFinishDialog();
      return;
    }
    finishPassword = finishInput.value.replace(/\D/g, "").slice(0, finishPasswordLength());
    finishInput.value = finishPassword;
    finishVerifyInFlight = false;
    const result = document.querySelector("[data-finish-result]");
    if (result) {
      result.textContent = "";
      result.classList.remove("error");
    }
    if (finishPassword.length >= finishPasswordLength()) tryFinishWithPassword();
    return;
  }
  const numericPasswordInput = event.target.closest("input[name='finishPassword'], input[name='settingsPassword']");
  if (numericPasswordInput) {
    numericPasswordInput.value = numericPasswordInput.value.replace(/\D/g, "").slice(0, 6);
    return;
  }
  const settingsInput = event.target.closest("[data-settings-password]");
  if (settingsInput && settingsDialogOpen && !settingsEntryInFlight) {
    settingsPassword = settingsInput.value.replace(/\D/g, "").slice(0, settingsPasswordLength());
    settingsInput.value = settingsPassword;
    if (settingsPassword.length >= settingsPasswordLength()) tryEnterSettings();
  }
});

document.addEventListener("change", (event) => {
  const musicControl = event.target.closest("input[name='musicEnabled'], input[name='musicAutoPlayDuringMatch'], input[name='musicStopWhenMatchEnds'], input[name='musicDuckDuringSpeech'], input[name='musicMode'], select[name='selectedMusicTrack']");
  if (musicControl) {
    if (musicControl.name === "selectedMusicTrack") {
      musicSelectedItemDraft = musicControl.value;
      if (musicTestPlaying) stopMusicTest();
    }
    previewMusicSettings(musicControl.form);
    return;
  }
  const rfReceiverType = event.target.closest("select[name='receiverType']");
  if (rfReceiverType) {
    updateRfReceiverFields(rfReceiverType.form);
    return;
  }
  const yearSelect = event.target.closest("[data-results-year]");
  if (yearSelect) {
    resultsYear = Number(yearSelect.value);
    loadResultsMonth();
    return;
  }
  const monthSelect = event.target.closest("[data-results-month]");
  if (monthSelect) {
    resultsMonth = Number(monthSelect.value);
    loadResultsMonth();
  }
});

document.addEventListener("pointerdown", (event) => {
  vibrateRemoteTap(event);
  const dialog = event.target.closest("[data-result-detail-dialog]");
  if (dialog && event.target === dialog) closeResultDetail();
});

document.addEventListener("submit", async (event) => {
  const editTitleForm = event.target.closest("[data-edit-title-form]");
  if (editTitleForm) {
    event.preventDefault();
    saveEditedTitle();
    return;
  }

  const editTeamForm = event.target.closest("[data-edit-team-form]");
  if (editTeamForm) {
    event.preventDefault();
    saveEditedTeamName();
    return;
  }

  const networkForm = event.target.closest("[data-network-settings-form]");
  if (networkForm) {
    event.preventDefault();
    if (!validateNetworkSettings(networkForm)) return;
    saveSettings(collectNetworkSettingsPayload(networkForm));
    return;
  }

  const rfSettingsForm = event.target.closest("[data-rf-settings-form]");
  if (rfSettingsForm) {
    event.preventDefault();
    setRfResult("");
    saveSettings(collectRfSettingsPayload(rfSettingsForm));
    return;
  }

  const rfSlotForm = event.target.closest("[data-rf-slot-form]");
  if (rfSlotForm) {
    event.preventDefault();
    setRfResult("");
    saveSettings(collectRfSlotPayload(rfSlotForm));
    return;
  }

  const form = event.target.closest("[data-settings-form]");
  if (!form) return;
  event.preventDefault();
  const resultEl = form.classList.contains("music-settings-form")
    ? form.querySelector("[data-music-save-result]")
    : form.querySelector("[data-save-result]");
  if (resultEl) {
    resultEl.textContent = "";
    resultEl.classList.remove("error");
  }
  if (!validateWeatherLocation(form)) return;
  saveSettings(collectSettingsPayload(form));
});

window.addEventListener("resize", () => {
  if (currentState?.titleFontScale) applyTitleFontScale(currentState.titleFontScale);
  applyTeamNameScale(currentState?.teamNameScale, currentState?.teamNameAutoSize);
  syncTableMarkerAutoSize(currentState?.tableMarkerAutoSize, currentState?.tableMarkerScale);
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden) sendMusicProgress();
});

window.addEventListener("pagehide", () => {
  sendMusicProgress({ keepalive: true });
  stopMusicTest();
  if (remoteSettingsDialogOpen && settingsToken) api.settingsLogout(settingsToken).catch(() => {});
});

initScreenWakeLock();
initResultsPage();
startStateEvents();
