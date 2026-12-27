"use strict";
/* Band by Band. No build step and no libraries: edit the files in /data to change the content. */
const LV = ["A1","A2","B1","B2","C1","C2"];
const PASS = 5;                       // correct answers out of 6 that complete a lesson
const main = document.getElementById("main");
const $ = (s, r = main) => r.querySelector(s);
const $$ = (s, r = main) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;" }[c]));
const lines = t => t.trim().split("\n").map(l => l.split("|"));
const shuffle = a => { a = a.slice(); for (let i = a.length; i > 1;) { const j = Math.floor(Math.random() * i--); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const today = () => { const d = new Date(); return Math.floor((d - d.getTimezoneOffset() * 6e4) / 864e5); };
const say$ = m => { document.getElementById("live").textContent = m; };

/* ---------- content ---------- */
let n = 0;
const LESSONS = GRAMMAR.map(g => ({ ...g,
  rules: lines(g.rules).map(([name, text, ex, no, yes]) => ({ n: ++n, name, text, ex, no, yes })),
  quiz: lines(g.quiz).map(([q, a, b, c, why]) => ({ q, a, o: [a, b, c], why })) }));
const lesson = id => LESSONS.find(l => l.id === id);
const VOCAB = {};
LV.forEach(l => VOCAB[l] = lines(WORDS[l]).map(([w, p, m, e]) => ({ w, p, m, e, l })));
const ALLWORDS = LV.flatMap(l => VOCAB[l]);

/* ---------- saved progress (this browser only) ---------- */
const KEY = "bandbyband.v1";
const blank = () => ({ level: null, quiz: {}, words: {}, prac: {}, drafts: {}, log: {}, plan: null, exam: "", target: "", theme: "auto" });
let S = blank(), canSave = true;
const tidy = o => { const b = blank(); if (!o || typeof o !== "object" || Array.isArray(o)) return b;
  for (const k in b) { const v = o[k]; if (v == null) continue;
    if (k === "plan" ? typeof v === "object" : k === "level" ? LV.includes(v) : typeof v === typeof b[k] && !Array.isArray(v)) b[k] = v; }
  return b; };
try { S = tidy(JSON.parse(localStorage.getItem(KEY))); } catch (e) { S = blank(); }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); canSave = true; } catch (e) { canSave = false; } };
const log = k => { const d = today(); (S.log[d] = S.log[d] || {})[k] = 1; save(); };
const did = k => !!(S.log[today()] || {})[k];
const passed = id => (S.quiz[id] || 0) >= PASS;
const known = l => VOCAB[l].filter(w => (S.words[w.w] || {}).b >= 2).length;
const applyTheme = () => { const dark = S.theme === "dark" || (S.theme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light"; };
applyTheme(); matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", applyTheme);

/* ---------- small pieces ---------- */
const lv = l => `<span class="lv ${l}">${l}</span>`;
const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11"/></svg>';
const sayBtn = t => `<button class="say" type="button" data-say="${esc(t)}" aria-label="Listen: ${esc(t)}">${ICON}</button>`;
const head = (h, p, back) => `<div class="head">${back ? `<a class="back" href="${back[0]}">Back to ${back[1]}</a>` : ""}<h1>${h}</h1>${p ? `<p>${p}</p>` : ""}</div>`;
const paras = a => a.map(p => `<p>${esc(p)}</p>`).join("");
const ul = (a, c = "") => `<ul class="${c}">${a.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
const gapHtml = (q, fill) => esc(q).replace(/_{3,}/g, `<span class="gapline">${fill ? esc(fill) : '<span class="sr">blank</span>&nbsp;'}</span>`);
const item = (href, left, t, d, st, ok) => `<li><a class="item" href="${href}">${left}<div><b>${t}</b><span class="d">${d}</span></div><span class="st ${ok ? "ok" : ""}">${st || ""}</span></a></li>`;

/* ---------- speech ---------- */
const synth = window.speechSynthesis;
let voices = [], queue = [], speakId = 0;
const loadVoices = () => { voices = synth ? synth.getVoices().filter(v => /^en/i.test(v.lang)) : []; };
if (synth) { loadVoices(); synth.addEventListener?.("voiceschanged", loadVoices); }
const voiceFor = who => { const tags = ["en-GB","en-AU","en-US","en-CA","en-IN","en"];
  const list = [...voices].sort((a, b) => rank(a) - rank(b));
  function rank(v) { const i = tags.findIndex(t => v.lang.replace("_", "-").startsWith(t)); return i < 0 ? 9 : i; }
  if (who === "B") return list.find(v => list[0] && v.lang !== list[0].lang) || list[1] || list[0];
  return list[0]; };
function stopSpeech() { speakId++; queue = []; if (synth) synth.cancel(); }
/* parts: [["A","text"], ...]. Calls done(true) at the end, or done(false) if no sound could start. */
function speak(parts, rate = 1, done = () => {}) {
  stopSpeech(); const id = speakId;
  if (!synth) return done(false);
  let started = false;
  queue = parts.flatMap(([who, t]) => (t.match(/[^.?!]+[.?!]+["']?\s*|[^.?!]+$/g) || [t]).map(s => { const u = new SpeechSynthesisUtterance(s.trim());
    const v = voiceFor(who); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = "en-GB";
    u.rate = rate; if (who === "B" && voices.length < 2) u.pitch = 0.75;
    u.onstart = () => { started = true; }; return u; }));
  const last = queue[queue.length - 1];
  last.onend = () => { if (id === speakId) done(true); };
  queue.forEach(u => { u.onerror = e => { if (id === speakId && !started && e.error !== "interrupted" && e.error !== "canceled") { stopSpeech(); done(false); } }; synth.speak(u); });
  setTimeout(() => { if (id === speakId && !started) { stopSpeech(); done(false); } }, 5000);
}
document.addEventListener("click", e => { const b = e.target.closest("[data-say]"); if (b) speak([["A", b.dataset.say.replace(/_{3,}/g, "blank")]], 0.95, ok => { if (!ok) say$("This browser could not play the sound."); }); });

/* ---------- one-at-a-time quiz ---------- */
function runQuiz(box, qs, end) {
  let i = 0, score = 0; const wrong = [];
  const show = () => { const q = qs[i], opts = shuffle(q.o);
    box.innerHTML = `<div class="quiz"><p class="soft small">Question ${i + 1} of ${qs.length}</p>
      <div class="bar" aria-hidden="true"><i style="width:${i / qs.length * 100}%"></i></div>
      <h2 class="q" tabindex="-1">${gapHtml(q.q)}</h2><div class="opts">${opts.map(o => `<button class="opt" type="button">${esc(o)}</button>`).join("")}</div><div class="fb"></div></div>`;
    const btns = $$(".opt", box); if (i) $(".q", box).focus();
    btns.forEach((b, k) => b.onclick = () => { const ok = opts[k] === q.a; if (ok) score++; else wrong.push(q);
      btns.forEach((x, j) => { x.disabled = true; if (opts[j] === q.a) x.classList.add("right"); }); if (!ok) b.classList.add("wrong");
      if (/_{3,}/.test(q.q)) $(".q", box).innerHTML = gapHtml(q.q, q.a);
      $(".fb", box).innerHTML = `<div class="why ${ok ? "" : "bad"}"><b>${ok ? "Correct" : `The answer is: ${esc(q.a)}`}</b>${esc(q.why || "")}</div>
        <p style="margin-top:16px"><button class="btn main next" type="button">${i + 1 < qs.length ? "Next question" : "See my score"}</button></p>`;
      say$((ok ? "Correct. " : `Not correct. The answer is ${q.a}. `) + (q.why || ""));
      const nx = $(".next", box); nx.onclick = () => { i++; i < qs.length ? show() : end(score, qs.length, wrong); }; nx.focus({ preventScroll: true });
      $(".fb", box).scrollIntoView({ block: "nearest" }); }); };
  show();
}

/* ---------- question sets for Listening and Reading ---------- */
const norm = s => s.toLowerCase().replace(/[£$.,'’"]/g, "").replace(/\s+/g, " ").trim();
function questionForm(set, onCheck) {
  const f = document.createElement("form"); f.noValidate = true;
  const qs = set.qs.map(q => ({ ...q, opts: q.t === "tfn" ? ["True","False","Not Given"] : q.t === "mc" ? shuffle(q.o) : null, ans: q.t === "mc" ? q.o[0] : q.t === "tfn" ? q.a : q.a[0] }));
  f.innerHTML = `<ol class="qs">${qs.map((q, i) => `<li>${q.opts
    ? `<fieldset><legend>${i + 1}. ${gapHtml(q.q)}</legend><div class="radios">${q.opts.map(o => `<label><input type="radio" name="q${i}" value="${esc(o)}"><span>${esc(o)}</span></label>`).join("")}</div></fieldset>`
    : `<label class="ql" for="q${i}">${i + 1}. ${gapHtml(q.q)}</label><div class="field"><input type="text" id="q${i}" name="q${i}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="60"></div>`}<div class="res"></div></li>`).join("")}</ol>
    <p style="margin-top:24px"><button class="btn main" type="submit">Check my answers</button></p><p class="miss soft" role="status" style="margin-top:10px"></p>`;
  let warned = false;
  f.onsubmit = e => { e.preventDefault(); const val = i => { const c = f.querySelector(`[name=q${i}]:checked`) || f.querySelector(`input[type=text][name=q${i}]`); return c ? c.value : ""; };
    const empty = qs.filter((q, i) => !val(i).trim()).length;
    if (empty && !warned) { warned = true; f.querySelector(".miss").textContent = `${empty} ${empty > 1 ? "questions have" : "question has"} no answer. A guess costs nothing in IELTS. Press the button again to check anyway.`; return; }
    let score = 0;
    qs.forEach((q, i) => { const v = val(i), ok = q.t === "gap" ? q.a.some(a => norm(a) === norm(v)) : v === q.ans; if (ok) score++;
      f.querySelectorAll(`[name=q${i}]`).forEach(x => { x.disabled = true; if (x.type === "radio") { if (x.value === q.ans) x.parentNode.classList.add("right"); else if (x.checked) x.parentNode.classList.add("wrong"); } });
      f.querySelectorAll(".res")[i].innerHTML = `<div class="why ${ok ? "" : "bad"}"><b>${ok ? "Correct" : `The answer is: ${esc(q.ans)}`}</b>${esc(q.why)}</div>`; });
    f.querySelector("[type=submit]").remove(); f.querySelector(".miss").textContent = ""; onCheck(score, qs.length); };
  return f;
}
function record(id, score, total) { const p = S.prac[id] || {}; S.prac[id] = { s: Math.max(score, p.s || 0), t: total }; log("p"); }

/* ---------- timers and recording ---------- */
let cleanup = [];
const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
function countdown(el, secs, done) { const endAt = Date.now() + secs * 1000; const tick = () => { const left = Math.max(0, Math.round((endAt - Date.now()) / 1000));
    el.textContent = mmss(left); el.classList.toggle("low", left <= 10); if (!left) { clearInterval(t); done && done(); } };
  const t = setInterval(tick, 250); tick(); const stop = () => clearInterval(t); cleanup.push(stop); return stop; }
function recorder(box) {
  if (!window.MediaRecorder || !navigator.mediaDevices?.getUserMedia) { box.innerHTML = `<p class="soft small">This browser can't record. Use your phone's voice recorder instead.</p>`; return; }
  box.innerHTML = `<div class="row"><button class="btn rec" type="button">Record my answer</button><span class="soft small st" role="status">The recording stays on this device and is lost when you leave the page.</span></div><div class="play"></div>`;
  const b = $(".rec", box), st = $(".st", box); let mr = null, stream = null, url = null, dead = false, busy = false;
  const end = () => { if (mr && mr.state !== "inactive") mr.stop(); stream?.getTracks().forEach(t => t.stop()); stream = null; };
  cleanup.push(() => { dead = true; end(); if (url) URL.revokeObjectURL(url); });
  b.onclick = async () => { if (mr && mr.state === "recording") { end(); return; } if (busy) return; busy = true;
    stopSpeech();
    try { const s = await navigator.mediaDevices.getUserMedia({ audio: true }); if (dead) { s.getTracks().forEach(t => t.stop()); return; }
      stream = s; const chunks = []; mr = new MediaRecorder(s);
      mr.ondataavailable = e => e.data.size && chunks.push(e.data);
      mr.onstop = () => { if (dead) return; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(new Blob(chunks, { type: mr.mimeType }));
        $(".play", box).innerHTML = `<p style="margin-top:12px"><audio controls src="${url}"></audio></p>`; b.textContent = "Record again"; st.textContent = "Listen back. Were you easy to follow? Did you give reasons?"; };
      mr.start(); b.textContent = "Stop recording"; st.textContent = "Recording now.";
    } catch (e) { st.textContent = "The microphone is blocked. Allow it for this site in your browser settings, then try again."; }
    finally { busy = false; } };
}

/* ---------- pages ---------- */
function planToday() {
  const d = today(); if (S.plan && S.plan.d === d && S.plan.l === S.level && (!S.plan.g || lesson(S.plan.g))) return S.plan;
  const st = STAGES[S.level]; const g = st.g.find(id => !passed(id)) || null;
  const p = st.p.length ? st.p.find(x => !S.prac[x.split("/")[1]]) || st.p[d % st.p.length] : "";
  S.plan = { d, l: S.level, g, p }; save(); return S.plan;
}
const pracName = p => { const [k, id] = p.split("/");
  if (k === "listening") return "Listening: " + LISTENING.find(x => x.id === id).title;
  if (k === "reading") return "Reading: " + READING.find(x => x.id === id).title;
  if (k === "writing") return "Writing: " + WRITING.prompts.find(x => x.id === id).task;
  return id === "part1" ? "Speaking: short questions about you" : "Speaking: a two-minute talk"; };

function cover(first) {
  return `<section class="cover" data-l="A1"><${first ? "h1" : "h2"}>${first ? "Learn English up to a top IELTS band" : "One idea at six levels"}</${first ? "h1" : "h2"}>
  <p>${first ? "Move the slider to see one idea said at six levels. This course takes you through each of them." : "Move the slider. What changed, and could you say it that way?"}</p>
  ${first ? `<p class="row" style="margin-top:16px;max-width:none"><a class="btn main" href="#/level">Find my level</a><button class="btn" id="a1" type="button">Start from the beginning</button></p>` : ""}
  <div class="label"><div class="topics" role="group" aria-label="Topic">${SENTENCES.map((s, i) => `<button type="button" aria-pressed="${!i}">${s.topic}</button>`).join("")}</div>
  <div class="sentence" aria-live="polite"></div><p class="note"></p></div>
  <div class="slider"><label for="lvl">Level</label><input id="lvl" type="range" min="0" max="5" step="1" value="0"><div class="ticks">${LV.map(l => `<button type="button">${l}</button>`).join("")}</div></div></section>`;
}
function wireCover() { let t = 0; const c = $(".cover"), r = $("#lvl"), tops = $$(".topics button"), ticks = $$(".ticks button");
  const draw = () => { const l = LV[+r.value], [s, note] = SENTENCES[t].steps[l]; c.dataset.l = l; $(".sentence", c).innerHTML = `<span>${esc(s)}</span>${sayBtn(s)}`; $(".note", c).textContent = note;
    r.setAttribute("aria-valuetext", `${l}, ${LEVEL_INFO[l].name}`); ticks.forEach((b, i) => b.setAttribute("aria-pressed", i === +r.value)); tops.forEach((b, i) => b.setAttribute("aria-pressed", i === t)); };
  r.oninput = draw; ticks.forEach((b, i) => b.onclick = () => { r.value = i; draw(); }); tops.forEach((b, i) => b.onclick = () => { t = i; draw(); }); draw(); }

const pages = {
  today() {
    if (!S.level) { main.innerHTML = cover(true) + `<section class="sec"><h2>What's inside</h2><ul class="list">
      ${item("#/grammar", "", "Grammar", `${LESSONS.length} short lessons, ${n} rules, and a quiz for each lesson`)}
      ${item("#/words", "", "Words", `${ALLWORDS.length} words from A1 to C2, plus ladders that take you from a basic word to an advanced one`)}
      ${item("#/ielts", "", "IELTS practice", "Listening, Reading, Writing and Speaking tasks with explained answers")}</ul></section>
      <section class="sec"><h2>The six levels</h2><div class="tablewrap"><table><tr><th>Level</th><th>IELTS band</th><th>What you can do</th></tr>${LV.map(l => `<tr><td>${lv(l)}</td><td>${LEVEL_INFO[l].band}</td><td>${LEVEL_INFO[l].can}</td></tr>`).join("")}</table></div><p class="soft small" style="margin-top:10px">The bands are a guide. There is no exact match between levels and IELTS scores.</p></section>`; wireCover(); $("#a1").onclick = () => { S.level = "A1"; S.plan = null; save(); route(); }; return; }
    const p = planToday(), st = STAGES[S.level], i = LV.indexOf(S.level), next = LV[i + 1];
    const tick = on => `<span class="tick ${on ? "on" : ""}">${on ? "✓<span class='sr'>Done</span>" : ""}</span>`;
    const gDone = p.g ? passed(p.g) : did("g"), all = gDone && did("w") && did("p");
    let left = ""; if (S.exam) { const days = Math.round((new Date(S.exam + "T12:00") - new Date(new Date().toDateString() + " 12:00")) / 864e5); if (days > 0) left = `${days} ${days === 1 ? "day" : "days"} until your test. `; else if (!days) left = "Your test is today. Sleep, water, ID: you're ready. "; }
    const stageDone = st.g.every(passed);
    main.innerHTML = head(all ? "Today is done" : "Today", `${left}${all ? "Come back tomorrow, or do a little more." : `You're at ${S.level}, ${LEVEL_INFO[S.level].name.toLowerCase()}. ${st.goal}`}`) +
    `<ul class="list">${p.g ? item(`#/grammar/${p.g}`, tick(gDone), lesson(p.g).title, "Grammar lesson and quiz, about 10 minutes") : item("#/grammar", tick(gDone), "Review a grammar lesson", "You've passed every lesson at this level")}
      ${item(`#/words/${S.level}/cards`, tick(did("w")), "Ten words", `${S.level} vocabulary, about 5 minutes`)}
      ${p.p ? item(`#/ielts/${p.p}`, tick(did("p")), pracName(p.p), "IELTS practice, 10 to 40 minutes") : item("#/words/ladders", tick(did("p")), "Climb a word ladder", "Move from a basic word to a stronger one")}</ul>
    ${stageDone && next ? `<div class="sheet" style="margin-top:24px"><h2>You've passed every ${S.level} grammar lesson</h2><p style="margin:8px 0 14px">You know ${known(S.level)} of ${VOCAB[S.level].length} words at this level. Move up when you feel ready.</p><button class="btn main" id="up" type="button">Move to ${next}</button></div>` : ""}
    <section class="sec">${cover(false)}</section>`;
    wireCover(); const u = $("#up"); if (u) u.onclick = () => { S.level = next; S.plan = null; save(); route(); };
  },

  level() {
    main.innerHTML = head("Find my level", "18 questions, about five minutes. They get harder, so don't worry when they do. If you don't know, guess.") + `<div id="box"></div>`;
    const qs = PLACEMENT.map(([l, q, a, b, c]) => ({ l, q, a, o: [a, b, c], why: "" }));
    runQuiz($("#box"), qs, (score, t, wrong) => { const miss = {}; wrong.forEach(q => miss[q.l] = (miss[q.l] || 0) + 1);
      const at = LV.find(l => (miss[l] || 0) >= 2) || "C2"; S.level = at; S.plan = null; save();
      $("#box").innerHTML = `<div class="sheet"><p class="soft">${score} of ${t} correct</p><h2 style="margin:6px 0">Start at ${at}, ${LEVEL_INFO[at].name.toLowerCase()}</h2><p style="max-width:60ch">${LEVEL_INFO[at].can} This is a quick estimate from grammar and vocabulary only. You can change your level at any time under Progress.</p>
      <p class="row" style="margin-top:16px"><a class="btn main" href="#/">Go to today's plan</a><button class="btn" type="button" id="again">Try again</button></p></div>`; $("#again").onclick = pages.level; });
  },

  grammar(id, sub) {
    if (id) { const g = lesson(id); if (!g) return pages.missing();
      if (sub === "quiz") { main.innerHTML = head(`Quiz: ${g.title}`, "", [`#/grammar/${id}`, "the lesson"]) + `<div id="box"></div>`;
        const go = () => runQuiz($("#box"), shuffle(g.quiz), (s, t, wrong) => { S.quiz[id] = Math.max(s, S.quiz[id] || 0); if (s >= PASS) log("g"); save(); const i = LESSONS.indexOf(g), nx = LESSONS[i + 1];
          $("#box").innerHTML = `<div class="quiz"><p class="score">${s} of ${t}</p><p style="margin:8px 0 16px">${s === t ? "Every answer was right." : s >= PASS ? "You've passed this lesson." : `You need ${PASS} to pass. Read the rules once more, then try again.`}</p>
          ${wrong.length ? `<h3>Look at these again</h3><ul style="margin:8px 0 18px">${wrong.map(q => `<li>${gapHtml(q.q, q.a)}${/_{3,}/.test(q.q) ? "" : ` ${esc(q.a)}`}</li>`).join("")}</ul>` : ""}
          <p class="row">${s >= PASS && nx ? `<a class="btn main" href="#/grammar/${nx.id}">Next: ${nx.title}</a>` : `<a class="btn main" href="#/grammar/${id}">Read the lesson again</a>`}<button class="btn" type="button" id="again">Try the quiz again</button></p></div>`; $("#again").onclick = go; say$(`You scored ${s} of ${t}`); });
        go(); return; }
      main.innerHTML = head(g.title, g.sum, ["#/grammar", "all lessons"]) + `<p style="margin:-8px 0 16px">${lv(g.level)}</p>` + ruleList(g.rules) + `<p class="row" style="margin-top:22px"><a class="btn main" href="#/grammar/${id}/quiz">Take the quiz</a></p>`;
      return; }
    main.innerHTML = head("Grammar", `Read a lesson, then take its six-question quiz. ${PASS} correct answers complete it.`) +
      `<div class="field" style="margin-bottom:22px"><label for="find">Find a rule</label><input id="find" type="search" placeholder="Try: since, passive, comma" autocomplete="off"></div><div id="out"></div>`;
    const out = $("#out"), all = () => { out.innerHTML = LV.map(l => { const ls = LESSONS.filter(x => x.level === l); return `<section class="sec" style="margin-top:0;margin-bottom:30px"><h2>${lv(l)} ${LEVEL_INFO[l].name}</h2><ul class="list">${ls.map(g => item(`#/grammar/${g.id}`, "", g.title, g.sum, S.quiz[g.id] != null ? `${S.quiz[g.id]} of 6` : "", passed(g.id))).join("")}</ul></section>`; }).join(""); };
    all(); $("#find").oninput = e => { const q = e.target.value.trim().toLowerCase(); if (q.length < 2) return all();
      const hit = LESSONS.flatMap(g => g.rules).filter(r => `${r.name} ${r.text} ${r.no || ""}`.toLowerCase().includes(q)).sort((a, b) => b.name.toLowerCase().includes(q) - a.name.toLowerCase().includes(q));
      out.innerHTML = hit.length ? `<p class="soft" style="margin-bottom:10px">${hit.length} ${hit.length === 1 ? "rule" : "rules"} found</p>${ruleList(hit)}` : `<p>No rule matches "${esc(q)}". Try one shorter word.</p>`; };
  },

  words(a, b) {
    if (a === "ladders") { main.innerHTML = head("Word ladders", "Start with a word you know and climb. A higher word isn't always better. Choose the one that fits, and use it only when you're sure of it.", ["#/words", "words"]) +
      LADDERS.map(g => `<section class="sec"><h2>${g.group}</h2><div class="ladders">${lines(g.items).map(r => `<article class="ladder"><h3>${esc(r[0][0].toUpperCase() + r[0].slice(1))}</h3><ol>${r.slice(1, 6).map((w, i) => `<li style="--s:${i}">${lv(LV[i ? i + 1 : 1])}<span>${esc(w)}</span></li>`).join("")}</ol><p class="soft small">${esc(r[6])}</p></article>`).join("")}</div></section>`).join(""); return; }
    if (a === "topics") { main.innerHTML = head("Words by IELTS topic", "The same topics return again and again. Learn whole phrases, then use them to answer the question.", ["#/words", "words"]) +
      TOPICS.map(t => `<details><summary>${t.name}</summary><div class="stack"><ul class="phr">${lines(t.items).map(([p, m]) => `<li><b>${esc(p)}</b><br>${esc(m)}</li>`).join("")}</ul>
      <div class="prose"><h3>Practice question</h3><p>${esc(t.q)}</p><p><b>One side:</b> ${esc(t.yes)}</p><p><b>The other side:</b> ${esc(t.no)}</p></div></div></details>`).join(""); return; }
    if (LV.includes(a)) { if (b === "cards") return cards(a); if (b === "quiz") return wordQuiz(a, shuffle(VOCAB[a]).slice(0, 10));
      main.innerHTML = head(`${a} words`, `${LEVEL_INFO[a].name}, IELTS band ${LEVEL_INFO[a].band}. You know ${known(a)} of ${VOCAB[a].length}.`, ["#/words", "words"]) +
      `<p class="row" style="margin-bottom:20px"><a class="btn main" href="#/words/${a}/cards">Learn ten words</a><a class="btn" href="#/words/${a}/quiz">Quiz me</a></p>` + wordList(VOCAB[a]); return; }
    if (a) return pages.missing();
    main.innerHTML = head("Words", "Pick a level, or look up a word. Cards you miss come back sooner.") + `<div class="field" style="margin-bottom:22px"><label for="find">Find a word</label><input id="find" type="search" placeholder="Try: harmful, money, increase" autocomplete="off"></div><div id="out"></div>`;
    const out = $("#out"), all = () => { out.innerHTML = `<ul class="list">${LV.map(l => item(`#/words/${l}`, lv(l), LEVEL_INFO[l].name, `${VOCAB[l].length} words, IELTS band ${LEVEL_INFO[l].band}`, `${known(l)} known`, known(l) === VOCAB[l].length)).join("")}</ul>
      <section class="sec"><h2>Use words better</h2><ul class="list">${item("#/words/ladders", "", "Word ladders", "Replace good, bad, big and more, one step at a time")}${item("#/words/topics", "", "Words by IELTS topic", `${TOPICS.length} common topics with phrases, questions and ideas`)}</ul></section>`; };
    all(); $("#find").oninput = e => { const q = e.target.value.trim().toLowerCase(); if (q.length < 2) return all();
      const hit = ALLWORDS.filter(w => `${w.w} ${w.m}`.toLowerCase().includes(q)).sort((x, y) => y.w.includes(q) - x.w.includes(q)); out.innerHTML = hit.length ? wordList(hit, true) : `<p>No word matches "${esc(q)}". Check the spelling, or try a simpler word.</p>`; };
  },

  ielts(a, b) {
    if (a === "listening" && b) return listening(b); if (a === "reading" && b) return reading(b);
    if (a === "writing" && b) return writing(b); if (a === "speaking" && b) return speaking(b);
    const res = id => S.prac[id] ? (S.prac[id].t ? `${S.prac[id].s} of ${S.prac[id].t}` : "Done") : "";
    if (PAPERS[a]) { const P = PAPERS[a]; let h = head(P.name, `${P.count}, ${P.time}.`, ["#/ielts", "IELTS"]) + `<div class="sheet"><h2 style="margin-bottom:10px">What to expect</h2>${ul(P.facts)}</div>`;
      if (P.how.length) h += `<section class="sec"><h2>How to do it</h2><ol class="steps prose">${P.how.map(([t, d]) => `<li><b>${t}.</b> ${esc(d)}</li>`).join("")}</ol></section>`;
      if (a === "listening") h += `<section class="sec"><h2>Practice</h2><p>Your device reads the recordings aloud, so the voices are less natural than in the real test. For real accents, add podcasts and radio.</p><ul class="list">${LISTENING.map(l => item(`#/ielts/listening/${l.id}`, lv(l.level), l.title, `Part ${l.part}. ${l.kind}`, res(l.id), !!S.prac[l.id])).join("")}</ul></section>`;
      if (a === "reading") h += `<section class="sec"><h2>Practice</h2><ul class="list">${READING.map(l => item(`#/ielts/reading/${l.id}`, lv(l.level), l.title, `${l.kind}, ${l.mins} minutes`, res(l.id), !!S.prac[l.id])).join("")}</ul></section>`;
      if (a === "writing") h += `<section class="sec cols"><div><h2>Task 1 Academic</h2>${steps(WRITING.task1)}</div><div><h2>Task 1 General letter</h2>${steps(WRITING.letter)}</div><div><h2>Task 2 essay</h2>${steps(WRITING.task2)}</div></section>
        <section class="sec"><h2>Learn from examples</h2><ul class="list">${item("#/ielts/writing/compare", "", "Weaker and stronger essay", "The same question answered twice, with notes")}${item("#/ielts/writing/chart-model", "", "Model chart description", "Task 1 Academic")}${item("#/ielts/writing/letter-model", "", "Model letter", "Task 1 General")}</ul></section>
        <section class="sec"><h2>Write your own</h2><ul class="list">${WRITING.prompts.map(p => item(`#/ielts/writing/${p.id}`, "", p.task, esc(p.q.length > 120 ? p.q.slice(0, p.q.lastIndexOf(" ", 115)) + " ..." : p.q), res(p.id), !!S.prac[p.id])).join("")}</ul></section>`;
      if (a === "speaking") h += `<section class="sec"><h2>Practice</h2><ul class="list">${item("#/ielts/speaking/part1", "", "Part 1: short questions", `${SPEAKING.part1.length} topics`, res("part1"), !!S.prac.part1)}${item("#/ielts/speaking/part2", "", "Parts 2 and 3: talk and discussion", `${SPEAKING.part2.length} cards with timers`, res("part2"), !!S.prac.part2)}${item("#/ielts/speaking/model", "", "A model two-minute talk", "Listen, then read why it works")}</ul></section>
        <section class="sec"><h2>Phrases that buy time and add detail</h2><p>Learn the shapes, not whole answers. Examiners notice memorised speeches.</p>${SPEAKING.frames.map(([t, f]) => `<details><summary>${t}</summary><div>${ul(f)}</div></details>`).join("")}</section>
        <section class="sec"><h2>Pronunciation</h2><ul class="prose">${SPEAKING.pron.map(([t, d]) => `<li><b>${t}.</b> ${esc(d)}</li>`).join("")}</ul></section>`;
      main.innerHTML = h; return; }
    if (a === "score") return score(); if (a === "exam-day") return examDay(); if (a) return pages.missing();
    main.innerHTML = head("IELTS practice", "Four papers, about 2 hours 45 minutes in total. The test is now taken on a computer. In some countries you can still choose to write the Writing paper by hand.") +
      `<ul class="list">${Object.entries(PAPERS).map(([k, p]) => item(`#/ielts/${k}`, "", p.name, `${p.count}, ${p.time}`)).join("")}</ul>
      <section class="sec"><h2>Before the test</h2><ul class="list">${item("#/ielts/score", "", "Band score calculator", "Work out your overall band, and how many marks you need")}${item("#/ielts/exam-day", "", "Two-week countdown", "What to do in the last days, and on the day")}</ul></section>
      <section class="sec"><h2>Which test do you need?</h2><div class="prose"><p><b>Academic</b> is usually for university and professional registration. <b>General Training</b> is usually for work and migration. Ask the organisation that wants your score before you book.</p><p>Listening and Speaking are the same in both. Reading and Writing Task 1 are different.</p></div></section>`;
  },

  progress() {
    const passedN = LESSONS.filter(l => passed(l.id)).length, wordsN = LV.reduce((s, l) => s + known(l), 0), t = today(); let streak = 0; for (let d = S.log[t] ? t : t - 1; S.log[d]; d--) streak++;
    const bar = (name, v, m) => `<div><div class="row" style="justify-content:space-between"><b>${name}</b><span>${v} of ${m}</span></div><div class="bar"><i style="width:${v / m * 100}%"></i></div></div>`;
    const pr = [...LISTENING, ...READING, ...WRITING.prompts].map(x => x.id).concat("part1", "part2");
    main.innerHTML = head("Progress", streak ? `You've studied ${streak} ${streak === 1 ? "day" : "days"} in a row.` : "Finish one task today to start a run of study days.") +
    (canSave ? "" : `<p class="notice">This browser isn't saving your progress. Private browsing or full storage can cause this.</p>`) +
    `<div class="sheet stack">${bar("Grammar lessons passed", passedN, LESSONS.length)}${bar("Words known", wordsN, ALLWORDS.length)}${bar("IELTS tasks done", pr.filter(x => S.prac[x]).length, pr.length)}</div>
    <section class="sec cols"><div class="stack"><h2>My plan</h2>
      <div class="field"><label for="lvsel">My level</label><select id="lvsel"><option value="">Not set</option>${LV.map(l => `<option value="${l}" ${S.level === l ? "selected" : ""}>${l}, ${LEVEL_INFO[l].name}</option>`).join("")}</select></div>
      <div class="field"><label for="target">Target band</label><select id="target"><option value="">Not set</option>${[5,5.5,6,6.5,7,7.5,8,8.5,9].map(x => `<option ${S.target == x && S.target !== "" ? "selected" : ""}>${x}</option>`).join("")}</select></div>
      <div class="field"><label for="exam">Test date</label><input type="date" id="exam" value="${esc(S.exam)}"></div><p id="adv" class="soft" role="status"></p><p><a href="#/level">Take the level check again</a></p></div>
    <div class="stack"><h2>Settings</h2>
      <div class="field"><label for="theme">Colours</label><select id="theme">${[["auto","Same as my device"],["light","Light"],["dark","Dark"]].map(([v, x]) => `<option value="${v}" ${S.theme === v ? "selected" : ""}>${x}</option>`).join("")}</select></div>
      <h3>Use another device</h3><p>Your progress is saved in this browser only. To move it, copy the code here and paste it on the other device.</p>
      <p class="row"><button class="btn" id="copy" type="button">Copy my progress code</button></p>
      <div class="field"><label for="code">Paste a progress code</label><textarea class="plain" id="code" spellcheck="false" autocapitalize="off"></textarea></div><p class="row"><button class="btn" id="load" type="button">Load this progress</button></p><p id="msg" role="status"></p>
      <p><button class="btn quiet" id="reset" type="button">Delete my progress</button></p></div></section>`;
    const adv = () => { const T = +S.target; $("#adv").textContent = !S.target || !S.level ? "" : (() => { const need = T >= 8.5 ? "C2" : T >= 7 ? "C1" : T >= 5.5 ? "B2" : "B1"; const gap = LV.indexOf(need) - LV.indexOf(S.level);
      return gap <= 0 ? `Band ${S.target} is around ${need}. You're already there, so spend most of your time on timed IELTS tasks.` : `Band ${S.target} is around ${need}, ${gap} ${gap === 1 ? "level" : "levels"} above yours. Moving up one full level usually takes months, not weeks.`; })(); };
    adv(); const msg = $("#msg");
    $("#lvsel").onchange = e => { S.level = e.target.value || null; S.plan = null; save(); adv(); }; $("#target").onchange = e => { S.target = e.target.value; save(); adv(); }; $("#exam").onchange = e => { S.exam = e.target.value; save(); };
    $("#theme").onchange = e => { S.theme = e.target.value; save(); applyTheme(); };
    $("#copy").onclick = async () => { const c = btoa(unescape(encodeURIComponent(JSON.stringify(S)))); try { await navigator.clipboard.writeText(c); msg.textContent = "Code copied. Paste it on your other device."; } catch (e) { $("#code").value = c; $("#code").select(); msg.textContent = "Copy the code from the box above."; } };
    $("#load").onclick = () => { try { const o = JSON.parse(decodeURIComponent(escape(atob($("#code").value.trim())))); if (!o || typeof o.quiz !== "object") throw 0; S = tidy(o); save(); applyTheme(); pages.progress(); $("#msg").textContent = "Progress loaded."; } catch (e) { msg.textContent = "That code isn't complete. Copy it again from the other device and paste all of it."; } };
    let sure = false; $("#reset").onclick = e => { if (!sure) { sure = true; e.target.textContent = "Tap again to delete everything"; return; } S = blank(); save(); applyTheme(); location.hash = "#/"; };
  },
  missing() { main.innerHTML = head("That page doesn't exist", "The link may be old. Choose a section from the menu, or go back to today's plan.") + `<p><a class="btn main" href="#/">Go to Today</a></p>`; }
};

const steps = a => `<ol class="steps" style="margin-top:10px">${a.map(x => `<li>${esc(x)}</li>`).join("")}</ol>`;
const ruleList = rs => `<ol class="rules">${rs.map(r => `<li><div class="n">${r.n}</div><div class="b"><h3>${esc(r.name)}</h3><p style="max-width:66ch">${esc(r.text)}</p><div class="ex"><span>${esc(r.ex)}</span>${sayBtn(r.ex)}</div>${r.no ? `<div class="fix"><p class="no"><b>Wrong</b><s>${esc(r.no)}</s></p><p class="yes"><b>Right</b><span>${esc(r.yes)}</span></p></div>` : ""}</div></li>`).join("")}</ol>`;
const wordList = (ws, tag) => `<ul class="words ${tag ? "" : "wide"}">${ws.map(w => `<li><div class="t">${tag ? lv(w.l) + " " : ""}${esc(w.w)}<i>${esc(w.p)}</i></div><div class="m">${esc(w.m)}</div><div class="e">${esc(w.e)}</div>${sayBtn(`${w.w}. ${w.e}`)}</li>`).join("")}</ul>`;

/* ---------- word cards: a missed word returns sooner ---------- */
const WAIT = [0, 1, 3, 7, 21];
function cards(l) {
  const d = today(), st = w => S.words[w.w], due = shuffle(VOCAB[l].filter(w => st(w) && st(w).d <= d)), fresh = shuffle(VOCAB[l].filter(w => !st(w))), rest = VOCAB[l].filter(w => st(w) && st(w).d > d).sort((a, b) => st(a).d - st(b).d);
  const set = [...due, ...fresh, ...rest].slice(0, 10), q = set.slice(); let got = 0; const seen = new Set();
  main.innerHTML = head(`Ten ${l} words`, "Say the meaning to yourself before you look.", [`#/words/${l}`, `${l} words`]) + `<div id="box"></div>`; const box = $("#box");
  const show = () => { if (!q.length) { log("w"); box.innerHTML = `<div class="card"><h2>You've finished these ten words</h2><p>${seen.size ? `${seen.size} ${seen.size === 1 ? "word" : "words"} needed another look. ${seen.size === 1 ? "It" : "They"} will come back first.` : "You knew all of them."}</p><p class="row"><button class="btn main" id="qz" type="button">Quiz these words</button><button class="btn" id="more" type="button">Ten more words</button></p></div>`;
      $("#qz").onclick = () => wordQuiz(l, set); $("#more").onclick = () => cards(l); return; }
    const w = q[0]; box.innerHTML = `<div class="card"><p class="soft small">${got} of ${set.length} done</p><div class="row"><div class="w" tabindex="-1">${esc(w.w)}</div>${sayBtn(w.w)}</div><p class="soft">${esc(w.p)}</p><div class="back2"></div></div><div class="pair"><button class="btn main" style="grid-column:1/-1" id="flip" type="button">Show the meaning</button></div>`;
    $("#flip").onclick = () => { $(".back2").innerHTML = `<p style="font-size:1.15rem">${esc(w.m)}</p><div class="ex" style="margin-top:10px"><span>${esc(w.e)}</span>${sayBtn(w.e)}</div>`; say$(`${w.m}. ${w.e}`);
      $(".pair").innerHTML = `<button class="btn" id="no" type="button">Still learning</button><button class="btn main" id="ok" type="button">I knew it</button>`;
      $("#ok").onclick = () => { q.shift(); got++; if (!seen.has(w.w)) { const b = Math.min(4, (st(w) ? st(w).b : 0) + (st(w) ? 1 : 2)); S.words[w.w] = { b, d: d + WAIT[b] }; } save(); show(); };
      $("#no").onclick = () => { q.push(q.shift()); seen.add(w.w); S.words[w.w] = { b: 1, d: d + 1 }; save(); show(); }; $("#ok").focus({ preventScroll: true }); }; };
  show();
}
function wordQuiz(l, set) {
  main.innerHTML = head(`Quiz: ${l} words`, "Choose the word that matches the meaning.", [`#/words/${l}`, `${l} words`]) + `<div id="box"></div>`;
  const qs = shuffle(set).map(w => { const same = VOCAB[l].filter(x => x !== w && x.p.split(",")[0] === w.p.split(",")[0]), pool = same.length > 2 ? same : VOCAB[l].filter(x => x !== w); return { q: w.m[0].toUpperCase() + w.m.slice(1), a: w.w, o: [w.w, ...shuffle(pool).slice(0, 2).map(x => x.w)], why: w.e, w }; });
  runQuiz($("#box"), qs, (s, t, wrong) => { wrong.forEach(q => S.words[q.w.w] = { b: 1, d: today() }); log("w");
    $("#box").innerHTML = `<div class="quiz"><p class="score">${s} of ${t}</p><p style="margin:8px 0 16px">${wrong.length ? `Practise again: ${wrong.map(q => esc(q.a)).join(", ")}.` : "Every answer was right."}</p><p class="row"><a class="btn main" href="#/words/${l}">Back to ${l} words</a></p></div>`; });
}

/* ---------- listening ---------- */
function listening(id) {
  const L = LISTENING.find(x => x.id === id); if (!L) return pages.missing();
  main.innerHTML = head(L.title, `Listening Part ${L.part}. ${L.kind}.`, ["#/ielts/listening", "Listening"]) + `<p class="prose">${esc(L.tip)}</p>
    <div class="sheet stack" style="margin:20px 0"><div class="row"><button class="btn main" id="play" type="button">Play the recording</button><label class="row" style="min-height:44px"><input type="checkbox" id="slow" style="width:22px;height:22px"> Slower</label></div>
    <p class="soft small" id="pst" role="status">Read the questions first. In the real test you hear it once.</p><div id="script" hidden></div></div><h2 style="margin-bottom:16px">Questions</h2><div id="form"></div><div id="res"></div>`;
  let on = false, plays = 0; const b = $("#play"), st = $("#pst");
  const showScript = () => { const s = $("#script"); s.hidden = false; const two = L.script.some(x => x[0] === "B"); s.innerHTML = `<h3 style="margin-bottom:8px">Script</h3><div class="script">${L.script.map(([w, t]) => `<p>${two ? `<b>${w}:</b> ` : ""}${esc(t)}</p>`).join("")}</div>`; };
  b.onclick = () => { if (on) { stopSpeech(); on = false; b.textContent = "Play from the start"; st.textContent = "Stopped."; return; }
    on = true; plays++; b.textContent = "Stop"; st.textContent = plays === 1 ? "Playing. Answer as you listen." : `Playing. This is listen number ${plays}.`;
    speak(L.script, $("#slow").checked ? 0.8 : 1, ok => { on = false; b.textContent = "Play again"; if (ok) st.textContent = "Finished. Check your answers, or listen again."; else { b.textContent = "Try the sound again"; st.innerHTML = `This browser couldn't play the voices. Check your sound, or try Safari or Chrome. You can also <button type="button" class="btn quiet" id="sc">show the script</button> and ask someone to read it to you.`; $("#sc").onclick = showScript; } }); };
  $("#form").append(questionForm(L, (s, t) => { record(id, s, t); showScript(); result(s, t, "#/ielts/listening", "Now play it again and follow the script. Find the words that gave each answer."); }));
}
const result = (s, t, back, tip) => { $("#res").innerHTML = `<div class="sheet" style="margin-top:24px" tabindex="-1"><p class="score">${s} of ${t}</p><p style="margin:8px 0 14px">${tip}</p><a class="btn" href="${back}">More practice</a></div>`; $("#res .sheet").focus(); };

/* ---------- reading ---------- */
function reading(id) {
  const R = READING.find(x => x.id === id); if (!R) return pages.missing();
  main.innerHTML = head(R.title, `${R.kind}. Try it in ${R.mins} minutes.`, ["#/ielts/reading", "Reading"]) + `<p class="prose">${esc(R.tip)}</p>
    <div class="row" style="margin:16px 0"><button class="btn" id="tm" type="button">Start ${R.mins}-minute timer</button><span id="clock" class="timer" style="font-size:1.6rem" role="timer"></span></div>
    <div class="sheet passage">${paras(R.paras)}</div><h2 style="margin:28px 0 16px">Questions</h2><div id="form"></div><div id="res"></div>`;
  let stop = () => {}; $("#tm").onclick = e => { e.target.remove(); stop = countdown($("#clock"), R.mins * 60, () => say$("Time is up. Finish the question you are on, then check.")); };
  $("#form").append(questionForm(R, (s, t) => { stop(); record(id, s, t); result(s, t, "#/ielts/reading", "For each wrong answer, find the exact words in the text that prove the right one."); }));
}

/* ---------- writing ---------- */
function chart() { const { title, years, series } = WRITING.chart, W = 560, H = 330, L = 44, B = 262, T = 46, y = v => B - v / 70 * (B - T);
  return `<figure style="margin:0"><svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}. ${series.map(([n, v]) => `${n}: ${v.map((x, i) => `${x}% in ${years[i]}`).join(", ")}`).join(". ")}"><text x="8" y="22" style="font-weight:700">${title}</text>
    ${[0,20,40,60].map(v => `<line class="g" x1="${L}" x2="${W - 8}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 5}" text-anchor="end">${v}</text>`).join("")}
    ${years.map((yr, i) => { const x0 = L + 22 + i * 168; return series.map(([, v], k) => `<rect class="s${k}" x="${x0 + k * 42}" y="${y(v[i])}" width="38" height="${B - y(v[i])}"/><text x="${x0 + k * 42 + 19}" y="${y(v[i]) - 6}" text-anchor="middle">${v[i]}</text>`).join("") + `<text x="${x0 + 61}" y="${B + 22}" text-anchor="middle">${yr}</text>`; }).join("")}
    ${series.map(([n], k) => `<rect class="s${k}" x="${[60, 160, 330][k]}" y="304" width="14" height="14"/><text x="${[80, 180, 350][k]}" y="316">${n}</text>`).join("")}</svg></figure>`; }
function checkText(t, p) {
  const out = [], words = t.match(/[A-Za-z][A-Za-z'’-]*/g) || [], count = (t.match(/\S+/g) || []).length, low = " " + t.toLowerCase().replace(/’/g, "'").replace(/\s+/g, " ") + " ", ps = t.split(/\n+/).filter(x => x.trim()), sents = t.match(/[^.?!]+[.?!]*/g) || [];
  if (count < p.min) out.push(`You have ${count} words. Write at least ${p.min}, because short answers lose marks.`); else if (count > p.min * 1.6) out.push(`You have ${count} words. Longer isn't better if it costs you checking time.`);
  const needP = 3; if (ps.length < needP) out.push(`You have ${ps.length} ${ps.length === 1 ? "paragraph" : "paragraphs"}. Use ${p.min === 250 ? "four or five" : "at least three"}, with one idea in each.`);
  if (p.id !== "w4") { const c = [...new Set(low.match(/\b(?:[a-z]+n't|i'm|it's|they're|we're|you're|i've|that's|there's|don't|i'll|he's|she's)\b/g) || [])]; if (c.length) out.push(`Write short forms in full in formal writing: ${c.slice(0, 5).join(", ")}.`); }
  [[/\b(advices|informations|furnitures|equipments|homeworks|researches|childrens|peoples|knowledges|luggages)\b/g, "These nouns have no plural s"],
   [/\b(am agree|are agree|discuss(?:ed)? about|return(?:ed)? back|despite of|according to me|more better|more easier|more cheaper|most best)\b/g, "Check these phrases"],
   [/\b((?:can|could|must|should|may|might|will|would) to)\b/g, "A modal verb has no \"to\" after it"],
   [/\b((?:didn't|did not) (?:went|saw|came|had|made|took|gave|got|bought|knew|told|said|thought|found))\b/g, "Use the plain verb after \"did not\""],
   [/\b(there is (?:many|several|a lot of people|few|some people|two|three))\b/g, "Use \"there are\" with a plural noun"],
   [/\b(peoples? (?:is|has|was|thinks|wants|needs|does))\b/g, "\"People\" takes a plural verb"],
   [/(although [^.]{3,90}, but)\b/g, "Use \"although\" or \"but\", never both"], [/(because [^.]{3,90}, so)\b/g, "Use \"because\" or \"so\", never both"],
   [/\b(nowadays|in this modern era|since the dawn of|last but not least|in a nutshell|every coin has two sides)\b/g, "Overused in IELTS essays, so try something more direct"],
   [/\b(a lot of|lots of|kids|stuff|gonna|wanna|really|good|bad|big|thing|things|get|nice)\b/g, "Try a more exact word. See the word ladders"]].forEach(([re, msg]) => { const m = [...new Set(low.match(re) || [])]; if (m.length) out.push(`${msg}: ${m.slice(0, 6).join(", ")}.`); });
  if (/(^|\s)i(\s|')/.test(t)) out.push("Write \"I\" with a capital letter.");
  const long = sents.filter(s => (s.match(/\S+/g) || []).length > 40).length; if (long) out.push(`${long} ${long === 1 ? "sentence has" : "sentences have"} more than 40 words. Split ${long === 1 ? "it" : "them"} if you had to read twice.`);
  const stop = new Set("about above after again against because before being between could every first from have however into more most much only other others over people should some such than that their them then there these they this those through under very were what when where which while will with would your also many been does doing dear".split(" ")), cnt = {};
  words.forEach(w => { w = w.toLowerCase(); if (w.length > 3 && !stop.has(w)) cnt[w] = (cnt[w] || 0) + 1; }); const rep = Object.entries(cnt).filter(([, c]) => c >= 6).sort((a, b) => b[1] - a[1]).slice(0, 4);
  if (rep.length) out.push(`Words you use most: ${rep.map(([w, c]) => `${w} (${c})`).join(", ")}. Can you rephrase some of them?`);
  return out;
}
function writing(id) {
  const W = WRITING, back = ["#/ielts/writing", "Writing"], note = `<p class="soft small" style="margin-top:14px">Written for this course as an example of strong writing. An examiner hasn't marked it.</p>`;
  if (id === "compare") { const c = W.compare; main.innerHTML = head("Weaker and stronger essay", esc(c.q), back) + `<div class="stack" style="gap:34px"><section><h2 style="margin-bottom:12px">Weaker answer (part of it)</h2><div class="sheet"><div class="weak prose">${paras(c.weak)}</div></div><h3 style="margin:16px 0 8px">What holds it back</h3>${ul(c.weakNotes, "prose")}</section>
    <section><h2 style="margin-bottom:12px">Stronger answer</h2><div class="sheet"><div class="strong prose">${paras(c.strong)}</div></div><h3 style="margin:16px 0 8px">Why it works</h3>${ul(c.strongNotes, "prose")}${note}</section></div>`; return; }
  if (id === "chart-model") { main.innerHTML = head("Model chart description", esc(W.prompts[0].q), back) + chart() + `<div class="sheet prose" style="margin-top:20px;max-width:none">${W.modelTask1.map(p => `<p style="max-width:66ch">${esc(p)}</p>`).join("")}</div><h3 style="margin:18px 0 8px">Notice</h3>${ul(["The overview comes second and has no figures.","Every number is compared with another number.","\"Exactly twice\", \"three percentage points\" and \"almost doubling\" are exact and easy to check.","No reasons are given, because the chart doesn't show any."], "prose")}${note}`; return; }
  if (id === "letter-model") { main.innerHTML = head("Model letter", esc(W.prompts[2].q), back) + `<div class="sheet"><div class="prose">${paras(W.modelLetter)}</div></div><h3 style="margin:18px 0 8px">Notice</h3>${ul(["The first sentence gives the reason for writing.","Each point in the question has its own paragraph.","The tone stays polite and formal: \"I would be very grateful if you could ...\"","\"Yours faithfully\" matches \"Dear Sir or Madam\"."], "prose")}${note}`; return; }
  const p = W.prompts.find(x => x.id === id); if (!p) return pages.missing();
  main.innerHTML = head(p.task, "", back) + `<div class="prose" style="margin-bottom:18px"><p>${esc(p.q)}</p></div>${p.chart ? chart() : ""}
    <div class="row" style="margin:18px 0 10px"><span class="timer" id="clock" role="timer">${p.time}:00</span><button class="btn" id="tm" type="button">Start the timer</button></div>
    <label for="txt" style="font-weight:700">Your answer</label><textarea id="txt" spellcheck="false" maxlength="12000"></textarea>
    <p class="row" style="justify-content:space-between;margin:8px 0 16px"><span id="wc"></span><span class="soft small">Your draft is saved in this browser.</span></p>
    <p class="row"><button class="btn main" id="chk" type="button">Check my writing</button><button class="btn" id="cp" type="button">Copy my answer</button></p><p id="cpm" role="status" class="soft small" style="margin-top:8px"></p><div id="fb"></div>`;
  const tx = $("#txt"); tx.value = S.drafts[id] || ""; const wc = () => { const c = (tx.value.match(/\S+/g) || []).length; $("#wc").textContent = `${c} of at least ${p.min} words`; };
  wc(); let sv; tx.oninput = () => { wc(); clearTimeout(sv); sv = setTimeout(keep, 500); }; const keep = () => { S.drafts[id] = tx.value; save(); }; cleanup.push(() => { clearTimeout(sv); if (S.drafts[id] !== tx.value && (tx.value || S.drafts[id])) keep(); });
  $("#tm").onclick = e => { e.target.remove(); countdown($("#clock"), p.time * 60, () => say$("Time is up.")); };
  $("#cp").onclick = async () => { try { await navigator.clipboard.writeText(tx.value); $("#cpm").textContent = "Answer copied. Send it to a teacher or paste it into Claude for detailed feedback."; } catch (e) { tx.select(); $("#cpm").textContent = "Your answer is selected. Use your device's Copy command."; } };
  $("#chk").onclick = () => { if (!tx.value.trim()) { $("#fb").innerHTML = `<p class="notice" style="margin-top:16px">Write your answer first, then check it.</p>`; return; } keep(); const f = checkText(tx.value, p);
    $("#fb").innerHTML = `<section class="sheet stack" style="margin-top:22px" tabindex="-1"><h2>Things to look at</h2><ul class="finds">${f.length ? f.map(x => `<li>${esc(x)}</li>`).join("") : `<li class="ok">None of the common problems were found.</li>`}</ul><p class="soft small">This check looks for common patterns. It can miss errors, and it can't give you a band.</p>
      <h2>Now read it yourself</h2><ul class="checks">${W.check.map(c => `<li><label><input type="checkbox"><span>${c}</span></label></li>`).join("")}</ul><p><button class="btn main" id="dn" type="button">Mark as done</button></p></section>`; $("#fb .sheet").focus();
    $("#dn").onclick = e => { S.prac[id] = { s: 1 }; log("p"); e.target.textContent = "Done"; e.target.disabled = true; }; };
}

/* ---------- speaking ---------- */
function speaking(k) {
  const back = ["#/ielts/speaking", "Speaking"], P = SPEAKING;
  if (k === "model") { main.innerHTML = head("A model two-minute talk", esc(P.modelCue), back) + `<p class="row" style="margin-bottom:16px"><button class="btn main" id="pl" type="button">Listen</button></p><div class="sheet"><div class="prose">${paras(P.model)}</div></div><h3 style="margin:18px 0 8px">Why it works</h3>${ul(P.modelNotes, "prose")}<p class="soft small" style="margin-top:14px">Written for this course as an example of a strong answer. An examiner hasn't marked it.</p>`;
    let on = false; $("#pl").onclick = e => { if (on) { stopSpeech(); on = false; e.target.textContent = "Listen"; return; } on = true; e.target.textContent = "Stop"; speak(P.model.map(t => ["A", t]), 1, ok => { on = false; e.target.textContent = ok ? "Listen again" : "Sound isn't available here"; }); }; return; }
  if (k === "part1") { let i = Math.floor(Math.random() * P.part1.length); const show = () => { cleanup.splice(0).forEach(f => f()); const [t, q] = P.part1[i]; main.innerHTML = head("Part 1: short questions", "Answer each question in two or three sentences: answer, reason, detail.", back) + `<div class="sheet stack"><h2>${t}</h2>${q.map(x => `<div class="ex" style="font-style:normal"><span>${esc(x)}</span>${sayBtn(x)}</div>`).join("")}<div id="rec"></div></div><p class="row" style="margin-top:18px"><button class="btn main" id="nx" type="button">Next topic</button><button class="btn" id="dn" type="button">Mark as done</button></p>
      <section class="sec"><h2>From short to full</h2><div class="prose"><p><b>Do you enjoy cooking?</b></p><p class="weak">Yes, I like it.</p><p class="strong">I do, although I only cook at weekends. During the week I get home late, so I tend to eat something quick. On Sundays I like to try a recipe from my mother's old cookbook.</p></div></section>`;
      recorder($("#rec")); $("#nx").onclick = () => { i = (i + 1) % P.part1.length; stopSpeech(); show(); }; $("#dn").onclick = e => { S.prac.part1 = { s: 1 }; log("p"); e.target.textContent = "Done"; e.target.disabled = true; }; }; show(); return; }
  if (k !== "part2") return pages.missing();
  let i = Math.floor(Math.random() * P.part2.length);
  const show = () => { cleanup.splice(0).forEach(f => f()); const c = P.part2[i];
    main.innerHTML = head("Parts 2 and 3: talk and discussion", "One minute to make notes, then up to two minutes to talk.", back) + `<div class="cue"><b>${esc(c.t)}</b><p>You should say:</p>${ul(c.b)}<p>${esc(c.e)}</p></div>
      <div class="stack" style="margin-top:18px"><p class="soft" id="phase" role="status">Press start when you're ready. Write key words, not sentences.</p><span class="timer" id="clock" role="timer">1:00</span><p class="row"><button class="btn main" id="go" type="button">Start one minute of preparation</button><button class="btn" id="nx" type="button">Another card</button></p><div id="rec"></div></div>
      <section class="sec"><h2>Part 3: discussion</h2><p>Give an opinion, a reason and an example. Then look at the other side.</p><div class="sheet">${c.p3.map(x => `<div class="ex" style="font-style:normal"><span>${esc(x)}</span>${sayBtn(x)}</div>`).join("")}</div><p style="margin-top:16px"><button class="btn" id="dn" type="button">Mark as done</button></p></section>`;
    recorder($("#rec")); const go = $("#go"), ck = $("#clock"), ph = $("#phase"); let stop = () => {};
    const talk = () => { stop(); ph.textContent = "Speak now. Keep going until the time runs out."; go.textContent = "Start again"; go.onclick = show; stop = countdown(ck, 120, () => { ph.textContent = "Two minutes. In the test, the examiner stops you here."; say$("Two minutes. Stop here."); }); };
    go.onclick = () => { ph.textContent = "Prepare. One or two key words for each point is enough."; go.textContent = "Start talking now"; go.onclick = talk; stop = countdown(ck, 60, () => { ph.textContent = "Preparation is over. Press the button and speak."; say$("Preparation is over."); }); };
    $("#nx").onclick = () => { i = (i + 1) % P.part2.length; show(); }; $("#dn").onclick = e => { S.prac.part2 = { s: 1 }; log("p"); e.target.textContent = "Done"; e.target.disabled = true; }; };
  show();
}

/* ---------- score and exam day ---------- */
const overall = a => Math.floor(a.reduce((x, y) => x + y, 0) / a.length * 2 + 0.5) / 2;
function score() { const N = ["Listening","Reading","Writing","Speaking"], opt = Array.from({ length: 19 }, (_, i) => i / 2).reverse();
  main.innerHTML = head("Band score calculator", "Your overall band is the average of the four papers, rounded to the nearest half band. An average ending in .25 or .75 goes up.", ["#/ielts", "IELTS"]) +
  `<div class="sheet stack"><div class="cols" style="gap:16px">${N.map((x, i) => `<div class="field"><label for="b${i}">${x}</label><select id="b${i}">${opt.map(o => `<option ${o === 7 ? "selected" : ""}>${o.toFixed(1)}</option>`).join("")}</select></div>`).join("")}</div><p>Overall band</p><p class="score" id="ov" role="status"></p><p id="tip" class="soft"></p></div>
  <section class="sec"><h2>Marks out of 40</h2><p>These are the average marks that ielts.org publishes. The exact number changes a little from test to test.</p><div class="tablewrap"><table><tr><th>Band</th>${Object.keys(RAW).map(k => `<th>${k}</th>`).join("")}</tr>${[4,5,6,7,8].map(b => `<tr><td>${b}</td>${Object.values(RAW).map(r => `<td>${(r.find(x => x[0] === b) || [, "not listed"])[1]}</td>`).join("")}</tr>`).join("")}</table></div><p class="small" style="margin-top:12px">Source: <a href="https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail" rel="noopener">IELTS scoring in detail</a></p></section>`;
  const calc = () => { const v = N.map((_, i) => +$(`#b${i}`).value), o = overall(v); $("#ov").textContent = o.toFixed(1); const lo = Math.min(...v), k = v.indexOf(lo), up = v.map((x, i) => i === k ? Math.min(9, x + 0.5) : x);
    $("#tip").textContent = o === 9 ? "" : overall(up) > o ? `Half a band more in ${N[k]} would take you to ${overall(up).toFixed(1)}.` : `Your average is ${(v.reduce((a, b) => a + b) / 4).toFixed(3).replace(/0+$/, "").replace(/\.$/, "")}. You need ${(o + 0.25).toFixed(2)} for the next half band.`; };
  N.forEach((_, i) => $(`#b${i}`).onchange = calc); calc(); }
function examDay() { const G = [["Two weeks before",["Do one full practice test on a computer, in one sitting.","List the three mistakes you make most. Work on those and nothing new.","Practise typing for 40 minutes without spell check."]],["One week before",["Do one timed paper a day.","Record a two-minute talk every day and listen to it once.","Check the start time, the address and which ID you must bring."]],["The day before",["Read something easy in English and watch something you enjoy.","Don't learn new words.","Pack your ID and go to bed early."]],["On the day",["Eat, and arrive early.","Listening: look ahead, and let missed answers go.","Reading: about 20 minutes a passage, and answer everything.","Writing: start Task 2 after 20 minutes, because it counts for more.","Speaking: give full answers. If you make a mistake, correct it and go on."]]];
  main.innerHTML = head("Two-week countdown", "In the last two weeks, sharpen what you already know.", ["#/ielts", "IELTS"]) + `<div class="stack" style="gap:26px">${G.map(([t, a]) => `<section><h2 style="margin-bottom:8px">${t}</h2>${ul(a, "prose")}</section>`).join("")}</div>`; }

/* ---------- router ---------- */
function route(first) {
  cleanup.splice(0).forEach(f => { try { f(); } catch (e) {} }); stopSpeech();
  const [p = "", a, b] = location.hash.replace(/^#\/?/, "").split("/").map(x => { try { return decodeURIComponent(x); } catch (e) { return x; } }); const key = p || "today";
  (Object.prototype.hasOwnProperty.call(pages, key) ? pages[key] : pages.missing)(a, b);
  document.querySelectorAll("[data-nav]").forEach(x => x.dataset.nav === key ? x.setAttribute("aria-current", "page") : x.removeAttribute("aria-current"));
  const h = $("h1"); document.title = (h && key !== "today" ? h.textContent + " | " : "") + "Band by Band: English and IELTS training";
  if (first !== true) { scrollTo(0, 0); main.focus({ preventScroll: true }); }
}
document.querySelector(".skip").onclick = e => { e.preventDefault(); main.focus(); };
addEventListener("hashchange", route); route(true);
if ("serviceWorker" in navigator && isSecureContext) navigator.serviceWorker.register("sw.js").catch(() => {});
