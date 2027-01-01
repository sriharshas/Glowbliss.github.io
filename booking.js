/* ===== Glow Bliss — booking.js =====
   Three-step booking on the Dutch (/book.html) and English (/en/book.html) pages:
   1. treatments (category tabs)  2. date, then time  3. details and send via WhatsApp or SMS.
   The message sent to the salon is always in English, with the salon's own menu names.
   Step 3 has a required terms checkbox; the request can only be sent once it is ticked. */
const SALON_NUMBER = "31633343093";
const LANG = (document.documentElement.lang || "nl").slice(0, 2) === "en" ? "en" : "nl";

const TXT = {
  nl: {
    none: "Nog geen behandelingen", pick: "Kies je behandelingen", next1: "Volgende: datum en tijd",
    next2: "Kies een datum en tijd", ready: "Klaar om te versturen",
    selected: n => `${n} behandeling${n > 1 ? "en" : ""} gekozen`, from: "vanaf",
    today: "Vandaag", tomorrow: "Morgen", dows: ["zo", "ma", "di", "wo", "do", "vr", "za"],
    dowsLong: ["zondag", "maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag"],
    mons: ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"],
    full: t => `Op deze dag is er online geen tijd vrij voor ${t}. Kies een andere dag, of bel of WhatsApp ons.`,
    gone: t => `${t} is niet meer beschikbaar voor je gekozen behandelingen. Kies een nieuwe tijd.`,
    hour: "uur", about: "ongeveer", until: "tot ongeveer",
    times: d => `Tijden op ${d}`, waxTab: "Harsen", at: "om",
    polish: "Nagellak zit bij French en Ozone, niet bij de basisbehandeling.",
    wax: "Brazilian beads zijn harde waxkorrels, geen bikinibehandeling: de bikinilijn en de intieme zone harsen we niet. Twijfel je tussen Rica en Brazilian beads? Kies er één en zet het in je bericht bij stap 3 – we adviseren je.",
    loadErr: "De behandelingen konden niet worden geladen. Vernieuw de pagina.",
    stepOf: (n) => `Stap ${n} van 3`
  },
  en: {
    none: "No services yet", pick: "Pick your services", next1: "Next: date and time",
    next2: "Pick a date and time", ready: "Ready to send",
    selected: n => `${n} service${n > 1 ? "s" : ""} selected`, from: "from",
    today: "Today", tomorrow: "Tomorrow", dows: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    dowsLong: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    mons: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    full: t => `There is no online time free for ${t} on this day. Pick another day, or call or WhatsApp us.`,
    gone: t => `${t} is no longer available for the services you chose. Please pick a new time.`,
    hour: "h", about: "about", until: "until about",
    times: d => `Times on ${d}`, waxTab: "Waxing", at: "at",
    polish: "Nail polish is included with French and Ozone, not with the basic treatment.",
    wax: "Brazilian beads are hard wax beads, not a bikini treatment: we do not wax the bikini line or intimate area. Not sure whether to pick Rica or Brazilian beads? Choose either one and mention it in your message in step 3 — we'll advise you.",
    loadErr: "Error loading services. Please refresh the page.",
    stepOf: (n) => `Step ${n} of 3`
  }
}[LANG];

// English date names, used in the message to the salon
const DOWS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// ─── App state ────────────────────────────────────────────────────────────────
// Each selected service is { name, category, shown } — name/category in English (sent to the salon),
// shown in the page language. Names repeat across categories (e.g. "Full Face"), so match on both.
const state = { services: [], day: null, date: null, dateLabel: null, time: null, lostTime: null, step: 1 };
const $ = id => document.getElementById(id);

// ─── Step 1: treatments with category tabs ───────────────────────────────────
async function initBooking() {
  try {
    const response = await fetch("/rate_card.json", { cache: "no-cache" });
    if (!response.ok) throw new Error("Failed to load rate_card.json");
    const rateCard = await response.json();

    const container = $("serviceContainer");
    const tabs = $("catTabs");
    container.innerHTML = "";
    tabs.innerHTML = "";
    const tabKeys = [];

    Object.entries(rateCard).forEach(([categoryKey, categoryData]) => {
      // Rica and Brazilian waxing share one tab
      const tabKey = categoryKey.startsWith("waxing") ? "waxing" : categoryKey;
      if (!tabKeys.includes(tabKey)) {
        tabKeys.push(tabKey);
        const short = { facials: LANG === "nl" ? "Gezicht" : "Facials", hydra_facial: "Hydra Facial" };
        const label = tabKey === "waxing" ? TXT.waxTab : short[tabKey]
          || ((LANG === "nl" && categoryData.name_nl) ? categoryData.name_nl : categoryData.name);
        const tab = document.createElement("button");
        tab.type = "button";
        tab.className = "cat-tab";
        tab.id = `tab-${tabKey}`;
        tab.dataset.tab = tabKey;
        tab.setAttribute("role", "tab");
        tab.setAttribute("aria-controls", "serviceContainer");
        tab.innerHTML = `<span></span><b class="cat-count" hidden></b>`;
        tab.querySelector("span").textContent = label;
        tab.addEventListener("click", () => selectTab(tabKey));
        tabs.appendChild(tab);
      }

      const wrap = document.createElement("div");
      wrap.className = "svc-group";
      wrap.dataset.tab = tabKey;

      const h = document.createElement("h3");
      h.textContent = (LANG === "nl" && categoryData.name_nl) ? categoryData.name_nl : categoryData.name;
      if (categoryData.from) {
        const small = document.createElement("small");
        small.className = "svc-from";
        small.textContent = ` · ${TXT.from} €${categoryData.from}`;
        h.appendChild(small);
      }
      wrap.appendChild(h);

      const opts = document.createElement("div");
      opts.className = "svc-options";

      Object.values(categoryData.services).forEach((serviceData) => {
        const name = serviceData.name;              // English menu name (sent to the salon)
        const category = categoryData.name;         // English category (sent to the salon)
        const shown = LANG === "nl" ? (serviceData.name_nl || name) : (serviceData.name_en || name);
        const shownCat = (LANG === "nl" && categoryData.name_nl) ? categoryData.name_nl : categoryData.name;

        const label = document.createElement("label");
        label.className = "svc-chip";
        label.innerHTML = `<input type="checkbox"><span></span>`;
        label.querySelector("span").textContent = shown;

        const input = label.querySelector("input");
        input.value = name;
        input.addEventListener("change", () => {
          label.classList.toggle("checked", input.checked);
          if (input.checked) {
            state.services.push({ name, category, shown, shownCat, tab: tabKey, minutes: serviceData.minutes || 30, patchTest: !!serviceData.patch_test });
            $("errServices").classList.remove("show");
          } else {
            state.services = state.services.filter(s => !(s.name === name && s.category === category));
          }
          updateCounts();
          refreshTimes();
          updateSummary();
        });
        opts.appendChild(label);
      });
      wrap.appendChild(opts);

      if (categoryKey === "waxing_brazilian" || categoryKey === "manicure" || categoryKey === "pedicure") {
        const note = document.createElement("p");
        note.className = "price-note booking-note";
        note.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="flex:none;margin-top:1px" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg><span></span>`;
        note.querySelector("span").textContent = categoryKey === "waxing_brazilian" ? TXT.wax : TXT.polish;
        wrap.appendChild(note);
      }
      container.appendChild(wrap);
    });

    container.setAttribute("role", "tabpanel");
    // Arrow keys move between tabs
    tabs.addEventListener("keydown", e => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const list = [...tabs.querySelectorAll(".cat-tab")];
      const i = list.indexOf(document.activeElement);
      if (i < 0) return;
      const next = list[(i + (e.key === "ArrowRight" ? 1 : -1) + list.length) % list.length];
      next.focus(); next.click();
    });
    selectTab(tabKeys[0]);
    await loadBusyTimes();
    renderDates();
    updateSummary();
  } catch (error) {
    console.error("Error loading rate_card.json:", error);
    const p = document.createElement("p");
    p.style.cssText = "color:#d95f5f;padding:1rem";
    p.textContent = TXT.loadErr;
    $("serviceContainer").replaceChildren(p);
  }
}

function selectTab(key) {
  document.querySelectorAll(".cat-tab").forEach(t => {
    const on = t.dataset.tab === key;
    t.classList.toggle("is-active", on);
    t.setAttribute("aria-selected", on ? "true" : "false");
    t.tabIndex = on ? 0 : -1;
  });
  document.querySelectorAll(".svc-group").forEach(g => { g.hidden = g.dataset.tab !== key; });
  $("serviceContainer").setAttribute("aria-labelledby", `tab-${key}`);
  const active = document.querySelector(`.cat-tab[data-tab="${key}"]`);
  active?.scrollIntoView({ block: "nearest", inline: "nearest" });
}

function updateCounts() {
  document.querySelectorAll(".cat-tab").forEach(t => {
    const n = state.services.filter(s => s.tab === t.dataset.tab).length;
    const b = t.querySelector(".cat-count");
    b.hidden = n === 0;
    b.textContent = n;
  });
}


// ─── Opening hours and busy times ────────────────────────────────────────────
// Bookable start times run every 30 minutes; the last one is 30 minutes before closing.
const HOURS = { weekday: ["09:00", "20:00"], weekend: ["09:00", "21:00"] };
// busy-times.json: { "YYYY-MM-DD": [["from", "to"], ...] }. Times only, never customer details.
// If it cannot be loaded, all times show and the salon still confirms by hand.
const toMin = t => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const toTime = n => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
const dateKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
let busyTimes = {};

async function loadBusyTimes() {
  try {
    const r = await fetch("/busy-times.json", { cache: "no-cache" });
    if (r.ok) busyTimes = await r.json();
  } catch (e) { console.error("Error loading busy-times.json:", e); }
}

// Length of the whole appointment. "minutes" per service comes from rate_card.json (longest time).
// Facials need one patch test per appointment, however many facials are chosen.
const PATCH_TEST = 10;
const CLEANUP = 10;   // between customers
const NOTICE = 120;   // minutes ahead for a same-day booking (the salon confirms within 2 hours)
function totalMinutes() {
  const sum = state.services.reduce((n, s) => n + s.minutes, 0);
  return sum + (state.services.some(s => s.patchTest) ? PATCH_TEST : 0);
}
const endTime = () => toTime(toMin(state.time) + totalMinutes());
function duration(n, hour) {
  const h = Math.floor(n / 60), m = n % 60;
  return [h ? `${h} ${hour}` : "", m ? `${m} min` : ""].filter(Boolean).join(" ");
}

// A start time is free when the whole appointment, plus cleanup before and after, fits between the
// busy blocks and the treatment ends by closing time. Starts are every 30 minutes, plus the first
// possible moment after each busy block so that short gaps can still be used.
function freeTimes(d) {
  const isWeekend = d.getDay() === 0 || d.getDay() === 6;
  const [open, close] = HOURS[isWeekend ? "weekend" : "weekday"].map(toMin);
  const busy = (busyTimes[dateKey(d)] || []).map(([from, to]) => [toMin(from), toMin(to)]);
  const need = Math.max(totalMinutes(), 5);
  const now = new Date();
  if (dateKey(d) < dateKey(now)) return []; // page left open past midnight
  const earliest = dateKey(d) === dateKey(now) ? now.getHours() * 60 + now.getMinutes() + NOTICE : 0;
  const starts = new Set(busy.map(([, to]) => to + CLEANUP));
  for (let t = open; t <= close - 30; t += 30) starts.add(t);
  return [...starts].sort((a, b) => a - b)
    .filter(t => t >= earliest && t >= open && t <= close - 30 && t + need <= close)
    .filter(t => !busy.some(([from, to]) => t < to + CLEANUP && t + need + CLEANUP > from))
    .map(toTime);
}

// After a change of treatments: update the days and times, keep the chosen time only if it still fits
function refreshTimes() {
  document.querySelectorAll(".date-card").forEach(c => c.classList.toggle("is-full", !freeTimes(c.day).length));
  if (state.day) generateTimeSlots(state.day, state.time || state.lostTime);
}

// ─── Step 2: dates (today + 15 days), then times ───────────────────────────────
function renderDates() {
  const dateGrid = $("dateGrid");
  dateGrid.innerHTML = "";
  for (let i = 0; i <= 15; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    if (i === 0 && !freeTimes(d).length) continue; // nothing left today
    const card = document.createElement("div");
    card.className = "date-card";
    card.day = d;
    card.setAttribute("role", "button");
    card.setAttribute("aria-pressed", "false");
    card.tabIndex = 0;
    const label = i === 0 ? TXT.today : i === 1 ? TXT.tomorrow : TXT.dows[d.getDay()];
    card.innerHTML = `<div class="dow">${label}</div><div class="dnum">${d.getDate()}</div><div class="mon">${TXT.mons[d.getMonth()]}</div>`;
    card.setAttribute("aria-label", `${TXT.dowsLong[d.getDay()]} ${d.getDate()} ${TXT.mons[d.getMonth()]}`);
    const english = `${DOWS_EN[d.getDay()]} ${d.getDate()} ${MONS_EN[d.getMonth()]} ${d.getFullYear()}`;
    const local = `${TXT.dows[d.getDay()]} ${d.getDate()} ${TXT.mons[d.getMonth()]} ${d.getFullYear()}`;
    const choose = () => {
      document.querySelectorAll(".date-card").forEach(c => { c.classList.remove("checked"); c.setAttribute("aria-pressed", "false"); });
      card.classList.add("checked");
      card.setAttribute("aria-pressed", "true");
      state.day = d;
      state.date = english;
      state.dateLabel = local;
      $("errDate").classList.remove("show");
      generateTimeSlots(d);
      $("timeHead").textContent = TXT.times(`${TXT.dowsLong[d.getDay()]} ${d.getDate()} ${TXT.mons[d.getMonth()]}`);
      $("timePlaceholder").hidden = true;
      $("timeWrap").hidden = false;
      updateSummary();
      // On phones, bring the times into view
      if (window.innerWidth < 900) $("timeHead").scrollIntoView({ behavior: "smooth", block: "start" });
    };
    card.addEventListener("click", choose);
    card.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(); } });
    dateGrid.appendChild(card);
  }
}

function generateTimeSlots(d, keep = null) {
  const timeGrid = $("timeGrid");
  timeGrid.innerHTML = "";
  state.time = null; // slots are re-rendered, so any previous pick is cleared unless it still fits
  const times = freeTimes(d);
  const lost = keep && !times.includes(keep);
  state.lostTime = lost ? keep : null; // remembered, so it comes back if it fits again
  if (!times.length || lost) {
    const p = document.createElement("p");
    p.setAttribute("role", "status");
    p.className = "hint";
    p.style.gridColumn = "1 / -1";
    p.textContent = times.length ? TXT.gone(keep) : TXT.full(duration(totalMinutes(), TXT.hour));
    timeGrid.appendChild(p);
  }
  times.forEach(t => {
    const card = document.createElement("div");
    card.className = "time-card";
    card.setAttribute("role", "button");
    card.setAttribute("aria-pressed", "false");
    card.tabIndex = 0;
    card.textContent = t;
    const choose = () => {
      document.querySelectorAll(".time-card").forEach(c => { c.classList.remove("checked"); c.setAttribute("aria-pressed", "false"); });
      card.classList.add("checked");
      card.setAttribute("aria-pressed", "true");
      state.time = t;
      state.lostTime = null;
      $("errTime").classList.remove("show");
      updateSummary();
    };
    card.addEventListener("click", choose);
    card.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(); } });
    timeGrid.appendChild(card);
    if (t === keep) { card.classList.add("checked"); card.setAttribute("aria-pressed", "true"); state.time = t; }
  });
}

// ─── Steps ───────────────────────────────────────────────────────────────────
function validStep(n) {
  if (n === 1) {
    const ok = state.services.length > 0;
    $("errServices").classList.toggle("show", !ok);
    return ok;
  }
  if (n === 2) {
    if (state.time && !freeTimes(state.day).includes(state.time)) refreshTimes(); // time has passed meanwhile
    $("errDate").classList.toggle("show", !state.date);
    $("errTime").classList.toggle("show", !!state.date && !state.time);
    return !!(state.date && state.time);
  }
  return true;
}

function showStep(n, push = true, scroll = true) {
  state.step = n;
  document.querySelectorAll(".wiz-step").forEach(s => { s.hidden = Number(s.dataset.step) !== n; });
  document.querySelectorAll(".wiz-progress li").forEach(li => {
    const k = Number(li.dataset.for);
    li.classList.toggle("is-current", k === n);
    li.classList.toggle("is-done", k < n);
    if (k === n) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
  });
  $("wizBack").hidden = n === 1;
  $("wizNext").hidden = n === 3;
  $("sendActions").hidden = n !== 3;
  const priv = document.querySelector(".privacy-notice");
  if (priv) priv.hidden = n !== 3;
  if (n === 3) renderSummaryCard();
  updateSummary();
  if (push) history.pushState({ step: n }, "", `#stap-${n}`);
  if (!scroll) return;
  window.scrollTo({ top: document.querySelector(".wiz-progress").offsetTop - 90, behavior: "smooth" });
  $(`h-step${n}`).focus({ preventScroll: true });
}

$("wizNext").addEventListener("click", () => {
  if (!validStep(state.step)) {
    document.querySelector(".wiz-step:not([hidden]) .err.show")?.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  showStep(state.step + 1);
});
$("wizBack").addEventListener("click", () => history.back());
document.querySelectorAll(".wiz-edit").forEach(b => b.addEventListener("click", () => showStep(Number(b.dataset.goto))));
// Browser / phone back button moves between steps
window.addEventListener("popstate", e => {
  const n = (e.state && e.state.step) || 1;
  if (n > 1 && !validStep(1)) return showStep(1, false, false);
  if (n > 2 && !validStep(2)) return showStep(2, false);
  showStep(n, false);
});
history.replaceState({ step: 1 }, "", location.pathname);

// ─── Summary bar and step-3 overview ─────────────────────────────────────────
function updateSummary() {
  const n = state.services.length;
  $("sumTotal").textContent = n === 0 ? TXT.none : `${TXT.selected(n)} · ${TXT.about} ${duration(totalMinutes(), TXT.hour)}`;
  let text;
  if (state.step === 1) text = n === 0 ? TXT.pick : TXT.next1;
  else if (state.step === 2) text = (state.dateLabel && state.time) ? `${state.dateLabel} · ${state.time}` : (state.dateLabel || TXT.next2);
  else text = `${state.dateLabel} · ${state.time}`;
  $("sumText").textContent = text;
}

function renderSummaryCard() {
  const ul = document.createElement("ul");
  state.services.forEach(s => {
    const li = document.createElement("li");
    li.textContent = `${s.shownCat} — ${s.shown}`;
    ul.appendChild(li);
  });
  $("sumServices").replaceChildren(ul);
  const when = state.dateLabel ? `${state.dateLabel} ${TXT.at} ${state.time} ${TXT.until} ${endTime()}` : "";
  $("sumWhen").textContent = when;
}

// ─── Build the booking message (shared by WhatsApp and SMS) ───────────────────
// bold = true adds WhatsApp *bold* formatting; SMS gets plain text.
function buildMessage(bold) {
  const b = t => bold ? `*${t}*` : t;
  const name = $("custName").value.trim();
  const note = $("custNote").value.trim();

  let msg = `${b("New Appointment Request — Glow Bliss")}\n\n`;
  if (name) msg += `${b("Name:")} ${name}\n`;
  msg += `${b("Date:")} ${state.date}\n${b("Time:")} ${state.time}\n\n${b("Services:")}\n`;
  state.services.forEach(s => { msg += `• ${s.category} — ${s.name}\n`; });
  if (note) msg += `\n${b("Note:")} ${note}\n`;
  msg += `\n${b("Terms & conditions:")} agreed (glowbliss-beautyparlour.nl/voorwaarden.html)\n`;
  msg += `\nPlease confirm my appointment. Thank you!`;
  return msg;
}

function readyToSend() {
  if (!validStep(1)) { showStep(1); return false; }
  if (!validStep(2)) { showStep(2); return false; }
  const terms = $("termsOk");
  if (terms && !terms.checked) {
    $("errTerms").classList.add("show");
    $("termsBox").classList.add("is-invalid");
    $("termsBox").scrollIntoView({ behavior: "smooth", block: "center" });
    terms.focus({ preventScroll: true });
    return false;
  }
  return true;
}

// Terms checkbox (step 3): clear the error once ticked
if ($("termsOk")) {
  $("termsOk").addEventListener("change", () => {
    const ok = $("termsOk").checked;
    if (ok) { $("errTerms").classList.remove("show"); $("termsBox").classList.remove("is-invalid"); }
    document.querySelectorAll("#sendActions .btn-submit").forEach(b => b.setAttribute("aria-disabled", String(!ok)));
  });
  document.querySelectorAll("#sendActions .btn-submit").forEach(b => b.setAttribute("aria-disabled", "true"));
}

// ─── WhatsApp submit ──────────────────────────────────────────────────────────
$("submitWa").addEventListener("click", () => {
  if (!readyToSend()) return;
  window.open(`https://wa.me/${SALON_NUMBER}?text=${encodeURIComponent(buildMessage(true))}`, "_blank");
});

// ─── SMS submit: opens the phone's own messaging app ─────────────────────────
// iPhone/iPad expect "&body=", Android and others expect "?body=".
function isAppleMobile() {
  const ua = navigator.userAgent || "";
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}
$("submitSms").addEventListener("click", () => {
  if (!readyToSend()) return;
  const sep = isAppleMobile() ? "&" : "?";
  window.location.href = `sms:+${SALON_NUMBER}${sep}body=${encodeURIComponent(buildMessage(false))}`;
});

// Start on step 1 without adding a history entry
showStep(1, false, false);

initBooking();
