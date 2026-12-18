/**
 * Law Library by Raja Umer — /api/chat serverless function (Vercel) + local handler (server.js).
 *
 * POST { "question": "...", "mode": "student" | "lawyer" }
 *   -> 200 { "answer": "...", "demo": boolean }
 *
 * Live AI: set OPENAI_API_KEY (preferred) or GEMINI_API_KEY in your
 * environment variables. Optional: OPENAI_MODEL, GEMINI_MODEL.
 * With no key, returns a clearly-labelled structured demo answer so the
 * app still works locally and in previews. Never hardcode secrets here.
 */

const SYSTEM_PROMPTS = {
  student: `You are Law Library by Raja Umer, a law tutor for law students. Answer the user's law question in EXACTLY this structure, using these markdown headings:
## Core Rule
## Key Principles
## Example / Application
## Exam Tip
Be accurate, concise and exam-focused. Cite leading cases/statutes where relevant, and note that rules vary by jurisdiction. End with one short line: "General legal information only — not legal advice."`,
  lawyer: `You are Law Library by Raja Umer, a drafting assistant for practicing lawyers. Respond to the user's matter in EXACTLY this structure, using these markdown headings:
## Issue Summary
## Applicable Law
## Drafting Points
## Next Steps
Be practical and precise: limitation, jurisdiction, evidence, and precise relief wording. Flag anything that must be verified. End with one short line: "General legal information only — not legal advice; verify before filing/serving."`,
};

function demoAnswer(question, mode) {
  const q = String(question || "").toLowerCase();
  const topic = q.includes("contract") ? "contract formation"
    : q.includes("neglig") || q.includes("tort") ? "negligence in tort"
    : q.includes("stare") || q.includes("precedent") ? "stare decisis and precedent"
    : q.includes("notice") ? "a legal notice"
    : q.includes("murder") || q.includes("homicide") ? "homicide offences"
    : "this area of law";
  const note = "(Demo/offline answer — set OPENAI_API_KEY or GEMINI_API_KEY in your environment for live AI; see README.)";
  if (mode === "lawyer") {
    return `## Issue Summary\nYou asked about ${topic}. ${note}\n\n## Applicable Law\nIdentify the governing statute, limitation period, and any mandatory pre-action notice for your jurisdiction before drafting.\n\n## Drafting Points\n- Name parties, dates and amounts precisely; attach supporting documents.\n- State the demand/relief in one unambiguous paragraph with a deadline.\n- Reserve all rights and remedies, including costs and interest.\n\n## Next Steps\nVerify facts with the client, check limitation, then serve by a mode that proves service.\n\nGeneral legal information only — not legal advice; verify before filing/serving.`;
  }
  return `## Core Rule\nThis question concerns ${topic}. ${note}\n\n## Key Principles\n- State the governing rule first, then its elements.\n- Support each element with the leading authority or statute.\n- Note exceptions and defences, and that rules vary by jurisdiction.\n\n## Example / Application\nApply the rule element-by-element to a short hypothetical, arguing both sides before concluding.\n\n## Exam Tip\nUse IRAC structure and spend most of your words on Application — that is where marks are earned.\n\nGeneral legal information only — not legal advice.`;
}

async function callOpenAI(question, mode) {
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: SYSTEM_PROMPTS[mode] },
        { role: "user", content: question },
      ],
      temperature: 0.4,
      max_tokens: 900,
    }),
  });
  if (!res.ok) throw new Error(`OpenAI API ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  const answer = data?.choices?.[0]?.message?.content?.trim();
  if (!answer) throw new Error("OpenAI returned an empty answer");
  return answer;
}

async function callGemini(question, mode) {
  const model = process.env.GEMINI_MODEL || "gemini-2.0-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPTS[mode] }] },
      contents: [{ role: "user", parts: [{ text: question }] }],
      generationConfig: { temperature: 0.4, maxOutputTokens: 900 },
    }),
  });
  if (!res.ok) throw new Error(`Gemini API ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  const answer = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("").trim();
  if (!answer) throw new Error("Gemini returned an empty answer");
  return answer;
}

/* Send JSON whether or not the platform added Express-style helpers
   (Vercel provides res.status().json(); plain Node does not). */
function sendJson(res, code, obj) {
  try {
    if (typeof res.status === "function" && typeof res.json === "function") {
      return res.status(code).json(obj);
    }
  } catch { /* fall through to plain Node response */ }
  res.statusCode = code;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(obj));
  return res;
}

/* Vercel usually parses a JSON body into req.body, but it can arrive as a
   string, a Buffer, or undefined (wrong/missing Content-Type). Handle all
   of those, including reading the raw request stream as a last resort. */
async function readBody(req) {
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === "string" && req.body.trim()) return JSON.parse(req.body);
  if (Buffer.isBuffer(req.body) && req.body.length) return JSON.parse(req.body.toString("utf8"));
  if (req && typeof req[Symbol.asyncIterator] === "function") {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    if (raw.trim()) return JSON.parse(raw);
  }
  return {};
}

export default async function handler(req, res) {
  // Any method other than POST gets a clean JSON 405 — never a crash/500.
  if (!req || req.method !== "POST") {
    if (res && typeof res.setHeader === "function") res.setHeader("Allow", "POST");
    return sendJson(res, 405, { error: "Method not allowed. Use POST." });
  }
  let body;
  try {
    body = await readBody(req);
  } catch {
    return sendJson(res, 400, { error: "Invalid JSON body." });
  }
  try {
    const question = String((body && body.question) || "").trim();
    const mode = body && body.mode === "lawyer" ? "lawyer" : "student";
    if (!question) return sendJson(res, 400, { error: "Missing 'question'." });
    if (question.length > 4000) return sendJson(res, 400, { error: "Question too long (max 4000 characters)." });

    // No API key is NOT an error: return a labelled demo answer with 200,
    // so the site never shows a 500 just because keys are not set yet.
    if (process.env.OPENAI_API_KEY) {
      return sendJson(res, 200, { answer: await callOpenAI(question, mode), demo: false, provider: "openai" });
    }
    if (process.env.GEMINI_API_KEY) {
      return sendJson(res, 200, { answer: await callGemini(question, mode), demo: false, provider: "gemini" });
    }
    return sendJson(res, 200, { answer: demoAnswer(question, mode), demo: true, provider: "demo" });
  } catch (err) {
    console.error("Law Library by Raja Umer /api/chat error:", err);
    return sendJson(res, 502, {
      error: "AI provider error. Check your API key/model environment variables, or unset them to use demo mode.",
      detail: String((err && err.message) || err).slice(0, 300),
    });
  }
}
