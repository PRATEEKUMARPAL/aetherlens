const DEFAULT_PREFS = { language: "English", tone: "concise", reading_level: "standard" };
const DEFAULT_PRIVACY = { autoBlockSensitive: true, piiRedactionEnabled: true, customBlacklist: [] };
let prefs = { ...DEFAULT_PREFS }, privacy = { ...DEFAULT_PRIVACY };
const flash = () => { const b = document.getElementById("saved-badge"); b.classList.add("show"); setTimeout(() => b.classList.remove("show"), 1000); };

document.querySelectorAll(".tab").forEach((btn) => btn.addEventListener("click", () => {
  document.querySelectorAll(".tab,.panel").forEach((el) => el.classList.remove("active"));
  btn.classList.add("active");
  document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
  if (btn.dataset.tab === "alarms") renderAlarms();
}));

function renderBlacklist() {
  const c = document.getElementById("blacklist");
  if (!privacy.customBlacklist.length) { c.innerHTML = `<div class="empty">No custom blocked domains.</div>`; return; }
  c.innerHTML = "";
  privacy.customBlacklist.forEach((d) => {
    const r = document.createElement("div"); r.className = "card"; r.innerHTML = `<span>${d}</span><button class="del">Remove</button>`;
    r.querySelector(".del").onclick = () => { privacy.customBlacklist = privacy.customBlacklist.filter((x) => x !== d); chrome.storage.sync.set({ al_privacy: privacy }, () => { flash(); renderBlacklist(); }); };
    c.appendChild(r);
  });
}

function renderAlarms() {
  const c = document.getElementById("alarms-list");
  chrome.alarms.getAll((alarms) => {
    if (!alarms.length) { c.innerHTML = `<div class="empty">No scheduled reminders yet.</div>`; return; }
    chrome.storage.local.get(alarms.map((a) => `alarm_${a.name}`), (s) => {
      c.innerHTML = "";
      alarms.sort((a, b) => a.scheduledTime - b.scheduledTime).forEach((a) => {
        const r = document.createElement("div"); r.className = "card";
        r.innerHTML = `<div><div>${s[`alarm_${a.name}`] || "Scheduled Event"}</div><div style="font-size:10px;color:#7dd3fc">${new Date(a.scheduledTime).toLocaleString()}</div></div><button class="del">Delete</button>`;
        r.querySelector(".del").onclick = () => chrome.alarms.clear(a.name, () => chrome.storage.local.remove(`alarm_${a.name}`, renderAlarms));
        c.appendChild(r);
      });
    });
  });
}

chrome.storage.sync.get(["al_preferences", "al_privacy"], (d) => {
  prefs = { ...DEFAULT_PREFS, ...(d.al_preferences || {}) }; privacy = { ...DEFAULT_PRIVACY, ...(d.al_privacy || {}) };
  document.getElementById("pref-language").value = prefs.language;
  document.getElementById("pref-tone").value = prefs.tone;
  document.getElementById("pref-level").value = prefs.reading_level;
  document.getElementById("priv-autoblock").checked = privacy.autoBlockSensitive;
  document.getElementById("priv-pii").checked = privacy.piiRedactionEnabled;
  renderBlacklist();
});

["pref-language", "pref-tone", "pref-level"].forEach((id) => document.getElementById(id).addEventListener("change", () => {
  prefs = { language: document.getElementById("pref-language").value, tone: document.getElementById("pref-tone").value, reading_level: document.getElementById("pref-level").value };
  chrome.storage.sync.set({ al_preferences: prefs }, flash);
}));
document.getElementById("priv-autoblock").onchange = (e) => { privacy.autoBlockSensitive = e.target.checked; chrome.storage.sync.set({ al_privacy: privacy }, flash); };
document.getElementById("priv-pii").onchange = (e) => { privacy.piiRedactionEnabled = e.target.checked; chrome.storage.sync.set({ al_privacy: privacy }, flash); };
document.getElementById("add-domain").onclick = () => {
  const inp = document.getElementById("domain-input");
  const dom = inp.value.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0];
  if (!dom || privacy.customBlacklist.includes(dom)) return;
  privacy.customBlacklist.unshift(dom); inp.value = "";
  chrome.storage.sync.set({ al_privacy: privacy }, () => { flash(); renderBlacklist(); });
};
