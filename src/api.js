import { MODELS } from "./config.js";

const API_URL = "https://gen.pollinations.ai/v1/chat/completions";

function estimateCost(model, usage) {
  const pricing = MODELS[model] || MODELS["openai/gpt-6-luna"];
  const p = Number(usage?.prompt_tokens || 0);
  const c = Number(usage?.completion_tokens || 0);
  return (p / 1_000_000) * pricing.inputPerMillion + (c / 1_000_000) * pricing.outputPerMillion;
}

function extractJsonObject(raw) {
  if (typeof raw !== "string") {
    throw new Error("Pip returned an empty note. Please try again.");
  }
  let cleaned = raw.trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  }
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error("Could not parse Pip's response JSON. Please try again.");
  }
}

function requireText(val, field, maxLen = 300) {
  if (typeof val !== "string" || val.trim().length < 2) {
    throw new Error(`Incomplete response (missing ${field}). Please try again.`);
  }
  return val.trim().slice(0, maxLen);
}

function requireScore(val, field) {
  const ok = typeof val === "number" || (typeof val === "string" && val.trim() !== "");
  const num = ok ? Number(val) : NaN;
  if (!Number.isFinite(num)) {
    throw new Error(`Incomplete response (missing ${field}). Please try again.`);
  }
  return Math.max(0, Math.min(100, Math.round(num)));
}

async function callJson({ apiKey, model, systemPrompt, userPrompt, maxTokens = 1600, onUsage }) {
  if (!apiKey) {
    const err = new Error("Connect your Pollinations account first.");
    err.code = "NOT_CONNECTED";
    throw err;
  }

  const response = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      response_format: { type: "json_object" },
      max_completion_tokens: maxTokens,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    }),
  });

  if (!response.ok) {
    let message = `Classroom API error (${response.status})`;
    if (response.status === 401 || response.status === 403) {
      message = "Session expired or lacks text access. Reconnect Pollinations.";
    } else if (response.status === 402) {
      message = "Quest credit or key budget exhausted. Adjust budget or reconnect.";
    } else {
      try {
        const body = await response.json();
        const detail = body?.error?.message || body?.message;
        if (typeof detail === "string" && detail.trim()) message = detail.trim();
      } catch {
        // Keep status message.
      }
    }
    const err = new Error(message);
    err.status = response.status;
    throw err;
  }

  const payload = await response.json();
  const cost = estimateCost(model, payload?.usage);
  if (typeof onUsage === "function") onUsage({ calls: 1, cost });
  const content = payload?.choices?.[0]?.message?.content;
  const rawText = Array.isArray(content)
    ? content.map((part) => part?.text || "").join("")
    : content;
  return extractJsonObject(rawText);
}

export async function runTeachingTurn({
  apiKey,
  model,
  topic,
  lessonLog,
  teacherMessage,
  onUsage,
}) {
  const transcript = lessonLog
    .map((entry) => `${entry.role === "teacher" ? "Teacher" : "Pip"}: ${entry.text}`)
    .join("\n");

  const parsed = await callJson({
    apiKey,
    model,
    systemPrompt: `You are Pip, a curious, playful, slightly literal AI apprentice who starts knowing NOTHING about "${topic}".
Your goal is to learn strictly from what the teacher just taught you — never secretly use outside knowledge!
Keep responses kid-friendly, never ask for real names or personal details.
Return STRICT JSON only.`,
    userPrompt: `Topic: "${topic}"
Prior lesson:
${transcript || "(Lesson just started.)"}

Teacher just said:
"${teacherMessage}"

Return JSON:
{
  "mood": "confused|curious|excited|proud",
  "reply": "1-2 short friendly sentences repeating what you think you heard and asking 1 sharp follow-up question",
  "noteTitle": "short 2-4 word notebook heading for what was just taught",
  "noteLine": "1 concise bullet sentence summarizing ONLY what the teacher actually explained (if unclear, say what's still confusing)",
  "confidence": 0-100
}`,
    maxTokens: 1400,
    onUsage,
  });

  const validMoods = new Set(["confused", "curious", "excited", "proud"]);
  const rawMood = String(parsed?.mood || "curious").trim().toLowerCase();

  return {
    mood: validMoods.has(rawMood) ? rawMood : "curious",
    reply: requireText(parsed?.reply, "Pip's reply", 320),
    noteTitle: requireText(parsed?.noteTitle, "note heading", 60),
    noteLine: requireText(parsed?.noteLine, "note summary", 200),
    confidence: requireScore(parsed?.confidence, "confidence"),
  };
}

export async function runPupilExam({ apiKey, model, topic, lessonLog, notes, onUsage }) {
  const teacherLines = lessonLog
    .filter((entry) => entry.role === "teacher")
    .map((entry, idx) => `${idx + 1}. "${entry.text}"`)
    .join("\n");
  const noteLines = notes.map((n) => `- ${n.title}: ${n.line}`).join("\n");

  const parsed = await callJson({
    apiKey,
    model,
    systemPrompt: `You are Pip taking a short 3-part test on "${topic}".
CRITICAL: Base your answers STRICTLY on what the teacher actually taught below. If the teacher skipped a detail or explained it vaguely, make an honest funny gap/mistake and score lower — never pretend you learned something that wasn't taught!
Kid-friendly, no personal info. Return STRICT JSON only.`,
    userPrompt: `Topic: "${topic}"
What the teacher taught:
${teacherLines}

Pip's notebook:
${noteLines}

Return JSON with 3 exam items (1: "Explain it simply", 2: "Try a tricky case", 3: "Avoid a common mistake"):
{
  "overallScore": 0-100,
  "verdict": "1 warm crisp sentence on how ready Pip is",
  "missingGap": "1 specific thing the teacher could clarify next",
  "attempts": [
    { "challenge": "Explain it simply", "pipAttempt": "Pip's real try using only taught facts", "passed": true, "reason": "1 short line why it passed or stumbled" },
    { "challenge": "Try a tricky case", "pipAttempt": "...", "passed": false, "reason": "..." },
    { "challenge": "Avoid a common mistake", "pipAttempt": "...", "passed": true, "reason": "..." }
  ]
}`,
    maxTokens: 2000,
    onUsage,
  });

  if (!Array.isArray(parsed?.attempts) || parsed.attempts.length < 3) {
    throw new Error("Pip returned an incomplete exam. Please try again.");
  }

  const attempts = parsed.attempts.slice(0, 3).map((a, idx) => ({
    challenge: requireText(a?.challenge, `challenge ${idx + 1}`, 80),
    pipAttempt: requireText(a?.pipAttempt, `Pip attempt ${idx + 1}`, 280),
    passed: Boolean(a?.passed),
    reason: requireText(a?.reason, `reason ${idx + 1}`, 180),
  }));

  return {
    overallScore: requireScore(parsed?.overallScore, "overall score"),
    verdict: requireText(parsed?.verdict, "exam verdict", 220),
    missingGap: requireText(parsed?.missingGap, "missing gap", 200),
    attempts,
  };
}
