import { runPupilExam, runTeachingTurn } from "./api.js";
import { APP_KEY, DEFAULT_MODEL, PRESET_TOPICS } from "./config.js";

const $ = (id) => document.getElementById(id);
const MOOD_EMOJI = { confused: "😵‍💫", curious: "🤔", excited: "🤩", proud: "🎓" };

const state = {
  apiKey: null,
  model: DEFAULT_MODEL,
  topic: "",
  lessonLog: [], // intentionally NOT named `history` to avoid shadowing window.history
  notes: [],
  confidence: 0,
  calls: 0,
  cost: 0,
  busy: false,
};

const els = {
  connect: $("polli-connect"),
  modelSelect: $("model-select"),
  costText: $("cost-text"),
  alertBar: $("alert-bar"),
  alertText: $("alert-text"),
  alertClose: $("alert-close"),
  authBanner: $("auth-banner"),
  topicInput: $("topic-input"),
  startBtn: $("start-btn"),
  examBtn: $("exam-btn"),
  presetStrip: $("preset-strip"),
  pipAvatar: $("pip-avatar"),
  moodBadge: $("mood-badge"),
  pipTopic: $("pip-topic"),
  confVal: $("conf-val"),
  chatFeed: $("chat-feed"),
  teachForm: $("teach-form"),
  teachInput: $("teach-input"),
  sendBtn: $("send-btn"),
  noteCount: $("note-count"),
  noteList: $("note-list"),
  examCard: $("exam-card"),
  examScore: $("exam-score"),
  examVerdict: $("exam-verdict"),
  examItems: $("exam-items"),
  examGap: $("exam-gap"),
};

function escapeHtml(s) {
  return String(s || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function showAlert(msg) {
  els.alertText.textContent = msg;
  els.alertBar.hidden = false;
}
function hideAlert() {
  els.alertBar.hidden = true;
}

function recordUsage({ calls, cost }) {
  state.calls += calls;
  state.cost += cost;
  els.costText.textContent = `${state.calls} ${state.calls === 1 ? "call" : "calls"} · $${state.cost.toFixed(4)}`;
}

function appendBubble(role, text) {
  const div = document.createElement("div");
  div.className = `msg-bubble ${role}`;
  div.textContent = text;
  els.chatFeed.appendChild(div);
  els.chatFeed.scrollTop = els.chatFeed.scrollHeight;
}

function renderNotes() {
  els.noteCount.textContent = `${state.notes.length} ${state.notes.length === 1 ? "note" : "notes"}`;
  if (state.notes.length === 0) {
    els.noteList.innerHTML = `<li class="empty-note">Pip hasn't written any notes yet.</li>`;
    return;
  }
  els.noteList.innerHTML = state.notes
    .map((n) => `<li class="note-item"><strong>${escapeHtml(n.title)}</strong>${escapeHtml(n.line)}</li>`)
    .join("");
}

function startLesson() {
  const topic = els.topicInput.value.trim();
  if (topic.length < 3) {
    showAlert("Pick or type a topic to teach Pip first.");
    els.topicInput.focus();
    return;
  }
  hideAlert();
  state.topic = topic;
  state.lessonLog = [];
  state.notes = [];
  state.confidence = 0;
  els.pipTopic.textContent = `Learning: ${topic}`;
  els.pipAvatar.textContent = "🤔";
  els.moodBadge.textContent = "Ready";
  els.confVal.textContent = "0%";
  els.chatFeed.innerHTML = "";
  appendBubble("pip", `Okay, teacher! I know literally nothing about "${topic}". Give me step one in your own words!`);
  els.teachInput.disabled = false;
  els.sendBtn.disabled = false;
  els.examBtn.disabled = true;
  els.examCard.hidden = true;
  renderNotes();
  els.teachInput.focus();
}

function syncConnect() {
  state.apiKey = els.connect?.apiKey || null;
  els.authBanner.hidden = Boolean(state.apiKey);
}

function init() {
  if (APP_KEY && els.connect) els.connect.setAttribute("app-key", APP_KEY);

  PRESET_TOPICS.forEach((t) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "topic-chip";
    b.textContent = t;
    b.addEventListener("click", () => {
      els.topicInput.value = t;
      startLesson();
    });
    els.presetStrip.appendChild(b);
  });

  els.modelSelect.addEventListener("change", () => {
    state.model = els.modelSelect.value;
  });
  els.alertClose.addEventListener("click", hideAlert);
  els.startBtn.addEventListener("click", startLesson);

  els.teachForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = els.teachInput.value.trim();
    if (!msg || !state.topic || state.busy) return;
    if (!state.apiKey) {
      showAlert("Connect Pollinations in the top-right first so Pip can listen.");
      return;
    }
    hideAlert();
    appendBubble("teacher", msg);
    els.teachInput.value = "";
    state.busy = true;
    els.sendBtn.disabled = true;
    els.examBtn.disabled = true;
    try {
      const turn = await runTeachingTurn({
        apiKey: state.apiKey,
        model: state.model,
        topic: state.topic,
        lessonLog: state.lessonLog,
        teacherMessage: msg,
        onUsage: recordUsage,
      });
      state.lessonLog.push({ role: "teacher", text: msg });
      state.lessonLog.push({ role: "pip", text: turn.reply });
      state.notes.push({ title: turn.noteTitle, line: turn.noteLine });
      state.confidence = turn.confidence;
      els.pipAvatar.textContent = MOOD_EMOJI[turn.mood] || "🤔";
      els.moodBadge.textContent = turn.mood;
      els.confVal.textContent = `${turn.confidence}%`;
      appendBubble("pip", turn.reply);
      renderNotes();
      els.examBtn.disabled = state.notes.length === 0;
    } catch (err) {
      showAlert(err.message || "Pip got distracted. Please try again.");
    } finally {
      state.busy = false;
      els.sendBtn.disabled = false;
      els.examBtn.disabled = state.notes.length === 0;
    }
  });

  els.examBtn.addEventListener("click", async () => {
    if (!state.topic || state.notes.length === 0 || state.busy) return;
    if (!state.apiKey) {
      showAlert("Connect Pollinations first to test Pip.");
      return;
    }
    hideAlert();
    state.busy = true;
    els.examBtn.disabled = true;
    els.examBtn.textContent = "TESTING…";
    try {
      const res = await runPupilExam({
        apiKey: state.apiKey,
        model: state.model,
        topic: state.topic,
        lessonLog: state.lessonLog,
        notes: state.notes,
        onUsage: recordUsage,
      });
      els.examCard.hidden = false;
      els.examScore.textContent = `${res.overallScore}%`;
      els.examVerdict.textContent = res.verdict;
      els.examItems.innerHTML = res.attempts
        .map(
          (a) => `
          <div class="exam-row ${a.passed ? "pass" : "fail"}">
            <strong>${a.passed ? "✓" : "✗"} ${escapeHtml(a.challenge)}</strong><br>
            “${escapeHtml(a.pipAttempt)}”<br>
            <small>${escapeHtml(a.reason)}</small>
          </div>`,
        )
        .join("");
      els.examGap.innerHTML = `<strong>Next thing to teach:</strong> ${escapeHtml(res.missingGap)}`;
    } catch (err) {
      showAlert(err.message || "Could not run Pip's exam.");
    } finally {
      state.busy = false;
      els.examBtn.disabled = false;
      els.examBtn.textContent = "TEST PIP →";
    }
  });

  if (els.connect) {
    els.connect.addEventListener("change", syncConnect);
    els.connect.addEventListener("connect", syncConnect);
    els.connect.addEventListener("disconnect", syncConnect);
    customElements.whenDefined("polli-connect").then(syncConnect);
  }
}

init();
