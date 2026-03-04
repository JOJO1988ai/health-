const STORAGE_KEY = "healthRecords";

const form = document.getElementById("health-form");
const historyList = document.getElementById("history-list");
const clearHistoryButton = document.getElementById("clear-history");

const ocrButton = document.getElementById("ocr-button");
const ocrImageInput = document.getElementById("oura-image");
const ocrStatus = document.getElementById("ocr-status");
const ocrRaw = document.getElementById("ocr-raw");

const latest = {
  date: document.getElementById("latest-date"),
  steps: document.getElementById("latest-steps"),
  water: document.getElementById("latest-water"),
  sleepHours: document.getElementById("latest-sleep-hours"),
  readiness: document.getElementById("latest-readiness"),
  sleepScore: document.getElementById("latest-sleep-score"),
  activityScore: document.getElementById("latest-activity-score"),
  advice: document.getElementById("advice"),
};

function todayDateString() {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  const local = new Date(now.getTime() - offset * 60 * 1000);
  return local.toISOString().slice(0, 10);
}

function getRecords() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
}

function saveRecords(records) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
}

function getAdvice(record) {
  const tips = [];

  if (record.steps < 8000) tips.push("歩数をあと少し増やすと活動量アップにつながります。");
  if (record.water < 1500) tips.push("水分摂取は1日1500ml以上を目安にしてみましょう。");
  if (record.sleepHours < 7) tips.push("睡眠時間は7時間以上を目標にすると体調管理に有効です。");

  if (record.oura.readiness && record.oura.readiness < 70) {
    tips.push("Readinessが低めです。今日は回復を優先して強度を調整しましょう。");
  }
  if (record.oura.sleepScore && record.oura.sleepScore < 70) {
    tips.push("Sleep Scoreが低めです。就寝時間を固定すると改善しやすいです。");
  }
  if (record.oura.activityScore && record.oura.activityScore < 70) {
    tips.push("Activity Scoreが低めです。短時間でも散歩や軽運動を追加しましょう。");
  }

  return tips.length
    ? tips.join(" ")
    : "素晴らしいです！今日の健康指標は目標を達成しています。";
}

function renderLatest(record) {
  if (!record) {
    latest.date.textContent = "-";
    latest.steps.textContent = "-";
    latest.water.textContent = "-";
    latest.sleepHours.textContent = "-";
    latest.readiness.textContent = "-";
    latest.sleepScore.textContent = "-";
    latest.activityScore.textContent = "-";
    latest.advice.textContent = "データを記録してアドバイスを確認しましょう。";
    return;
  }

  latest.date.textContent = record.date;
  latest.steps.textContent = `${record.steps.toLocaleString()} 歩`;
  latest.water.textContent = `${record.water.toLocaleString()} ml`;
  latest.sleepHours.textContent = `${record.sleepHours} 時間`;
  latest.readiness.textContent = record.oura.readiness ?? "-";
  latest.sleepScore.textContent = record.oura.sleepScore ?? "-";
  latest.activityScore.textContent = record.oura.activityScore ?? "-";
  latest.advice.textContent = getAdvice(record);
}

function renderHistory(records) {
  historyList.innerHTML = "";

  if (records.length === 0) {
    const li = document.createElement("li");
    li.className = "history-item";
    li.textContent = "まだ履歴がありません。";
    historyList.append(li);
    return;
  }

  records.forEach((record) => {
    const li = document.createElement("li");
    li.className = "history-item";
    li.innerHTML = `
      <strong>${record.date}</strong>
      <span>歩数: ${record.steps.toLocaleString()} 歩 / 水分: ${record.water.toLocaleString()} ml / 睡眠: ${record.sleepHours} 時間</span>
      <span>Oura - Readiness: ${record.oura.readiness ?? "-"}, Sleep: ${record.oura.sleepScore ?? "-"}, Activity: ${record.oura.activityScore ?? "-"}</span>
    `;
    historyList.append(li);
  });
}

function parseScore(text, label) {
  const pattern = new RegExp(`${label}[^0-9]{0,20}(100|[1-9]?\\d)`, "i");
  const match = text.match(pattern);
  return match ? Number(match[1]) : null;
}

async function runOcr() {
  const file = ocrImageInput.files?.[0];
  if (!file) {
    ocrStatus.textContent = "先に画像を選択してください。";
    return;
  }

  if (!window.Tesseract) {
    ocrStatus.textContent = "OCRライブラリの読み込みに失敗しました。";
    return;
  }

  ocrStatus.textContent = "OCR実行中...（数秒〜十数秒かかります）";

  const result = await window.Tesseract.recognize(file, "eng");
  const text = result.data.text.replace(/\s+/g, " ").trim();
  ocrRaw.textContent = text || "テキストを認識できませんでした。";

  const readiness = parseScore(text, "readiness");
  const sleepScore = parseScore(text, "sleep");
  const activityScore = parseScore(text, "activity");

  document.getElementById("oura-readiness").value = readiness ?? "";
  document.getElementById("oura-sleep").value = sleepScore ?? "";
  document.getElementById("oura-activity").value = activityScore ?? "";

  const found = [readiness, sleepScore, activityScore].filter((v) => v !== null).length;
  ocrStatus.textContent = found
    ? `OCR完了: ${found}件のスコアを入力欄へ反映しました。`
    : "OCR完了: スコア抽出に失敗しました。OCRテキストを確認してください。";
}

function toNumberOrNull(value) {
  return value === "" ? null : Number(value);
}

function handleSubmit(event) {
  event.preventDefault();

  const record = {
    date: document.getElementById("record-date").value,
    steps: Number(document.getElementById("steps").value),
    water: Number(document.getElementById("water").value),
    sleepHours: Number(document.getElementById("sleep-hours").value),
    oura: {
      readiness: toNumberOrNull(document.getElementById("oura-readiness").value),
      sleepScore: toNumberOrNull(document.getElementById("oura-sleep").value),
      activityScore: toNumberOrNull(document.getElementById("oura-activity").value),
    },
    createdAt: new Date().toISOString(),
  };

  const records = getRecords();
  const withoutSameDate = records.filter((entry) => entry.date !== record.date);
  const next = [record, ...withoutSameDate].sort((a, b) => b.date.localeCompare(a.date));

  saveRecords(next);
  renderLatest(next[0]);
  renderHistory(next);

  form.reset();
  document.getElementById("record-date").value = todayDateString();
}

function clearHistory() {
  localStorage.removeItem(STORAGE_KEY);
  renderLatest(null);
  renderHistory([]);
}

function initialize() {
  document.getElementById("record-date").value = todayDateString();

  const records = getRecords().sort((a, b) => b.date.localeCompare(a.date));
  renderLatest(records[0]);
  renderHistory(records);

  form.addEventListener("submit", handleSubmit);
  clearHistoryButton.addEventListener("click", clearHistory);
  ocrButton.addEventListener("click", runOcr);
}

initialize();
