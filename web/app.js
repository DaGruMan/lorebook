"use strict";
const $ = id => document.getElementById(id);
const KINDS = {
  session: ["Sessions", "Session"], npc: ["People", "Person"], place: ["Places", "Place"], faction: ["Factions", "Faction"],
  event: ["Events", "Event"], lore: ["Lore", "Lore"], thread: ["Loose threads", "Loose thread"], encounter: ["Encounters", "Encounter"],
};
const STATUS = { npc: ["alive", "missing", "dead"], thread: ["open", "resolved"], encounter: ["planned", "played"] };
const SLOTS = { where: "Where", who: "Who", echo: "What came before", trouble: "The trouble", twist: "The twist", leads: "Where it leads" };

let book = { name: "", party: "", tone: "", entries: [] };
let links = [], claude = false, current = null;
let closed = new Set(), enc = null, held = new Set();

/* ---------- talking to the server ---------- */
async function api(method, path, data, extra) {
  let res;
  try {
    res = await fetch(path, { method, headers: { "Content-Type": "application/json", "X-Lorebook": "1" }, body: data === undefined ? undefined : JSON.stringify(data), ...extra });
  } catch {
    throw new Error("Lorebook isn't answering. Is its window still open?");
  }
  const text = await res.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { /* not JSON: handled below */ }
  if (!res.ok) {
    const e = new Error((body && body.error && body.error.message) || (body && body.message) || "Something went wrong (" + res.status + ").");
    e.status = res.status;
    throw e;
  }
  return body;
}
function make(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}
const byId = id => book.entries.find(e => e.id === id);
const live = () => book.entries.filter(e => !e.trashed);
function put(entry) {
  const i = book.entries.findIndex(e => e.id === entry.id);
  if (i < 0) book.entries.push(entry); else book.entries[i] = entry;
}
function say(id, text, bad) { $(id).textContent = text; $(id).classList.toggle("bad", !!bad); }

/* ---------- panels ---------- */
function go(where) {
  const side = where !== "list" && where !== "write";
  document.body.dataset.view = side ? "side" : where;
  if (side) document.body.dataset.side = where;
  for (const b of document.querySelectorAll(".views button")) b.classList.toggle("on", b.dataset.go === where);
  for (const b of document.querySelectorAll(".tabs button")) b.classList.toggle("on", b.dataset.go === document.body.dataset.side);
}
for (const b of document.querySelectorAll("[data-go]")) b.addEventListener("click", () => go(b.dataset.go));

/* ---------- the list ---------- */
function drawList() {
  const box = $("entries"), q = $("search").value.trim().toLowerCase();
  const hit = e => !q || [e.name, e.aka, e.summary, e.body].some(t => t.toLowerCase().includes(q));
  box.replaceChildren();
  let shown = 0;
  const group = (key, title, rows) => {
    if (!rows.length) return;
    shown += rows.length;
    const open = q || !closed.has(key);
    const head = make("button", "group", title);
    head.append(make("span", "", String(rows.length)));
    head.setAttribute("aria-expanded", String(!!open));
    head.addEventListener("click", () => { closed.has(key) ? closed.delete(key) : closed.add(key); drawList(); });
    box.append(head);
    if (!open) return;
    for (const e of rows) {
      const over = e.status === "dead" || e.status === "resolved";
      const b = make("button", "item" + (e.id === current ? " on" : "") + (over ? " gone" : ""), e.name);
      if (e.summary) b.append(make("small", "", e.summary));
      b.addEventListener("click", () => openEntry(e.id));
      box.append(b);
    }
  };
  for (const kind in KINDS) {
    const rows = live().filter(e => e.kind === kind && hit(e));
    if (kind === "session") rows.sort((a, b) => b.session - a.session);
    else if (kind !== "event" && kind !== "encounter") rows.sort((a, b) => a.name.localeCompare(b.name));
    group(kind, KINDS[kind][0], rows);
  }
  group("bin", "Bin", book.entries.filter(e => e.trashed && hit(e)));
  if (!shown) box.append(make("p", "note", q ? "Nothing mentions “" + $("search").value.trim() + "”." : "Nothing here yet."));
}
$("search").addEventListener("input", drawList);

/* ---------- writing and saving ---------- */
const FIELDS = { name: "f-name", aka: "f-aka", summary: "f-summary", body: "f-body", status: "f-status" };
let dirty = false, timer = 0, saving = null;

function openEntry(id, stay) {
  if (id !== current) flush();
  current = id;
  const e = byId(id);
  $("editor").hidden = !e;
  $("empty").hidden = !!e;
  if (e) {
    $("f-kind").textContent = KINDS[e.kind][1];
    const choices = STATUS[e.kind] || [];
    $("f-aka").parentElement.hidden = e.kind === "session";
    $("status-box").hidden = !choices.length;
    $("f-status").replaceChildren(...choices.map(s => new Option(s[0].toUpperCase() + s.slice(1), s)));
    if (choices.length && !choices.includes(e.status)) $("f-status").add(new Option("Not set", e.status), 0);
    for (const k in FIELDS) $(FIELDS[k]).value = e[k];
    $("f-session").value = e.session || "";
    $("bin").textContent = e.trashed ? "Take out of the bin" : "Put in the bin";
    if (!stay) go("write");
    $("editor").scrollTop = 0;
  } else drawWelcome();
  drawList(); drawLinks(); drawAskCheck();
}
function readFields(e) {
  const next = { ...e };
  for (const k in FIELDS) next[k] = $(FIELDS[k]).value;
  if (!STATUS[e.kind]) next.status = e.status;
  next.session = Math.max(0, Math.min(9999, parseInt($("f-session").value, 10) || 0));
  return next;
}
function edited() {
  dirty = true;
  const e = byId(current);
  if (e) put(readFields(e));
  say("saved", "Saving…");
  clearTimeout(timer);
  timer = setTimeout(flush, 700);
}
$("editor").addEventListener("input", edited);
$("editor").addEventListener("submit", ev => { ev.preventDefault(); flush(); });

/* One save at a time, so each carries the number the last one came back with. */
function flush() {
  clearTimeout(timer);
  if (!dirty || !byId(current)) return saving || Promise.resolve(true);
  dirty = false;
  const id = current;
  saving = (saving || Promise.resolve()).then(() => saveEntry(id));
  return saving;
}
async function saveEntry(id) {
  const sent = { ...byId(id) };
  try {
    const got = await api("PUT", "/api/entries/" + id, sent);
    const now = byId(id);
    now.rev = got.entry.rev;
    links = got.links;
    if (!(dirty && current === id)) say("saved", "Saved");
    drawList(); drawLinks(); drawPlaces();
    return true;
  } catch (e) {
    say("saved", e.message, true);
    if (e.status !== 409 && e.status !== 400 && current === id) {
      dirty = true;
      clearTimeout(timer);
      timer = setTimeout(flush, 5000);
    }
    return false;
  }
}
addEventListener("beforeunload", ev => {
  if (!dirty && !$("saved").classList.contains("bad")) return;
  flush();
  ev.preventDefault();
});
document.addEventListener("visibilitychange", () => { if (document.hidden) flush(); });
$("bin").addEventListener("click", () => {
  const e = byId(current);
  e.trashed = !e.trashed;
  $("bin").textContent = e.trashed ? "Take out of the bin" : "Put in the bin";
  edited(); flush();
});

/* ---------- links ---------- */
function ref(e, note) {
  const b = make("button", "ref", e.name);
  b.append(make("small", "", KINDS[e.kind][1] + (note ? ". " + note : "")));
  b.addEventListener("click", () => openEntry(e.id));
  return b;
}
/* Names of two or more capitalised words that the notebook doesn't know yet. */
function strangers(e) {
  const known = new Set();
  for (const x of book.entries) for (const n of [x.name, ...x.aka.split(",")]) known.add(n.trim().toLowerCase().replace(/^the /, ""));
  const found = new Map();
  const re = /\p{Lu}[\p{L}'’]+(?:\s+(?:of|the|of the|de|von))?(?:\s+\p{Lu}[\p{L}'’]+)+/gu;
  for (const m of (e.summary + "\n" + e.body).split("\n").join(" . ").matchAll(re)) {
    const name = m[0].replace(/['’]s$/, "").replace(/^(The|A|An|And|But|When|After|Before|In|At|If|Then|Who|What) /, "");
    const key = name.toLowerCase().replace(/^the /, "");
    if (!/\s/.test(name) || known.has(key) || [...known].some(k => k.length > 3 && (" " + key + " ").includes(" " + k + " "))) continue;
    found.set(key, name);
  }
  return [...found.values()].slice(0, 8);
}
function drawLinks() {
  const box = $("pane-links"), e = byId(current);
  box.replaceChildren();
  if (!e) { box.append(make("p", "note", "Open an entry to see what it's tied to.")); return; }
  const times = n => n > 1 ? "named " + n + " times" : "";
  const out = links.filter(l => l.source === e.id).map(l => ref(byId(l.to), times(l.count)));
  const back = links.filter(l => l.to === e.id).map(l => ref(byId(l.source), byId(l.source).session && byId(l.source).kind !== "session" ? "Session " + byId(l.source).session : times(l.count)));
  box.append(make("h3", "", "Mentioned in"), ...(back.length ? back : [make("p", "note", "Nothing else names " + e.name + " yet.")]));
  box.append(make("h3", "", "Mentions"), ...(out.length ? out : [make("p", "note", "These notes don't name anything else in the notebook yet.")]));
  const news = strangers(e);
  if (news.length) {
    box.append(make("h3", "", "Not in the notebook yet"));
    for (const n of news) {
      const b = make("button", "ref", n);
      b.append(make("small", "", "Add an entry"));
      b.addEventListener("click", () => openNew("npc", n));
      box.append(b);
    }
  }
}

/* ---------- new entry, about, files ---------- */
for (const k in KINDS) $("new-kind").add(new Option(KINDS[k][1], k));
function suggestName() {
  if ($("new-kind").value === "session" && !$("new-name").value) {
    $("new-name").value = "Session " + (Math.max(0, ...live().map(e => e.session)) + 1);
  }
}
function openNew(kind, name) {
  $("new-kind").value = kind; $("new-name").value = name || "";
  suggestName();
  say("new-note", "", true);
  $("new-box").showModal();
  $("new-name").focus();
}
$("new-open").addEventListener("click", () => openNew((byId(current) || { kind: "npc" }).kind));
$("new-kind").addEventListener("change", () => { if (/^Session \d+$/.test($("new-name").value)) $("new-name").value = ""; suggestName(); });
$("new-save").addEventListener("click", async ev => {
  ev.preventDefault();
  const kind = $("new-kind").value, name = $("new-name").value.trim();
  const n = kind === "session" ? parseInt((name.match(/\d+/) || [0])[0], 10) : 0;
  try {
    await flush();
    const got = await api("POST", "/api/entries", { kind, name, status: (STATUS[kind] || [""])[0], session: Math.min(9999, n) });
    put(got.entry); links = got.links;
    $("new-box").close();
    closed.delete(kind); $("search").value = "";
    openEntry(got.entry.id); drawPlaces();
    $("f-summary").focus();
  } catch (e) { say("new-note", e.message, true); }
});
$("about-open").addEventListener("click", () => {
  for (const k of ["name", "party", "tone"]) $("a-" + k).value = book[k];
  say("about-note", "", true);
  $("about-box").showModal();
});
$("about-save").addEventListener("click", async ev => {
  ev.preventDefault();
  try {
    await flush();
    Object.assign(book, await api("PUT", "/api/about", { name: $("a-name").value, party: $("a-party").value, tone: $("a-tone").value }));
    drawTitle(); $("about-box").close();
  } catch (e) { say("about-note", e.message, true); }
});
function drawTitle() { $("campaign-name").textContent = book.name || "Name your campaign"; document.title = (book.name ? book.name + " · " : "") + "Lorebook"; }
$("files-open").addEventListener("click", async () => { await flush(); say("files-note", "", true); $("files-box").showModal(); });
$("restore").addEventListener("click", () => $("restore-file").click());
$("restore-file").addEventListener("change", async () => {
  const f = $("restore-file").files[0];
  $("restore-file").value = "";
  if (!f) return;
  try {
    let data;
    try { data = JSON.parse(await f.text()); } catch { throw new Error("That file isn't a Lorebook copy."); }
    await api("POST", "/api/restore", data);
    $("files-box").close();
    await load();
    say("saved", "Replaced. The old campaign is in data/backups.");
  } catch (e) { say("files-note", e.message, true); }
});

/* ---------- the forge ---------- */
function drawPlaces() {
  const sel = $("forge-place"), was = sel.value;
  sel.replaceChildren(new Option("Anywhere", ""), ...live().filter(e => e.kind === "place").map(e => new Option(e.name, e.id)));
  sel.value = was;
  if (sel.selectedIndex < 0) sel.value = "";
}
function drawEncounter() {
  $("encounter").hidden = !enc;
  if (!enc) return;
  $("parts").replaceChildren(...enc.parts.map(p => {
    const li = make("li", held.has(p.slot) ? "held" : ""), top = make("div", "part-top");
    top.append(make("b", "", SLOTS[p.slot]));
    const b = make("button", "hold", held.has(p.slot) ? "Held" : "Hold");
    b.setAttribute("aria-pressed", String(held.has(p.slot)));
    b.setAttribute("aria-label", "Hold " + SLOTS[p.slot]);
    b.addEventListener("click", () => { held.has(p.slot) ? held.delete(p.slot) : held.add(p.slot); drawEncounter(); });
    top.append(b);
    li.append(top, make("p", "", p.text));
    if (p.why) li.append(make("small", "", p.why + " "));
    for (const id of p.refs) {
      const e = byId(id);
      if (!e) continue;
      const open = make("button", "link", "Open " + e.name);
      open.addEventListener("click", () => openEntry(id));
      li.append(make("small", "", ""), open);
    }
    return li;
  }));
}
$("roll").addEventListener("click", async () => {
  try {
    await flush();
    const keep = enc ? enc.parts.filter(p => held.has(p.slot)) : [];
    enc = await api("POST", "/api/forge", { place: $("forge-place").value, mood: $("forge-mood").value, keep, seed: crypto.getRandomValues(new Uint32Array(1))[0] });
    $("roll").textContent = "Roll again";
    $("story").value = ""; $("story-box").hidden = true;
    say("forge-note", "");
    drawEncounter();
  } catch (e) { say("forge-note", e.message, true); }
});
$("forge-place").addEventListener("change", () => held.delete("where"));
const storyAsk = () => ({ kind: "story", question: $("forge-extra").value, encounter: enc });
$("forge-copy").addEventListener("click", () => copyPrompt(storyAsk(), "forge-note"));
$("forge-claude").addEventListener("click", async () => {
  const asked = enc;
  await askClaude(storyAsk(), $("forge-claude"), "forge-note", text => {
    if (enc !== asked) { say("forge-note", "You rolled again, so that write-up was set aside. It's under Ask."); addAnswer(asked.title, text); return; }
    $("story-box").hidden = false; $("story").value = text;
  });
});
$("forge-keep").addEventListener("click", async () => {
  try {
    const got = await api("POST", "/api/forge/keep", { encounter: enc, story: $("story").value });
    put(got.entry); links = got.links;
    enc = null; held.clear(); $("story").value = ""; $("forge-extra").value = ""; $("roll").textContent = "Roll an encounter";
    drawEncounter();
    openEntry(got.entry.id);
    say("forge-note", "Kept as a planned encounter. Mark it played afterwards and later rolls will call back to it.");
  } catch (e) { say("forge-note", e.message, true); }
});

/* ---------- asking Claude ---------- */
async function copyPrompt(ask, note) {
  try {
    await flush();
    const got = await api("POST", "/api/prompt", ask);
    await navigator.clipboard.writeText(got.prompt);
    say(note, "Copied. Paste it into any Claude chat. It includes your notes.");
  } catch (e) { say(note, e.message, true); }
}
async function askClaude(ask, button, note, done) {
  button.disabled = true;
  const began = Date.now();
  const tick = setInterval(() => say(note, "Claude is thinking… " + Math.round((Date.now() - began) / 1000) + "s"), 1000);
  try {
    say(note, "Claude is thinking…");
    await flush();
    const { job } = await api("POST", "/api/ask", ask);
    let got;
    do {
      await new Promise(r => setTimeout(r, 1200));
      got = await api("GET", "/api/ask/" + job);
    } while (got.state === "running");
    clearInterval(tick);
    if (got.state !== "done") throw new Error(got.text);
    say(note, "");
    done(got.text);
  } catch (e) { clearInterval(tick); say(note, e.message, true); } finally { button.disabled = !claude; }
}
function addAnswer(title, text) {
  const box = make("article", "answer");
  box.append(make("h3", "", title), make("p", "", text));
  const save = make("button", "link", "Save as lore");
  save.addEventListener("click", async () => {
    try {
      const got = await api("POST", "/api/entries", { kind: "lore", name: title.slice(0, 120), body: text });
      put(got.entry); links = got.links;
      save.disabled = true; save.textContent = "Saved as lore"; drawList();
    } catch (e) { say("ask-note", e.message, true); }
  });
  box.append(save);
  $("answers").prepend(box);
}
const questionAsk = () => ({ kind: "question", entry: current || "", question: $("question").value });
$("ask-copy").addEventListener("click", () => copyPrompt(questionAsk(), "ask-note"));
$("ask-claude").addEventListener("click", () => {
  const title = $("question").value.trim();
  askClaude(questionAsk(), $("ask-claude"), "ask-note", t => { addAnswer(title, t); $("question").value = ""; });
});
$("ask-check").addEventListener("click", () => {
  const e = byId(current);
  askClaude({ kind: "check", entry: e.id }, $("ask-check"), "ask-note", t => addAnswer("Checking " + e.name, t)).finally(drawAskCheck);
});
function drawAskCheck() {
  const e = byId(current);
  $("ask-check").hidden = !e;
  if (e) $("ask-check").textContent = "Check “" + e.name + "” for contradictions";
}

/* ---------- start ---------- */
function drawWelcome() {
  const box = $("empty");
  box.replaceChildren();
  if (live().length) {
    box.append(make("h2", "", "Pick something to work on"), make("p", "", "Choose an entry from the notebook, or roll an encounter in the forge."));
    return;
  }
  box.append(make("h2", "", "An empty notebook"),
    make("p", "", "Start with what you know: a place the party has been, someone they met there, and a few lines about your last session. Names link themselves as you write."));
  const row = make("div", "row"), own = make("button", "btn gold", "Add a place"), sample = make("button", "btn quiet", "Look around a sample campaign");
  own.addEventListener("click", () => openNew("place"));
  sample.addEventListener("click", async () => {
    try { await api("POST", "/api/restore", await api("GET", "/sample.json")); await load(); } catch (e) { say("saved", e.message, true); }
  });
  row.append(own, sample); box.append(row);
}
async function load() {
  try {
    const got = await api("GET", "/api/campaign");
    book = got.campaign; links = got.links; claude = got.claude;
    dirty = false; enc = null; held.clear(); drawEncounter();
    for (const id of ["forge-claude", "ask-claude", "ask-check"]) {
      $(id).disabled = !claude;
      $(id).title = claude ? "" : "Claude Code isn't installed on this computer. Copy prompt works without it.";
    }
    if (!claude) { const t = "Claude Code isn't installed on this computer, so use Copy prompt and paste it into any Claude chat."; say("ask-note", t); }
    drawTitle(); drawPlaces();
    const last = live().filter(e => e.kind === "session").sort((a, b) => b.session - a.session)[0];
    openEntry(last ? last.id : null);
    say("saved", "");
  } catch (e) {
    say("saved", e.message, true);
    $("empty").hidden = false;
    $("empty").replaceChildren(make("h2", "", "The notebook didn't open"), make("p", "", e.message));
  }
}
document.body.dataset.side = "links";
go("write");
load();
