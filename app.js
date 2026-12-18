/* Law Library by Raja Umer — standalone frontend (browser only).
   IMPORTANT: this is a classic browser script. Load it from index.html with
   <script src="app.js" defer></script>. Never rename it to app.mjs, never
   import it from server code, and never run it as a Vercel function —
   browsers provide window/document/localStorage, servers do not.
   The guard below makes executing it under Node a harmless no-op instead
   of a crash, as a safety net. */
(() => {
  "use strict";
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const startLawLibrary = () => {
/* Law Library by Raja Umer — standalone frontend.
   State persists in localStorage under one versioned key, with a clean shape
   that maps 1:1 onto the optional Postgres tables in database/schema.sql. */

/* Storage key intentionally kept as "qanoon.v1" (the app's former name) so
   existing users keep their saved history, questions and drafts after the
   rename to Law Library by Raja Umer. It is internal only, never displayed. */
const STORAGE_KEY = "qanoon.v1";
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const now = () => new Date().toISOString();
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------------- Seed / demo data ---------------- */
const FLASHCARDS = [
  ["Constitutional Law", "What is judicial review?", "The power of courts to examine laws and executive action for conformity with the constitution, and to declare inconsistent measures void."],
  ["Constitutional Law", "Distinguish a fundamental right from a directive principle.", "Fundamental rights are justiciable (enforceable by courts); directive principles guide policy-making and are generally non-justiciable."],
  ["Constitutional Law", "What is the doctrine of separation of powers?", "Legislative, executive and judicial functions are vested in distinct organs, each checking the others to prevent concentration of power."],
  ["Contract Law", "What are the essentials of a valid contract?", "Offer, acceptance, consideration, intention to create legal relations, capacity, free consent, and a lawful object."],
  ["Contract Law", "Offer vs. invitation to treat — key difference?", "An offer shows willingness to be bound on acceptance; an invitation to treat (e.g. goods on a shelf) merely invites others to make offers."],
  ["Contract Law", "What is consideration?", "Something of value exchanged by each party — an act, forbearance, or promise — given in return for the other party's promise."],
  ["Criminal Law", "What does mens rea mean?", "The mental element of a crime — intention, knowledge, recklessness or negligence — which must usually accompany the guilty act (actus reus)."],
  ["Criminal Law", "Murder vs. culpable homicide?", "Murder is culpable homicide committed with the specific intent/knowledge the statute defines as aggravated; lesser intent may reduce it to culpable homicide not amounting to murder."],
  ["Criminal Law", "What is the burden of proof in a criminal trial?", "The prosecution must prove guilt beyond reasonable doubt; the accused is presumed innocent until proven guilty."],
  ["Tort Law", "Elements of negligence?", "Duty of care, breach of that duty, causation, and resulting damage that is not too remote."],
  ["Tort Law", "What is the neighbour principle (Donoghue v Stevenson)?", "You must take reasonable care to avoid acts/omissions you can reasonably foresee would injure persons closely and directly affected by your conduct."],
  ["Tort Law", "Defamation: libel vs. slander?", "Libel is defamation in permanent form (writing/print); slander is in transient form (spoken words/gestures)."],
  ["Civil Procedure", "What is a plaint?", "The written statement of claim filed by a plaintiff setting out facts, cause of action, jurisdiction, valuation and the relief sought."],
  ["Civil Procedure", "What is res judicata?", "A matter once finally decided by a competent court between the same parties on the same issue cannot be re-litigated."],
  ["Civil Procedure", "Purpose of a legal notice before suit?", "To formally demand compliance/relief, give the other side a chance to settle, and create a record — sometimes a statutory precondition to suing."],
  ["Jurisprudence", "What is stare decisis?", "The doctrine that courts follow precedent: like cases should be decided alike, promoting certainty and consistency in the law."],
  ["Jurisprudence", "Ratio decidendi vs. obiter dictum?", "Ratio decidendi is the binding legal reason for the decision; obiter dictum is a remark not essential to the outcome and is only persuasive."],
  ["Jurisprudence", "Natural law vs. legal positivism?", "Natural law ties validity to morality/justice; positivism separates law as it is (enacted/recognised) from law as it ought to be."],
].map(([subject, q, a], i) => ({ id: "fc" + (i + 1), subject, q, a }));

const PROMPTS = [
  { id: "p1", subject: "Contract Law", prompt: "A shop displays a phone priced at Rs. 5,000 by mistake (intended Rs. 50,000). B insists on buying at the displayed price. Discuss whether a contract is formed.", hints: ["Invitation to treat", "Mistake", "Offer and acceptance"] },
  { id: "p2", subject: "Tort Law", prompt: "A driver speeds through a residential street and injures a child who ran out chasing a ball. The child's parent sues. Analyse liability.", hints: ["Duty of care", "Breach / standard of care", "Contributory negligence", "Causation"] },
  { id: "p3", subject: "Criminal Law", prompt: "X picks up Y's umbrella at a café honestly believing it is his own, and takes it home. Has X committed theft?", hints: ["Dishonest intention", "Mens rea", "Mistake of fact"] },
  { id: "p4", subject: "Constitutional Law", prompt: "A new law bans all public gatherings without prior police permission, with no time limit for deciding applications. Discuss its validity.", hints: ["Freedom of assembly", "Reasonable restrictions", "Proportionality", "Judicial review"] },
  { id: "p5", subject: "Civil Procedure", prompt: "A sues B for recovery of a loan. B says the same claim was dismissed last year between the same parties. Advise the court.", hints: ["Res judicata", "Cause of action", "Limitation"] },
  { id: "p6", subject: "Jurisprudence", prompt: "A judge feels a binding precedent produces an unjust result in the case before her. What options does stare decisis leave her?", hints: ["Distinguishing", "Per incuriam", "Hierarchy of courts"] },
];

const MATTER_TYPES = [
  { id: "legal-notice", icon: "✉️", name: "Legal Notice", desc: "Formal demand before proceedings" },
  { id: "plaint", icon: "📜", name: "Plaint / Petition Outline", desc: "Structured claim for court" },
  { id: "written-response", icon: "↩️", name: "Written Response", desc: "Reply to a claim or notice" },
  { id: "contract-clause", icon: "🤝", name: "Contract Clause", desc: "Draft a clear, enforceable clause" },
  { id: "case-summary", icon: "🧭", name: "Case Summary & Strategy", desc: "Facts, issues, risks, next steps" },
];

function seedState() {
  const t = now();
  return {
    version: 1,
    mode: "student",
    chatMode: "student",
    history: [
      { id: uid(), question: "What is the doctrine of stare decisis?", mode: "student", demo: true, createdAt: t,
        answer: "## Core Rule\nStare decisis means courts stand by decided cases: like cases should be decided alike.\n\n## Key Principles\n- Precedent promotes certainty, consistency and equality before the law.\n- Lower courts are bound by higher courts; a court may distinguish a precedent on its facts.\n\n## Example / Application\nIf a superior court has ruled on the same legal point, a trial court applies that ruling rather than deciding the point afresh.\n\n## Exam Tip\nAlways name the ratio decidendi of the precedent and explain why it does or does not bind on these facts." },
      { id: uid(), question: "What are the essentials of a valid contract?", mode: "student", demo: true, createdAt: t,
        answer: "## Core Rule\nA valid contract requires offer, acceptance, consideration, intention to create legal relations, capacity, free consent and a lawful object.\n\n## Key Principles\n- Acceptance must be unconditional and communicated.\n- Past consideration is generally no consideration.\n\n## Example / Application\nA agrees to sell a car to B for Rs. 2,000,000 and B accepts — offer, acceptance and consideration are all present.\n\n## Exam Tip\nWork through each essential in order; examiners award marks per element spotted." },
    ],
    saved: [
      { id: uid(), question: "What is the doctrine of stare decisis?", mode: "student", tags: ["Jurisprudence", "Precedent"], createdAt: t,
        answer: "## Core Rule\nStare decisis means courts stand by decided cases: like cases should be decided alike.\n\n## Key Principles\n- Precedent promotes certainty and consistency.\n- Courts may distinguish a precedent on its facts.\n\n## Example / Application\nA trial court follows a superior court's ruling on the same point of law.\n\n## Exam Tip\nIdentify the ratio decidendi first." },
      { id: uid(), question: "Elements of negligence in tort?", mode: "student", tags: ["Tort Law", "Exam"], createdAt: t,
        answer: "## Core Rule\nDuty of care, breach, causation and non-remote damage.\n\n## Key Principles\n- The neighbour principle (Donoghue v Stevenson) frames the duty.\n- Breach is judged against the reasonable person.\n\n## Example / Application\nA speeding driver who injures a pedestrian will usually owe and breach a duty of care.\n\n## Exam Tip\nApply each element to the facts separately; do not merge breach and causation." },
    ],
    flashcardProgress: {},
    iracAttempts: [],
    drafts: [
      { id: uid(), matterType: "Legal Notice", title: "Legal Notice — sample", createdAt: t,
        body: "LEGAL NOTICE (SAMPLE)\n\nOn behalf of: [Client name]\nTo: [Opposite party]\n\n1. Background\nOur client entered into an agreement dated [date] for [subject matter].\n\n2. Facts\nDespite repeated requests, the amount due remains unpaid.\n\n3. Demand\nYou are called upon to pay the outstanding amount within 14 days of receipt of this notice, failing which our client reserves the right to initiate proceedings at your risk as to costs.\n\n[This is a sample template. Edit every bracketed field before use.]" },
    ],
    studyDays: [new Date(Date.now() - 864e5 * 2).toDateString(), new Date(Date.now() - 864e5).toDateString(), new Date().toDateString()],
  };
}

/* ---------------- Safe browser storage ----------------
   localStorage/sessionStorage exist ONLY in a browser. On a server
   (Node.js / Vercel) they are undefined, and touching them crashes with
   "Cannot read properties of undefined (reading 'setItem')".
   This helper therefore:
   - checks we are in a browser before touching any storage,
   - wraps every access in try/catch (privacy mode, disabled storage,
     quota errors can all throw even in a browser), and
   - falls back to in-memory storage so save()/load/clear NEVER throw.
   Persistence still works normally in the browser. */
function createSafeStorage(name) {
  const memory = new Map();
  let backing = null;
  try {
    if (typeof window !== "undefined" && window[name]) {
      const probe = "__law_library_probe__";
      window[name].setItem(probe, "1");
      window[name].removeItem(probe);
      backing = window[name];
    }
  } catch { backing = null; }
  return {
    getItem(key) {
      try {
        const value = backing ? backing.getItem(key) : null;
        return value !== null && value !== undefined ? value : (memory.has(key) ? memory.get(key) : null);
      } catch { return memory.has(key) ? memory.get(key) : null; }
    },
    setItem(key, value) {
      try {
        if (backing) backing.setItem(key, String(value));
        else memory.set(key, String(value));
      } catch { try { memory.set(key, String(value)); } catch { /* never throw */ } }
    },
    removeItem(key) {
      try { if (backing) backing.removeItem(key); } catch { /* never throw */ }
      try { memory.delete(key); } catch { /* never throw */ }
    },
  };
}
const storage = createSafeStorage("localStorage");
const sessionStore = createSafeStorage("sessionStorage");
void sessionStore; // guarded + available; the app persists in localStorage

let state;
try {
  state = JSON.parse(storage.getItem(STORAGE_KEY)) || seedState();
} catch { state = seedState(); }
if (!state || typeof state !== "object") state = seedState();
const save = () => {
  try { storage.setItem(STORAGE_KEY, JSON.stringify(state)); }
  catch { /* storage unavailable (server/privacy/quota): keep app running */ }
};
save();

/* ---------------- Helpers ---------------- */
const $ = (id) => document.getElementById(id);
let toastTimer;
function toast(msg) {
  const el = $("toast"); el.textContent = msg; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}
function renderStructured(text) {
  return esc(text).split(/\n{2,}/).map((block) => {
    const lines = block.split("\n");
    if (lines[0].startsWith("## ")) {
      const head = `<h4>${lines[0].slice(3)}</h4>`;
      const rest = lines.slice(1).join("\n").trim();
      return head + (rest ? `<p>${rest.replace(/\n/g, "<br>")}</p>` : "");
    }
    return `<p>${block.replace(/\n/g, "<br>")}</p>`;
  }).join("");
}
function markStudyDay() {
  const today = new Date().toDateString();
  if (!state.studyDays.includes(today)) { state.studyDays.push(today); save(); }
}
function streak() {
  let n = 0; const days = new Set(state.studyDays);
  for (let i = 0; ; i++) {
    if (days.has(new Date(Date.now() - 864e5 * i).toDateString())) n++; else break;
  }
  return n;
}

/* ---------------- Navigation / modes ---------------- */
function setTab(tab) {
  document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
  document.querySelectorAll(".panel").forEach((p) => p.classList.toggle("active", p.id === "panel-" + tab));
}
document.querySelectorAll(".tab").forEach((b) => b.addEventListener("click", () => setTab(b.dataset.tab)));

function setMode(mode) {
  state.mode = mode; save();
  $("mode-student").classList.toggle("active", mode === "student");
  $("mode-lawyer").classList.toggle("active", mode === "lawyer");
  $("mode-student").setAttribute("aria-selected", mode === "student");
  $("mode-lawyer").setAttribute("aria-selected", mode === "lawyer");
  setChatMode(mode === "lawyer" ? "lawyer" : "student");
  setTab(mode === "lawyer" ? "case" : "chat");
}
$("mode-student").addEventListener("click", () => setMode("student"));
$("mode-lawyer").addEventListener("click", () => setMode("lawyer"));

function setChatMode(mode) {
  state.chatMode = mode; save();
  $("ctx-student").classList.toggle("active", mode === "student");
  $("ctx-lawyer").classList.toggle("active", mode === "lawyer");
  $("chat-subtitle").textContent = mode === "student"
    ? "Ask any law question and get a structured, exam-ready answer."
    : "Describe the matter and get drafting points and next steps.";
  renderSuggestions();
}
$("ctx-student").addEventListener("click", () => setChatMode("student"));
$("ctx-lawyer").addEventListener("click", () => setChatMode("lawyer"));

/* ---------------- AI Legal Chat ---------------- */
const SUGGESTIONS = {
  student: ["What is the doctrine of stare decisis?", "Explain offer and acceptance in contract law", "What are the elements of negligence?", "Murder vs culpable homicide — explain"],
  lawyer: ["Draft points for a legal notice for unpaid dues", "Outline a plaint for recovery of money", "Key clauses in a services agreement", "Strategy summary for a property dispute"],
};
function renderSuggestions() {
  $("suggestions").innerHTML = SUGGESTIONS[state.chatMode]
    .map((q) => `<button type="button" class="chip">${esc(q)}</button>`).join("");
  $("suggestions").querySelectorAll(".chip").forEach((c) =>
    c.addEventListener("click", () => { $("chat-input").value = c.textContent; $("chat-form").requestSubmit(); }));
}

function demoAnswer(question, mode) {
  const q = question.toLowerCase();
  const topic = q.includes("contract") ? "contract formation"
    : q.includes("neglig") || q.includes("tort") ? "negligence in tort"
    : q.includes("stare") || q.includes("precedent") ? "stare decisis and precedent"
    : q.includes("notice") ? "a legal notice"
    : "this area of law";
  if (mode === "lawyer") {
    return `## Issue Summary\nYou asked about ${topic}. (Demo/offline answer — add an API key on the server for live AI drafting; see README.)\n\n## Applicable Law\nIdentify the governing statute, limitation period, and any mandatory pre-action notice for your jurisdiction before drafting.\n\n## Drafting Points\n- Name parties, dates and amounts precisely; attach supporting documents.\n- State the demand/relief in one unambiguous paragraph with a deadline.\n- Reserve all rights and remedies, including costs and interest.\n\n## Next Steps\nVerify facts with the client, check limitation, then send by a mode that proves service.`;
  }
  return `## Core Rule\nThis question concerns ${topic}. (Demo/offline answer — add an API key on the server for live AI answers; see README.)\n\n## Key Principles\n- State the governing rule first, then its elements.\n- Support each element with the leading authority or statute.\n- Note exceptions and defences.\n\n## Example / Application\nApply the rule element-by-element to a short hypothetical, arguing both sides before concluding.\n\n## Exam Tip\nUse IRAC structure and spend most of your words on Application — that is where marks are earned.`;
}

async function askAI(question, mode) {
  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question, mode }),
    });
    if (!res.ok) throw new Error("API " + res.status);
    const data = await res.json();
    return { answer: data.answer, demo: !!data.demo };
  } catch {
    // Opened as a plain file, or API unreachable: still answer, clearly labelled.
    return { answer: demoAnswer(question, mode), demo: true };
  }
}

function appendMessage(role, html, metaHtml = "") {
  const div = document.createElement("div");
  div.className = "msg " + role;
  div.innerHTML = html + metaHtml;
  $("chat-thread").appendChild(div);
  div.scrollIntoView({ behavior: "smooth", block: "end" });
  return div;
}

$("chat-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const question = $("chat-input").value.trim();
  if (!question) return;
  $("chat-input").value = "";
  const mode = state.chatMode;
  appendMessage("user", `<p>${esc(question)}</p>`);
  const typing = appendMessage("ai", `<div class="typing"><span>Law Library is thinking</span><i></i><i></i><i></i></div>`);
  $("chat-send").disabled = true;
  const { answer, demo } = await askAI(question, mode);
  $("chat-send").disabled = false;
  const entry = { id: uid(), question, answer, mode, demo, createdAt: now() };
  state.history.unshift(entry); save(); markStudyDay(); renderSaved();
  typing.innerHTML = renderStructured(answer) +
    `<div class="meta"><span class="badge">${mode === "student" ? "Student Study Mode" : "Lawyer Drafting Mode"}</span>` +
    (demo ? `<span class="badge demo">Demo answer — add API key for live AI</span>` : "") +
    `<button type="button" class="btn" data-bookmark="${entry.id}">🔖 Bookmark / Save Question</button></div>`;
  typing.querySelector("[data-bookmark]").addEventListener("click", () => bookmark(entry));
});

function bookmark(entry) {
  if (state.saved.some((s) => s.question === entry.question && s.answer === entry.answer)) {
    toast("Already in your Saved Questions."); return;
  }
  const tagsRaw = prompt("Tags for this saved question (comma-separated):", "");
  const tags = (tagsRaw || "").split(",").map((t) => t.trim()).filter(Boolean);
  state.saved.unshift({ id: uid(), question: entry.question, answer: entry.answer, mode: entry.mode, tags, createdAt: now() });
  save(); renderSaved(); toast("Saved to Saved Questions 🔖");
}

/* ---------------- Exam Prep: flashcards ---------------- */
const subjects = [...new Set(FLASHCARDS.map((f) => f.subject))];
$("fc-subject").innerHTML = `<option value="">All subjects</option>` + subjects.map((s) => `<option>${esc(s)}</option>`).join("");
$("irac-subject").innerHTML = [...new Set(PROMPTS.map((p) => p.subject))].map((s) => `<option>${esc(s)}</option>`).join("");

function renderStreak() {
  const rated = Object.values(state.flashcardProgress);
  const mastered = rated.filter((v) => v === "mastered").length;
  $("streak-box").innerHTML =
    `<div class="stat"><b>🔥 ${streak()}</b><span>Day streak</span></div>` +
    `<div class="stat"><b>${mastered}/${FLASHCARDS.length}</b><span>Mastered</span></div>` +
    `<div class="stat"><b>${state.iracAttempts.length}</b><span>IRAC attempts</span></div>`;
}

function renderFlashcards() {
  const subj = $("fc-subject").value, status = $("fc-status").value;
  const cards = FLASHCARDS.filter((f) => {
    if (subj && f.subject !== subj) return false;
    const p = state.flashcardProgress[f.id];
    if (status === "unrated") return !p;
    if (status) return p === status;
    return true;
  });
  $("fc-count").textContent = cards.length + " card(s)";
  $("flashcards").innerHTML = cards.length ? cards.map((f) => {
    const p = state.flashcardProgress[f.id];
    return `<div class="flashcard" data-id="${f.id}" tabindex="0" role="button" aria-label="Flashcard: ${esc(f.q)}">
      <div class="flash-inner">
        <div class="flash-face front"><span class="badge subject-tag">${esc(f.subject)}</span><h4>${esc(f.q)}</h4><p>Tap to reveal the answer.</p>
          <div class="flash-actions">
            <button type="button" data-rate="mastered" class="${p === "mastered" ? "on-mastered" : ""}">✓ Mastered</button>
            <button type="button" data-rate="review" class="${p === "review" ? "on-review" : ""}">↻ Review Again</button>
          </div></div>
        <div class="flash-face back"><span class="badge subject-tag">${esc(f.subject)}</span><p>${esc(f.a)}</p>
          <div class="flash-actions">
            <button type="button" data-rate="mastered" class="${p === "mastered" ? "on-mastered" : ""}">✓ Mastered</button>
            <button type="button" data-rate="review" class="${p === "review" ? "on-review" : ""}">↻ Review Again</button>
          </div></div>
      </div></div>`;
  }).join("") : `<div class="empty">No flashcards match these filters.</div>`;

  $("flashcards").querySelectorAll(".flashcard").forEach((card) => {
    card.addEventListener("click", (e) => {
      const rateBtn = e.target.closest("[data-rate]");
      if (rateBtn) {
        e.stopPropagation();
        const id = card.dataset.id;
        state.flashcardProgress[id] = state.flashcardProgress[id] === rateBtn.dataset.rate ? undefined : rateBtn.dataset.rate;
        if (!state.flashcardProgress[id]) delete state.flashcardProgress[id];
        save(); markStudyDay(); renderFlashcards(); renderStreak();
        return;
      }
      card.classList.toggle("flipped");
    });
    card.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); card.classList.toggle("flipped"); } });
  });
}
$("fc-subject").addEventListener("change", renderFlashcards);
$("fc-status").addEventListener("change", renderFlashcards);

/* ---------------- Exam Prep: IRAC builder ---------------- */
let currentPrompt = null;
$("irac-generate").addEventListener("click", () => {
  const pool = PROMPTS.filter((p) => p.subject === $("irac-subject").value);
  currentPrompt = pool[Math.floor(Math.random() * pool.length)] || PROMPTS[0];
  $("irac-prompt").classList.remove("muted");
  $("irac-prompt").innerHTML = `<strong>${esc(currentPrompt.subject)}:</strong> ${esc(currentPrompt.prompt)}`;
  $("irac-hints").innerHTML = `<p class="muted">Issue-spotting hints: ${currentPrompt.hints.map((h) => `<span class="tag">${esc(h)}</span>`).join(" ")}</p>`;
  ["issue", "rule", "application", "conclusion"].forEach((k) => { $("irac-" + k).value = ""; });
  $("irac-feedback").innerHTML = "";
});
function iracValues() {
  return { issue: $("irac-issue").value.trim(), rule: $("irac-rule").value.trim(),
           application: $("irac-application").value.trim(), conclusion: $("irac-conclusion").value.trim() };
}
$("irac-check").addEventListener("click", () => {
  if (!currentPrompt) { toast("Generate a practice prompt first."); return; }
  const v = iracValues();
  const missing = Object.entries(v).filter(([, val]) => val.length < 25).map(([k]) => k);
  const hintsHit = currentPrompt.hints.filter((h) =>
    (v.issue + " " + v.rule + " " + v.application).toLowerCase().includes(h.split(" ")[0].toLowerCase()));
  const good = missing.length === 0;
  $("irac-feedback").innerHTML = `<div class="feedback ${good ? "good" : "warn"}">
    <strong>${good ? "Solid IRAC structure ✓" : "Keep going — strengthen: " + missing.join(", ")}</strong><br>
    You touched on ${hintsHit.length}/${currentPrompt.hints.length} hinted issue(s)${hintsHit.length ? ": " + esc(hintsHit.join(", ")) : ""}.
    ${good ? "Now check that your Application argues both sides before the Conclusion." : "Aim for at least a few sentences in each box, applying the rule to the specific facts."}
  </div>`;
});
$("irac-save").addEventListener("click", () => {
  if (!currentPrompt) { toast("Generate a practice prompt first."); return; }
  const v = iracValues();
  state.iracAttempts.unshift({ id: uid(), subject: currentPrompt.subject, prompt: currentPrompt.prompt, ...v, createdAt: now() });
  state.history.unshift({ id: uid(), mode: "student", demo: false, createdAt: now(),
    question: "IRAC practice — " + currentPrompt.subject,
    answer: `## Prompt\n${currentPrompt.prompt}\n\n## Issue\n${v.issue || "—"}\n\n## Rule\n${v.rule || "—"}\n\n## Application\n${v.application || "—"}\n\n## Conclusion\n${v.conclusion || "—"}` });
  save(); markStudyDay(); renderStreak(); renderSaved();
  toast("IRAC attempt saved to history ✓");
});

/* ---------------- Case Builder ---------------- */
let selectedMatter = MATTER_TYPES[0];
function renderMatterTypes() {
  $("matter-types").innerHTML = MATTER_TYPES.map((m) =>
    `<button type="button" class="matter ${m.id === selectedMatter.id ? "selected" : ""}" data-id="${m.id}" role="radio" aria-checked="${m.id === selectedMatter.id}">
       <div class="icon">${m.icon}</div><h4>${esc(m.name)}</h4><p>${esc(m.desc)}</p></button>`).join("");
  $("matter-types").querySelectorAll(".matter").forEach((b) =>
    b.addEventListener("click", () => { selectedMatter = MATTER_TYPES.find((m) => m.id === b.dataset.id); renderMatterTypes(); }));
}

function buildDraft(matter, { parties, facts, relief, jurisdiction }) {
  const date = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const head = `${matter.name.toUpperCase()}\nDate: ${date}\nParties: ${parties}\nJurisdiction / Notes: ${jurisdiction || "—"}\n`;
  const bodies = {
    "legal-notice": `\n1. BACKGROUND\nWe act for our client in the matter described below and address this notice to the opposite party named above.\n\n2. FACTS\n${facts}\n\n3. DEMAND\n${relief}\n\n4. CONSEQUENCE OF NON-COMPLIANCE\nFailing compliance within fourteen (14) days of receipt of this notice, our client reserves the right to initiate appropriate proceedings at your risk as to costs and consequences, without further reference.\n\n5. RESERVATION OF RIGHTS\nAll rights and remedies of our client are expressly reserved.`,
    "plaint": `\nIN THE COURT OF [competent court], ${jurisdiction || "[jurisdiction]"}\n\n${parties}\n\nPLAINT / PETITION OUTLINE\n\n1. PARTIES AND JURISDICTION\nThe parties are as named above. This court has territorial and pecuniary jurisdiction because [state basis].\n\n2. FACTS AND CAUSE OF ACTION\n${facts}\n\n3. LIMITATION\nThe cause of action arose on [date] and the suit is within limitation because [state basis].\n\n4. VALUATION AND COURT FEE\nThe suit is valued at [amount] and court fee is affixed accordingly.\n\n5. PRAYER\nIt is therefore prayed that this court may be pleased to: ${relief}\n\n[Verify court, valuation, limitation and annexures before filing.]`,
    "written-response": `\nWRITTEN RESPONSE\n\nOn behalf of: ${parties}\n\n1. PRELIMINARY OBJECTIONS\nThe claim/notice is denied except as expressly admitted below. [Limitation / jurisdiction / maintainability objections, if any.]\n\n2. REPLY ON FACTS\n${facts}\n\n3. POSITION AND RELIEF SOUGHT\n${relief}\n\n4. RESERVATION\nOur client reserves the right to amend this response and to lead evidence in support.`,
    "contract-clause": `\nCONTRACT CLAUSE — DRAFT\nParties: ${parties}\n\n1. OBLIGATION\n${facts}\n\n2. PERFORMANCE / DELIVERABLE\n${relief}\n\n3. TERM AND TERMINATION\nThis clause takes effect on execution and continues until [term/event], unless terminated on [notice period] written notice.\n\n4. LIABILITY AND REMEDIES\nBreach of this clause entitles the non-defaulting party to [remedies], subject to any agreed cap of [amount].\n\n5. GOVERNING LAW\n${jurisdiction || "This agreement is governed by the laws of [jurisdiction]."}\n\n[Define every capitalised term in the definitions section before execution.]`,
    "case-summary": `\nCASE SUMMARY & STRATEGY\nMatter: ${parties}\n\n1. FACTS AND TIMELINE\n${facts}\n\n2. ISSUES\n- [Issue 1: liability / entitlement]\n- [Issue 2: limitation / jurisdiction]\n- [Issue 3: quantum / relief]\n\n3. OBJECTIVE\n${relief}\n\n4. RISKS AND GAPS\n- Evidence to secure: [documents / witnesses]\n- Adverse points to address: [list]\n\n5. RECOMMENDED NEXT STEPS\n1. Verify documents and limitation (${jurisdiction || "jurisdiction to confirm"}).\n2. Send legal notice / attempt settlement.\n3. File proceedings if unresolved by [date].`,
  };
  return head + (bodies[matter.id] || bodies["case-summary"]) +
    `\n\n—\nDraft generated with Law Library by Raja Umer for review by a qualified lawyer. General information only, not legal advice.`;
}

let currentDraftId = null;
$("case-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const fields = { parties: $("case-parties").value.trim(), facts: $("case-facts").value.trim(),
                   relief: $("case-relief").value.trim(), jurisdiction: $("case-jurisdiction").value.trim() };
  const body = buildDraft(selectedMatter, fields);
  const draft = { id: uid(), matterType: selectedMatter.name,
                  title: selectedMatter.name + " — " + fields.parties.slice(0, 60), body, createdAt: now() };
  state.drafts.unshift(draft); save();
  currentDraftId = draft.id;
  $("draft-box").hidden = false;
  $("draft-title").textContent = draft.title;
  $("draft-text").value = body;
  $("draft-status").textContent = "Draft generated and saved to your workspace history. Edit freely — changes save automatically.";
  renderDraftHistory();
  $("draft-box").scrollIntoView({ behavior: "smooth" });
});
$("draft-text").addEventListener("input", () => {
  const d = state.drafts.find((x) => x.id === currentDraftId);
  if (d) { d.body = $("draft-text").value; save(); }
});
$("draft-copy").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText($("draft-text").value); toast("Draft copied to clipboard ✓"); }
  catch { $("draft-text").select(); document.execCommand("copy"); toast("Draft copied ✓"); }
});
$("draft-download").addEventListener("click", () => {
  const blob = new Blob([$("draft-text").value], { type: "text/plain" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "law-library-" + selectedMatter.id + "-draft.txt";
  a.click(); URL.revokeObjectURL(a.href);
});

function renderDraftHistory() {
  $("draft-history").innerHTML = state.drafts.length ? state.drafts.map((d) =>
    `<div class="item"><h4>${esc(d.title)}</h4><p>${esc(d.body.slice(0, 220))}…</p>
     <div class="meta"><span class="badge">${esc(d.matterType)}</span><span class="muted">${new Date(d.createdAt).toLocaleString()}</span>
     <button type="button" class="btn" data-open-draft="${d.id}">Re-open</button>
     <button type="button" class="btn btn-danger" data-del-draft="${d.id}">Delete</button></div></div>`).join("")
    : `<div class="empty">No drafts yet — generate your first one above.</div>`;
  $("draft-history").querySelectorAll("[data-open-draft]").forEach((b) => b.addEventListener("click", () => {
    const d = state.drafts.find((x) => x.id === b.dataset.openDraft); if (!d) return;
    currentDraftId = d.id; $("draft-box").hidden = false;
    $("draft-title").textContent = d.title; $("draft-text").value = d.body;
    $("draft-box").scrollIntoView({ behavior: "smooth" });
  }));
  $("draft-history").querySelectorAll("[data-del-draft]").forEach((b) => b.addEventListener("click", () => {
    state.drafts = state.drafts.filter((x) => x.id !== b.dataset.delDraft); save(); renderDraftHistory(); toast("Draft deleted.");
  }));
}

/* ---------------- Saved & History ---------------- */
let activeTag = "";
function allTags() { return [...new Set(state.saved.flatMap((s) => s.tags || []))]; }

function itemHtml(entry, kind) {
  const tags = (entry.tags || []).map((t) => `<span class="tag">${esc(t)}</span>`).join("");
  return `<div class="item"><h4>${esc(entry.question)}</h4>
    <div>${renderStructured(entry.answer)}</div>
    <div class="meta"><span class="badge">${entry.mode === "lawyer" ? "Lawyer Drafting Mode" : "Student Study Mode"}</span>${tags}
    <span class="muted">${new Date(entry.createdAt).toLocaleString()}</span>
    <button type="button" class="btn" data-reopen="${kind}:${entry.id}">Re-open in chat</button>
    ${kind === "saved"
      ? `<button type="button" class="btn" data-edittags="${entry.id}">Edit tags</button>
         <button type="button" class="btn btn-danger" data-del-saved="${entry.id}">Delete</button>`
      : `<button type="button" class="btn" data-save-hist="${entry.id}">🔖 Save</button>
         <button type="button" class="btn btn-danger" data-del-hist="${entry.id}">Delete</button>`}
    </div></div>`;
}

function renderSaved() {
  const q = $("saved-search").value.trim().toLowerCase();
  const match = (e) => !q || (e.question + " " + e.answer + " " + (e.tags || []).join(" ")).toLowerCase().includes(q);
  $("tag-filters").innerHTML = allTags().map((t) =>
    `<button type="button" class="tag tag-filter ${t === activeTag ? "active" : ""}" data-tag="${esc(t)}">${esc(t)}</button>`).join("");
  $("tag-filters").querySelectorAll("[data-tag]").forEach((b) => b.addEventListener("click", () => {
    activeTag = activeTag === b.dataset.tag ? "" : b.dataset.tag; renderSaved();
  }));

  const saved = state.saved.filter((s) => match(s) && (!activeTag || (s.tags || []).includes(activeTag)));
  $("saved-list").innerHTML = saved.length ? saved.map((s) => itemHtml(s, "saved")).join("")
    : `<div class="empty">No saved questions match. Bookmark an answer in AI Legal Chat to add one.</div>`;

  const hist = state.history.filter(match);
  $("history-list").innerHTML = hist.length ? hist.map((h) => itemHtml(h, "history")).join("")
    : `<div class="empty">No history yet — ask Law Library a question to start.</div>`;

  document.querySelectorAll("[data-reopen]").forEach((b) => b.addEventListener("click", () => {
    const [kind, id] = b.dataset.reopen.split(":");
    const entry = (kind === "saved" ? state.saved : state.history).find((x) => x.id === id);
    if (!entry) return;
    setTab("chat"); setChatMode(entry.mode || "student");
    appendMessage("user", `<p>${esc(entry.question)}</p>`);
    appendMessage("ai", renderStructured(entry.answer));
  }));
  document.querySelectorAll("[data-del-saved]").forEach((b) => b.addEventListener("click", () => {
    state.saved = state.saved.filter((x) => x.id !== b.dataset.delSaved); save(); renderSaved(); toast("Saved question deleted.");
  }));
  document.querySelectorAll("[data-del-hist]").forEach((b) => b.addEventListener("click", () => {
    state.history = state.history.filter((x) => x.id !== b.dataset.delHist); save(); renderSaved(); toast("History entry deleted.");
  }));
  document.querySelectorAll("[data-edittags]").forEach((b) => b.addEventListener("click", () => {
    const s = state.saved.find((x) => x.id === b.dataset.edittags); if (!s) return;
    const raw = prompt("Tags (comma-separated):", (s.tags || []).join(", "));
    if (raw === null) return;
    s.tags = raw.split(",").map((t) => t.trim()).filter(Boolean);
    save(); renderSaved(); toast("Tags updated ✓");
  }));
  document.querySelectorAll("[data-save-hist]").forEach((b) => b.addEventListener("click", () => {
    const h = state.history.find((x) => x.id === b.dataset.saveHist); if (h) bookmark(h);
  }));
}
$("saved-search").addEventListener("input", renderSaved);
$("clear-all").addEventListener("click", () => {
  if (!confirm("Clear ALL Law Library data on this device (history, saved questions, drafts, progress)?")) return;
  storage.removeItem(STORAGE_KEY);
  state = seedState(); save();
  init(); toast("Data cleared — fresh sample data restored.");
});

/* ---------------- Download / export my data ---------------- */
/* Exports everything stored on this device (saved questions, search
   history, flashcard progress, IRAC attempts, case drafts, study days)
   as a JSON file generated entirely in the browser. This is a data
   export only — it is not the application source code. */
function downloadMyData() {
  const payload = {
    app: "Law Library by Raja Umer",
    exportType: "user-data",
    exportedAt: new Date().toISOString(),
    data: {
      mode: state.mode,
      chatMode: state.chatMode,
      savedQuestions: state.saved,
      searchHistory: state.history,
      flashcardProgress: state.flashcardProgress,
      iracAttempts: state.iracAttempts,
      caseDrafts: state.drafts,
      studyDays: state.studyDays,
    },
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "law-library-by-raja-umer-data-" + new Date().toISOString().slice(0, 10) + ".json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast("Your Law Library data export has downloaded ✓");
}
$("download-data").addEventListener("click", downloadMyData);

/* ---------------- Init ---------------- */
function init() {
  setChatMode(state.chatMode || "student");
  $("mode-student").classList.toggle("active", state.mode !== "lawyer");
  $("mode-lawyer").classList.toggle("active", state.mode === "lawyer");
  renderFlashcards(); renderStreak(); renderMatterTypes(); renderDraftHistory(); renderSaved();
  $("chat-thread").innerHTML = "";
  appendMessage("ai", `<h4>Welcome to Law Library by Raja Umer ⚖️</h4><p>Ask a law question above, or tap a suggestion. Student answers come as Core Rule, Key Principles, Example/Application and Exam Tip; Lawyer mode gives drafting points and next steps. Everything you ask is saved to your history on this device.</p>`);
}
init();

  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startLawLibrary, { once: true });
  } else {
    startLawLibrary();
  }
})();
