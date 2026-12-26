(() => {
  const HOST_ID = "aetherlens-root";
  const API_URL = "http://localhost:8000/v1/analyze";
  const DEFAULT_PRIVACY = { autoBlockSensitive: true, piiRedactionEnabled: true, customBlacklist: [] };
  const DEFAULT_PREFS = { language: "English", tone: "concise", reading_level: "standard" };
  const SENSITIVE_HOSTS = [/\.bank\./i, /banking/i, /netbanking/i, /paypal\.com$/i, /stripe\.com$/i, /razorpay\.com$/i, /1password\.com$/i, /bitwarden\.com$/i];
  const SENSITIVE_PATHS = [/\/checkout(\/|$)/i, /\/payment(\/|$)/i, /\/billing(\/|$)/i, /\/login(\/|$)/i, /\/signin(\/|$)/i];
  const PII_PATTERNS = [/\b(?:\d[ -]*?){13,16}\b/g, /\b\d{3}-\d{2}-\d{4}\b/g, /\b[A-Z]{5}\d{4}[A-Z]\b/g, /\b\d{4}\s?\d{4}\s?\d{4}\b/g, /\b(sk|pk|AIza)[A-Za-z0-9_-]{20,}\b/g];

  const normalizeDomain = (s) => s.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0];
  const scrubPII = (t) => PII_PATTERNS.reduce((acc, r) => acc.replace(r, "[REDACTED]"), t);

  function isUrlBlocked(urlString, settings) {
    let parsed;
    try { parsed = new URL(urlString); } catch { return true; }
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    const path = parsed.pathname.toLowerCase();
    if (settings.customBlacklist.some((e) => { const d = normalizeDomain(e); return d && (host === d || host.endsWith(`.${d}`)); })) return true;
    if (settings.autoBlockSensitive && (SENSITIVE_HOSTS.some((r) => r.test(host)) || SENSITIVE_PATHS.some((r) => r.test(path)))) return true;
    return false;
  }

  const STYLES = `
    :host { all: initial; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    .al-box { position: fixed; z-index: 2147483647; width: 360px; border-radius: 16px; background: rgba(10,15,30,0.82); backdrop-filter: blur(18px); border: 1px solid rgba(56,189,248,0.35); box-shadow: 0 12px 40px rgba(0,0,0,0.55), 0 0 20px rgba(56,189,248,0.15); color: #e2e8f0; overflow: hidden; display: none; }
    .al-header { display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; background: rgba(15,23,42,0.65); border-bottom: 1px solid rgba(56,189,248,0.2); cursor: grab; user-select: none; }
    .al-brand { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 600; letter-spacing: 0.6px; color: #38bdf8; text-transform: uppercase; }
    .al-pulse { width: 8px; height: 8px; border-radius: 50%; background: #38bdf8; box-shadow: 0 0 10px #38bdf8; }
    .al-controls { display: flex; gap: 6px; }
    .al-btn { border: none; border-radius: 8px; background: rgba(255,255,255,0.08); color: #cbd5e1; width: 26px; height: 26px; cursor: pointer; font-size: 13px; }
    .al-btn:hover { background: rgba(56,189,248,0.25); color: #fff; }
    .al-body { padding: 14px; max-height: 340px; overflow-y: auto; font-size: 13px; line-height: 1.55; }
    .al-badge { display: inline-block; margin-bottom: 10px; padding: 4px 10px; border-radius: 8px; background: rgba(56,189,248,0.12); border: 1px solid rgba(56,189,248,0.25); color: #7dd3fc; font-size: 12px; max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .al-card { padding: 10px 12px; border-radius: 10px; background: rgba(30,41,59,0.55); border: 1px solid rgba(148,163,184,0.15); margin-bottom: 10px; }
    .al-label { font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.8px; color: #94a3b8; margin-bottom: 4px; }
    .al-footer { display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; border-top: 1px solid rgba(56,189,248,0.15); background: rgba(15,23,42,0.45); }
    .al-action { padding: 6px 12px; border-radius: 8px; border: 1px solid rgba(56,189,248,0.35); background: rgba(56,189,248,0.15); color: #e0f2fe; font-size: 12px; cursor: pointer; }
    .al-orb { position: fixed; z-index: 2147483647; width: 46px; height: 46px; border-radius: 50%; background: rgba(10,15,30,0.88); border: 1.5px solid rgba(56,189,248,0.65); color: #38bdf8; font-size: 18px; display: none; align-items: center; justify-content: center; cursor: pointer; }
  `;

  let boxEl = null, orbEl = null, bodyEl = null, pos = { x: Math.max(20, window.innerWidth - 390), y: 80 };

  function mount() {
    if (document.getElementById(HOST_ID)) return;
    const hostEl = document.createElement("div");
    hostEl.id = HOST_ID;
    document.documentElement.appendChild(hostEl);
    const shadow = hostEl.attachShadow({ mode: "closed" });
    const style = document.createElement("style");
    style.textContent = STYLES;
    shadow.appendChild(style);

    boxEl = document.createElement("div");
    boxEl.className = "al-box";
    boxEl.style.left = `${pos.x}px`;
    boxEl.style.top = `${pos.y}px`;
    boxEl.innerHTML = `<div class="al-header" id="al-drag"><div class="al-brand"><span class="al-pulse"></span>AetherLens</div><div class="al-controls"><button class="al-btn" id="al-min">−</button><button class="al-btn" id="al-close">×</button></div></div><div class="al-body" id="al-body"><div class="al-card">Highlight any text or click Scan Screen.</div></div><div class="al-footer"><button class="al-action" id="al-scan">Scan Screen</button><button class="al-action" id="al-remind">+ Reminder</button></div>`;
    orbEl = document.createElement("button");
    orbEl.className = "al-orb";
    orbEl.textContent = "✦";
    orbEl.style.left = `${pos.x}px`;
    orbEl.style.top = `${pos.y}px`;

    shadow.appendChild(boxEl);
    shadow.appendChild(orbEl);
    bodyEl = shadow.getElementById("al-body");

    shadow.getElementById("al-min").onclick = (e) => { e.stopPropagation(); boxEl.style.display = "none"; orbEl.style.display = "flex"; };
    shadow.getElementById("al-close").onclick = (e) => { e.stopPropagation(); boxEl.style.display = "none"; orbEl.style.display = "none"; };
    orbEl.onclick = () => { orbEl.style.display = "none"; boxEl.style.display = "block"; };
    shadow.getElementById("al-scan").onclick = () => {
      boxEl.style.display = "none";
      setTimeout(() => chrome.runtime.sendMessage({ type: "CAPTURE_SCREEN" }, (r) => r && r.dataUrl ? analyze("", r.dataUrl) : (boxEl.style.display = "block")), 100);
    };
    shadow.getElementById("al-remind").onclick = () => {
      chrome.runtime.sendMessage({ type: "SCHEDULE_ALARM", payload: { id: `al_${Date.now()}`, title: `Follow up: ${document.title.slice(0, 40)}`, timestamp: Date.now() + 3600000 } }, () => {
        bodyEl.innerHTML += `<div class="al-card"><div class="al-label">Reminder Set</div>Scheduled for 1 hour from now.</div>`;
      });
    };

    let dragging = false, offset = { x: 0, y: 0 };
    shadow.getElementById("al-drag").onmousedown = (e) => { if (!e.target.closest(".al-controls")) { dragging = true; offset = { x: e.clientX - pos.x, y: e.clientY - pos.y }; } };
    window.addEventListener("mousemove", (e) => {
      if (!dragging) return;
      pos = { x: Math.max(10, Math.min(window.innerWidth - 60, e.clientX - offset.x)), y: Math.max(10, Math.min(window.innerHeight - 60, e.clientY - offset.y)) };
      boxEl.style.left = orbEl.style.left = `${pos.x}px`;
      boxEl.style.top = orbEl.style.top = `${pos.y}px`;
    });
    window.addEventListener("mouseup", () => { if (dragging) { dragging = false; chrome.storage.local.set({ al_position: pos }); } });
  }

  function unmount() { const el = document.getElementById(HOST_ID); if (el) el.remove(); boxEl = orbEl = bodyEl = null; }

  async function analyze(rawText, imageData) {
    if (!boxEl || !bodyEl) return;
    const stored = await chrome.storage.sync.get(["al_preferences", "al_privacy"]);
    const prefs = { ...DEFAULT_PREFS, ...(stored.al_preferences || {}) };
    const privacy = { ...DEFAULT_PRIVACY, ...(stored.al_privacy || {}) };
    const cleanText = rawText ? (privacy.piiRedactionEnabled ? scrubPII(rawText) : rawText) : "";
    boxEl.style.display = "block"; orbEl.style.display = "none";
    bodyEl.innerHTML = `<div class="al-card"><div class="al-label">Streaming Intelligence</div>Analyzing in ${prefs.language}...</div>`;
    try {
      const res = await fetch(API_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: cleanText || null, image_base64: imageData || null, mime_type: "image/jpeg", page_url: window.location.href, preferences: prefs }) });
      if (!res.ok || !res.body) throw new Error();
      const reader = res.body.getReader(), dec = new TextDecoder("utf-8");
      let sse = "", json = "";
      while (true) {
        const { value, done } = await reader.read(); if (done) break;
        sse += dec.decode(value, { stream: true });
        const frames = sse.split("\n\n"); sse = frames.pop() || "";
        for (const f of frames) {
          const line = f.trim(); if (!line.startsWith("data: ")) continue;
          const d = line.slice(6); if (d === "[DONE]") break;
          try { json += JSON.parse(d).chunk; } catch {}
        }
      }
      const out = JSON.parse(json);
      bodyEl.innerHTML = `<div class="al-badge">${out.category} · ${out.title}</div><div class="al-card"><div class="al-label">Summary</div>${out.summary}</div>`;
    } catch {
      bodyEl.innerHTML = `<div class="al-badge">${imageData ? "Visual Capture" : cleanText.slice(0, 48)}</div><div class="al-card"><div class="al-label">Local Preview Mode</div>Start your FastAPI backend on <b>http://localhost:8000</b> to stream live Gemini AI summaries in <b>${prefs.language}</b>.</div>`;
    }
  }

  document.addEventListener("mouseup", (e) => {
    if ((e.target && e.target.id === HOST_ID) || !boxEl) return;
    const sel = window.getSelection().toString().trim();
    if (sel.length > 1) analyze(sel, null);
  });
  chrome.runtime.onMessage.addListener((m) => { if (m.type === "ANALYZE_CONTEXT" && m.payload) analyze(m.payload.text || "", m.payload.imageUrl || null); });
  const evaluate = (s) => isUrlBlocked(window.location.href, s) ? unmount() : mount();
  chrome.storage.sync.get("al_privacy", (d) => evaluate({ ...DEFAULT_PRIVACY, ...(d.al_privacy || {}) }));
  chrome.storage.onChanged.addListener((c, a) => { if (a === "sync" && c.al_privacy) evaluate({ ...DEFAULT_PRIVACY, ...(c.al_privacy.newValue || {}) }); });
})();
