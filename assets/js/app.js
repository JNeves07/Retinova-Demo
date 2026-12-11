import {
  QHATS,
  QUALITY_MESSAGES,
  RISKS,
  SAMPLES,
  applyQualityGate,
  decide,
  formatDateTime,
  formatPercent,
  riskByKey,
  sampleById,
} from "./core.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const STORAGE_KEY = "retinova-demo-v1";

const TITLES = {
  dashboard: ["Visão geral", "Sua operação de triagem, em um só lugar"],
  nova: ["Nova triagem", "Da captura à conduta, sem atalhos"],
  historico: ["Histórico", "Cada triagem com o contexto inteiro"],
  especialista: ["Especialista", "Revisão dos casos incertos"],
  ajustes: ["Ajustes", "Configuração do posto de triagem"],
};

const state = {
  view: "dashboard",
  records: [],
  settings: { lens: true, gate: true, offline: true },
  filter: "all",
  busy: false,
  toastTimer: null,
  wizard: null,
  analysisTimers: [],
};

/* ---------- Ícones ---------- */
function icon(name) {
  const paths = {
    total: '<path d="M4 19V9m5 10V5m5 14v-7m5 7V8" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
    ok: '<circle cx="12" cy="12" r="8.4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m8.3 12 2.5 2.5 4.9-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    warn: '<circle cx="12" cy="12" r="8.4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 7.5V12l3 2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    urgent: '<path d="M12 4 3.5 19h17Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 9v4.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="16.1" r="1" fill="currentColor"/>',
    uncertain: '<circle cx="12" cy="12" r="8.4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.3 2.4c-.6.2-.9.7-.9 1.3v.6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="12" cy="16.6" r="1" fill="currentColor"/>',
  };
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name] || paths.total}</svg>`;
}

/* ---------- Retina simulada ---------- */
let svgSeq = 0;
const EXUDATES = [
  [214, 252], [238, 268], [192, 282], [257, 240], [272, 286],
  [226, 302], [204, 322], [252, 318], [180, 256], [292, 260],
  [276, 310], [240, 336], [302, 300], [198, 302],
];

function retinaSvg(sample, { label = true } = {}) {
  const look = sample.look;
  const id = `r${++svgSeq}`;
  const [dx, dy] = look.disc;
  const [mx, my] = look.macula;
  const exudates = EXUDATES.slice(0, look.exudates)
    .map(([x, y], index) => `<circle cx="${x}" cy="${y}" r="${2.2 + (index % 3) * 0.7}" fill="#ffe6a6" opacity=".9"/>`)
    .join("");
  const filter = look.blur ? `filter="url(#blur-${id})"` : "";
  const offset = look.offset ? "translate(-26 10)" : "";
  const flare = look.flare
    ? `<ellipse cx="286" cy="112" rx="42" ry="118" fill="#ffffff" opacity="${(look.flare * 0.4).toFixed(2)}" transform="rotate(24 286 112)" filter="url(#glow-${id})"/>`
    : "";

  return `<svg viewBox="0 0 400 400" ${label ? 'role="img" aria-label="Amostra simulada de fundo de olho"' : 'aria-hidden="true"'}>
    <defs>
      <radialGradient id="fundus-${id}" cx="52%" cy="46%" r="60%">
        <stop offset="0" stop-color="#f7c07e"/>
        <stop offset=".38" stop-color="#e0824a"/>
        <stop offset=".68" stop-color="#b24327"/>
        <stop offset=".9" stop-color="#66180f"/>
        <stop offset="1" stop-color="#2a0705"/>
      </radialGradient>
      <radialGradient id="disc-${id}" cx="42%" cy="38%" r="65%">
        <stop offset="0" stop-color="#ffeab3"/>
        <stop offset="1" stop-color="#e5b357"/>
      </radialGradient>
      <filter id="blur-${id}" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="${look.blur}"/>
      </filter>
      <filter id="glow-${id}"><feGaussianBlur stdDeviation="2.4"/></filter>
      <clipPath id="clip-${id}"><circle cx="200" cy="200" r="174"/></clipPath>
    </defs>
    <rect width="400" height="400" fill="#07050a"/>
    <g clip-path="url(#clip-${id})">
      <g transform="${offset}" ${filter}>
        <circle cx="200" cy="200" r="174" fill="url(#fundus-${id})"/>
        <g fill="none" stroke="#6f1a12" stroke-linecap="round" opacity=".85">
          <path d="M${dx} ${dy} C${dx - 42} ${dy - 12} ${dx - 92} ${dy - 44} ${dx - 138} ${dy - 66}" stroke-width="9"/>
          <path d="M${dx} ${dy - 6} C${dx - 18} ${dy - 52} ${dx - 48} ${dy - 96} ${dx - 76} ${dy - 132}" stroke-width="8"/>
          <path d="M${dx} ${dy + 8} C${dx - 34} ${dy + 42} ${dx - 74} ${dy + 76} ${dx - 116} ${dy + 118}" stroke-width="8"/>
          <path d="M${dx + 4} ${dy - 10} C${dx + 30} ${dy - 54} ${dx + 48} ${dy - 94} ${dx + 36} ${dy - 138}" stroke-width="7"/>
          <path d="M${dx + 6} ${dy + 8} C${dx + 42} ${dy + 34} ${dx + 76} ${dy + 66} ${dx + 84} ${dy + 112}" stroke-width="7"/>
          <path d="M${dx} ${dy} C${dx + 18} ${dy + 6} ${dx + 54} ${dy + 12} ${dx + 86} ${dy + 4}" stroke-width="6"/>
        </g>
        <g fill="none" stroke="#962f1e" stroke-linecap="round" opacity=".55" stroke-width="3">
          <path d="M${dx - 46} ${dy - 18} C${dx - 70} ${dy - 40} ${dx - 98} ${dy - 50} ${dx - 122} ${dy - 74}"/>
          <path d="M${dx - 36} ${dy - 46} C${dx - 44} ${dy - 78} ${dx - 60} ${dy - 98} ${dx - 58} ${dy - 126}"/>
          <path d="M${dx - 30} ${dy + 38} C${dx - 48} ${dy + 66} ${dx - 62} ${dy + 92} ${dx - 78} ${dy + 118}"/>
          <path d="M${dx + 26} ${dy - 44} C${dx + 44} ${dy - 62} ${dx + 48} ${dy - 92} ${dx + 64} ${dy - 112}"/>
          <path d="M${dx + 34} ${dy + 38} C${dx + 54} ${dy + 58} ${dx + 64} ${dy + 82} ${dx + 80} ${dy + 96}"/>
          <path d="M${dx + 30} ${dy + 2} C${dx + 56} ${dy + 6} ${dx + 72} ${dy + 18} ${dx + 92} ${dy + 16}"/>
        </g>
        ${exudates}
        <circle cx="${dx}" cy="${dy}" r="25" fill="url(#disc-${id})" opacity=".95"/>
        <circle cx="${dx}" cy="${dy}" r="25" fill="none" stroke="#ffe6a6" stroke-width="2" opacity=".65"/>
        <circle cx="${mx}" cy="${my}" r="21" fill="#5f1810" opacity=".72"/>
        <circle cx="${mx}" cy="${my}" r="8" fill="#3f0d08" opacity=".8"/>
      </g>
      <circle cx="200" cy="200" r="174" fill="none" stroke="#000000" stroke-opacity=".55" stroke-width="12"/>
      ${flare}
    </g>
    <circle cx="200" cy="200" r="182" fill="none" stroke="#1b1930" stroke-width="10" opacity=".85"/>
  </svg>`;
}

/* ---------- Dados de demonstração ---------- */
function seedRecords() {
  const now = Date.now();
  const at = (hours) => new Date(now - hours * 3600 * 1000).toISOString();
  const make = (hours, eye, key, probs, score, extra = {}) => ({
    id: `seed-${hours}-${eye}`,
    at: at(hours),
    eye,
    riskKey: key,
    uncertain: key === null,
    probs,
    qualityOk: score >= 0.5,
    qualityScore: score,
    sent: false,
    synced: true,
    reviewed: false,
    ...extra,
  });
  return [
    make(1.2, "OD", null, [0.56, 0.41, 0.03], 0.72, { synced: false }),
    make(2.8, "OD", "urgente", [0.02, 0.05, 0.93], 0.76),
    make(4.3, "OE", "acompanhar", [0.05, 0.9, 0.05], 0.81, { synced: false }),
    make(7.1, "OD", "ok", [0.96, 0.03, 0.01], 0.93),
    make(26, "OD", "acompanhar", [0.06, 0.88, 0.06], 0.79),
    make(29, "OE", "ok", [0.95, 0.04, 0.01], 0.91),
  ];
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) throw new Error("vazio");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.records) || !parsed.settings) throw new Error("formato");
    state.records = parsed.records;
    state.settings = { lens: true, gate: true, offline: true, ...parsed.settings };
  } catch {
    state.records = seedRecords();
    state.settings = { lens: true, gate: true, offline: true };
    persist();
  }
}

function persist() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ records: state.records, settings: state.settings }),
    );
  } catch {
    /* modo privado: a sessão continua apenas em memória */
  }
}

/* ---------- Utilidades ---------- */
function riskLabel(record) {
  if (record.uncertain || !record.riskKey) return "Não sei";
  return riskByKey(record.riskKey)?.label || "Não sei";
}

function riskTone(record) {
  if (record.uncertain || !record.riskKey) return "uncertain";
  return riskByKey(record.riskKey)?.tone || "uncertain";
}

function statusLabel(record) {
  if (record.reviewed) return "revisado";
  if (record.sent) return "enviado";
  if (!record.synced) return "na fila";
  return record.uncertain ? "aguardando" : "sincronizado";
}

function eyeName(eye) {
  return eye === "OD" ? "OD · olho direito" : "OE · olho esquerdo";
}

function toast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.hidden = false;
  requestAnimationFrame(() => el.classList.add("show"));
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => {
    el.classList.remove("show");
    setTimeout(() => { el.hidden = true; }, 220);
  }, 3200);
}

function downloadFile(name, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/* ---------- Conexão ---------- */
function setOnline(online) {
  state.settings.offline = !online;
  persist();
  renderConnection();
  renderDashboard();
  renderSettings();
}

function renderConnection() {
  const online = !state.settings.offline;
  const dot = $("#conn-dot");
  dot.classList.toggle("online", online);
  $("#conn-label").textContent = online ? "Conectado" : "Offline por padrão";
  $("#conn-detail").textContent = online
    ? "A fila pode ser enviada quando você quiser."
    : "Os casos ficam salvos no aparelho.";
  const toggle = $("#conn-toggle");
  toggle.setAttribute("aria-pressed", String(online));
  const chip = $("#topbar-conn");
  chip.classList.toggle("online", online);
  chip.setAttribute("aria-pressed", String(online));
  $("#topbar-conn-label").textContent = online ? "Online" : "Offline";
}

/* ---------- Navegação ---------- */
function showView(view) {
  state.view = view;
  $$(".view").forEach((section) => {
    section.hidden = section.id !== `view-${view}`;
  });
  $$("[data-view]").forEach((button) => {
    const active = button.dataset.view === view;
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
    button.classList.toggle("active", active && button.closest(".bottom-nav") !== null);
  });
  const [crumb, title] = TITLES[view] || TITLES.dashboard;
  $("#topbar-crumb").textContent = crumb;
  $("#topbar-title").textContent = title;
  window.scrollTo(0, 0);
}

function navigate(view) {
  if (view === "nova") {
    startScreening();
    return;
  }
  showView(view);
  if (view === "dashboard") renderDashboard();
  if (view === "historico") renderHistory();
  if (view === "especialista") renderSpecialist();
  if (view === "ajustes") renderSettings();
}

/* ---------- Dashboard ---------- */
function renderStats() {
  const counts = {
    total: state.records.length,
    ok: state.records.filter((r) => r.riskKey === "ok").length,
    warn: state.records.filter((r) => r.riskKey === "acompanhar").length,
    urgent: state.records.filter((r) => r.riskKey === "urgente").length,
    uncertain: state.records.filter((r) => r.uncertain).length,
  };
  const cards = [
    { label: "Triagens", value: counts.total, note: "nesta sessão", tone: "neutral", icon: "total" },
    { label: "Ok", value: counts.ok, note: "rotina", tone: "ok", icon: "ok" },
    { label: "Acompanhar", value: counts.warn, note: "reavaliação", tone: "warn", icon: "warn" },
    { label: "Urgente", value: counts.urgent, note: "encaminhamento", tone: "urgent", icon: "urgent" },
    { label: "Não sei", value: counts.uncertain, note: "revisão", tone: "uncertain", icon: "uncertain" },
  ];
  $("#stat-grid").innerHTML = cards
    .map(
      (card) => `<article class="stat-card tone-${card.tone}">
        <div class="stat-top"><small>${card.label}</small><span class="stat-icon">${icon(card.icon)}</span></div>
        <span class="stat-value">${card.value}</span>
        <span class="stat-note">${card.note}</span>
      </article>`,
    )
    .join("");
}

function caseRow(record) {
  const tone = riskTone(record);
  return `<div class="case-row">
    <span class="eye-badge ${record.eye === "OD" ? "od" : ""}">${record.eye}</span>
    <div class="case-main">
      <b>${riskLabel(record)}</b>
      <small>${formatDateTime(record.at)} · ${record.qualityOk ? "qualidade aprovada" : "qualidade baixa"}</small>
    </div>
    <span class="risk-chip ${tone}">${riskLabel(record)}</span>
    <span class="case-state ${record.sent ? "sent" : ""}">${statusLabel(record)}</span>
  </div>`;
}

function renderDashboard() {
  $("#hero-retina").innerHTML = retinaSvg(sampleById("central"), { label: false });
  renderStats();

  const recent = state.records.slice(0, 5);
  $("#recent-list").innerHTML = recent.length
    ? recent.map(caseRow).join("")
    : `<p class="history-empty">Nenhuma triagem registrada. Comece pela primeira captura.</p>`;

  const queue = state.records.filter((record) => !record.synced);
  $("#queue-count").textContent = String(queue.length);
  $("#queue-list").innerHTML = queue.length
    ? queue
        .slice(0, 4)
        .map(
          (record) => `<div class="mini-case">
            <span class="dot ${riskTone(record)}"></span>
            <b>${record.eye}</b>
            <span>${riskLabel(record)}</span>
            <small>${formatDateTime(record.at)}</small>
          </div>`,
        )
        .join("")
    : `<p class="empty-mini">Tudo sincronizado. Nenhum caso na fila.</p>`;

  const syncBtn = $("#sync-btn");
  syncBtn.disabled = state.busy || queue.length === 0;
  syncBtn.textContent = state.busy
    ? "Enviando..."
    : queue.length
      ? "Sincronizar agora"
      : "Fila vazia";
  $("#queue-caption").textContent = state.settings.offline
    ? "Modo offline: os casos ficam no aparelho."
    : queue.length
      ? "Conexão ativa. Pronto para enviar."
      : "Conexão ativa. Tudo enviado.";
  $("#sync-note").textContent = state.settings.offline
    ? "Ao sincronizar, a demonstração ativa a conexão e envia os casos."
    : "A sincronização é simulada e não envia dados reais.";

  const pendingReview = state.records.filter((record) => record.uncertain && !record.sent).length;
  const navCount = $("#nav-queue-count");
  navCount.hidden = pendingReview === 0;
  navCount.textContent = String(pendingReview);
}

/* ---------- Nova triagem ---------- */
function startScreening() {
  state.wizard = {
    step: 1,
    consent: false,
    eye: "OD",
    sampleId: "central",
    quality: null,
    decision: null,
    lowQuality: false,
    captured: false,
  };
  clearAnalysis();
  showView("nova");
  renderWizard();
}

function renderWizard() {
  const w = state.wizard;
  if (!w) return;
  $$(".wizard-step").forEach((panel) => {
    panel.hidden = Number(panel.dataset.panel) !== w.step;
  });
  $$("#stepper li").forEach((item) => {
    const index = Number(item.dataset.step);
    item.classList.toggle("active", index === w.step);
    item.classList.toggle("done", index < w.step);
  });
  if (w.step === 2) renderCapture();
  if (w.step === 4) renderResult();
}

function renderCapture() {
  const w = state.wizard;
  const sample = sampleById(w.sampleId);
  $("#preview-frame").innerHTML = retinaSvg(sample) + '<div class="scan-line" id="scan-line" hidden></div>';
  $("#preview-eye").textContent = eyeName(w.eye);
  $("#preview-quality").textContent = w.quality
    ? `qualidade ${formatPercent(w.quality.score, 2)}`
    : "qualidade —";

  $$("#sample-grid .sample-btn").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.sample === w.sampleId));
  });

  const lensRow = $("#lens-row");
  lensRow.classList.toggle("warn", !state.settings.lens);
  lensRow.querySelector("b").textContent = state.settings.lens ? "Lente calibrada" : "Lente não calibrada";
  $("#lens-detail").textContent = state.settings.lens
    ? "Distância de trabalho e campo medidos."
    : "O registro será marcado como não calibrado.";

  const report = $("#quality-report");
  if (!w.quality) {
    report.hidden = true;
    report.innerHTML = "";
    return;
  }
  report.hidden = false;
  const accepted = w.quality.ok;
  const score = formatPercent(w.quality.score, 2);
  const metrics = [
    ["Nitidez", w.quality.metrics.nitidez, Math.min(w.quality.metrics.nitidez / 70, 1)],
    ["Brilho", w.quality.metrics.brilho, Math.min(w.quality.metrics.brilho / 1, 1)],
    ["Contraste", w.quality.metrics.contraste, Math.min(w.quality.metrics.contraste / 0.3, 1)],
    ["Saturados", w.quality.metrics.saturados, Math.min(w.quality.metrics.saturados / 0.4, 1)],
  ];
  const metricHtml = metrics
    .map(
      ([label, value, ratio]) => `<div class="metric">
        <span>${label}</span>
        <b>${typeof value === "number" && value < 1 ? value.toFixed(2).replace(".", ",") : value.toFixed(1).replace(".", ",")}</b>
        <div class="metric-bar"><i style="width:${Math.round(ratio * 100)}%"></i></div>
      </div>`,
    )
    .join("");

  if (accepted) {
    report.innerHTML = `<div class="quality-head accepted">
        <span class="quality-badge">✓</span>
        <div><b>Qualidade aprovada</b><small>${sample.hint} · ${eyeName(w.eye)}</small></div>
        <span class="quality-score">${score}</span>
      </div>
      <div class="quality-body">
        <div class="metric-grid">${metricHtml}</div>
        <div class="quality-actions">
          <button type="button" class="btn btn-primary btn-sm" id="to-analysis">Continuar para análise</button>
          <button type="button" class="btn btn-quiet btn-sm" id="recapture">Capturar de novo</button>
        </div>
      </div>`;
  } else {
    const reasons = w.quality.reasons
      .map((reason) => `<li>${QUALITY_MESSAGES[reason] || reason}</li>`)
      .join("");
    report.innerHTML = `<div class="quality-head rejected">
        <span class="quality-badge">!</span>
        <div><b>Qualidade reprovada</b><small>${sample.hint} · ${eyeName(w.eye)}</small></div>
        <span class="quality-score">${score}</span>
      </div>
      <div class="quality-body">
        <div class="metric-grid">${metricHtml}</div>
        <ul class="quality-reasons">${reasons}</ul>
        <div class="quality-actions">
          <button type="button" class="btn btn-primary btn-sm" id="recapture">Escolher outra amostra</button>
          <button type="button" class="btn btn-outline btn-sm" id="force-analysis">Usar mesmo assim</button>
        </div>
        <p class="panel-note">Uma foto reprovada nunca pode terminar em Ok. Se a classificação tentar Ok, o caso vira Não sei.</p>
      </div>`;
  }

  $("#to-analysis")?.addEventListener("click", () => beginAnalysis(false));
  $("#force-analysis")?.addEventListener("click", () => beginAnalysis(true));
  $("#recapture")?.addEventListener("click", () => {
    w.quality = null;
    w.lowQuality = false;
    renderCapture();
    $("#quality-report").hidden = true;
  });
}

function beginAnalysis(lowQuality) {
  const w = state.wizard;
  if (!w || !w.quality) return;
  w.lowQuality = lowQuality;
  const sample = sampleById(w.sampleId);
  const base = decide(sample.probs);
  const decision = applyQualityGate(base, {
    ok: w.quality.ok && !lowQuality,
    reasons: w.quality.reasons,
  });
  w.decision = decision;
  w.step = 3;
  renderWizard();
  clearAnalysis();
  const runId = (w.runId = (w.runId || 0) + 1);
  const steps = $$("#analysis-steps li");
  steps.forEach((step) => step.classList.remove("running", "done"));

  const schedule = (delay, action) => {
    state.analysisTimers.push(
      setTimeout(() => {
        if (!state.wizard || state.wizard.runId !== runId || state.wizard.step !== 3) return;
        action();
      }, delay),
    );
  };

  ["hash", "quality", "model", "conformal"].forEach((key, index) => {
    schedule(index * 520, () => {
      steps.forEach((step) => step.classList.remove("running"));
      const current = steps.find((step) => step.dataset.analysis === key);
      current?.classList.add("running");
    });
    schedule(index * 520 + 420, () => {
      const current = steps.find((step) => step.dataset.analysis === key);
      current?.classList.remove("running");
      current?.classList.add("done");
    });
  });

  schedule(2200, () => {
    w.step = 4;
    renderWizard();
  });
}

function clearAnalysis() {
  state.analysisTimers.forEach(clearTimeout);
  state.analysisTimers = [];
}

/* ---------- Resultado ---------- */
function resultIcon(tone) {
  if (tone === "ok") return icon("ok");
  if (tone === "warn") return icon("warn");
  if (tone === "urgent") return icon("urgent");
  return icon("uncertain");
}

function renderResult() {
  const w = state.wizard;
  if (!w || !w.decision) return;
  const decision = w.decision;
  const sample = sampleById(w.sampleId);
  const tone = decision.uncertain ? "uncertain" : decision.risk.tone;
  const title = decision.uncertain ? "Não sei" : decision.risk.label;
  const guidance = decision.uncertain
    ? "A evidência não foi suficiente para uma classe única. O caso vai para revisão do especialista."
    : decision.risk.guidance;

  const rows = RISKS.map((risk, index) => {
    const probability = decision.probs[index];
    const threshold = decision.thresholds[index];
    const inside = decision.set.some((item) => item.key === risk.key);
    return `<div class="conformal-row">
      <div class="conformal-name">
        <b>${risk.label}</b>
        <div class="conformal-bar"><i style="width:${Math.round(probability * 100)}%;background:${risk.tone === "ok" ? "var(--ok)" : risk.tone === "warn" ? "var(--warn)" : "var(--urgent)"}"></i></div>
      </div>
      <span class="conformal-prob">${formatPercent(probability, 1)}</span>
      <span class="conformal-tag ${inside ? "in" : ""}">${inside ? "no conjunto" : `limiar ${formatPercent(threshold, 0)}`}</span>
    </div>`;
  }).join("");

  const setSize = decision.set.length;
  const setNote = decision.uncertain
    ? setSize === 0
      ? "Nenhuma classe atingiu o limiar. Por isso a resposta é <b>Não sei</b>."
      : `${setSize} classes caberam na evidência. Por isso a resposta é <b>Não sei</b>.`
    : "Exatamente uma classe atingiu o limiar. A decisão foi liberada.";
  const gateNote = decision.gate === "qualidade"
    ? " O portão de qualidade impediu um desfecho Ok."
    : "";

  const actionLabel = decision.uncertain ? "Salvar e enviar ao especialista" : "Salvar triagem";
  const secondary = decision.uncertain ? "Salvar sem enviar" : "Salvar sem sincronizar";

  $("#result-root").innerHTML = `<div class="result-layout">
    <div>
      <div class="result-hero tone-${tone}">
        <div class="result-top">
          <span class="result-icon">${resultIcon(tone)}</span>
          <div><small>Resultado da triagem</small><p class="result-title">${title}</p></div>
        </div>
        <p class="result-guidance">${guidance}</p>
        <div class="result-meta">
          <span class="meta-pill">${eyeName(w.eye)}</span>
          <span class="meta-pill">qualidade ${formatPercent(w.quality.score, 0)}</span>
          <span class="meta-pill">${state.settings.offline ? "offline" : "online"}</span>
          <span class="meta-pill">${formatDateTime(new Date().toISOString())}</span>
        </div>
      </div>
      <div class="result-actions">
        <button type="button" class="btn btn-primary" id="save-primary">${actionLabel}</button>
        <button type="button" class="btn btn-outline" id="save-secondary">${secondary}</button>
        <button type="button" class="btn btn-quiet" id="discard">Descartar</button>
      </div>
      <p class="result-disclaimer">Apoio à triagem. Não substitui avaliação médica. A imagem desta demonstração é simulada.</p>
    </div>
    <div>
      <div class="conformal-card">
        <h3>Conjunto conformal</h3>
        <p>Uma classe entra quando p ≥ 1 − qhat. Só há decisão com exatamente uma classe.</p>
        ${rows}
        <p class="conformal-note">${setNote}${gateNote}</p>
      </div>
      <div class="conformal-card" style="margin-top:0.8rem">
        <h3>Amostra analisada</h3>
        <p>${sample.hint} · ${eyeName(w.eye)}</p>
        <div class="preview-frame" style="aspect-ratio:16/10;border-radius:12px">${retinaSvg(sample, { label: false })}</div>
        <p class="conformal-note">Hash local <span class="mono">${hashLike(sample.id + w.eye)}</span> · imagem apagada após a análise.</p>
      </div>
    </div>
  </div>`;

  $("#save-primary")?.addEventListener("click", () => saveResult(decision.uncertain));
  $("#save-secondary")?.addEventListener("click", () => saveResult(false));
  $("#discard")?.addEventListener("click", () => {
    toast("Triagem descartada. Nenhum registro foi salvo.");
    navigate("dashboard");
  });
}

function hashLike(seed) {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  const base = (hash >>> 0).toString(16).padStart(8, "0");
  return `${base}${base.split("").reverse().join("")}`.slice(0, 12);
}

function saveResult(sendToSpecialist) {
  const w = state.wizard;
  if (!w || !w.decision) return;
  const decision = w.decision;
  const record = {
    id: `case-${Date.now()}`,
    at: new Date().toISOString(),
    eye: w.eye,
    riskKey: decision.uncertain ? null : decision.risk.key,
    uncertain: decision.uncertain,
    probs: decision.probs,
    qualityOk: w.quality.ok,
    qualityScore: w.quality.score,
    sent: Boolean(sendToSpecialist && decision.uncertain),
    reviewed: false,
    synced: !state.settings.offline,
    lensCalibrated: state.settings.lens,
    gate: decision.gate || null,
  };
  state.records.unshift(record);
  persist();

  if (decision.uncertain) {
    toast(
      sendToSpecialist
        ? "Caso salvo e enviado ao especialista."
        : "Caso salvo na fila do especialista.",
    );
  } else {
    toast("Triagem salva no histórico.");
  }
  navigate("dashboard");
}

/* ---------- Histórico ---------- */
function recordMatches(record, filter) {
  if (filter === "all") return true;
  if (filter === "uncertain") return record.uncertain;
  return record.riskKey === filter;
}

function filteredRecords() {
  return state.records.filter((record) => recordMatches(record, state.filter));
}

function renderHistory() {
  $$("#filter-row .filter-chip").forEach((chip) => {
    chip.classList.toggle("active", chip.dataset.filter === state.filter);
  });
  const records = filteredRecords();
  if (!records.length) {
    $("#history-list").innerHTML = `<div class="history-empty">Nenhuma triagem neste filtro.</div>`;
    return;
  }
  $("#history-list").innerHTML = records
    .map((record) => {
      const tone = riskTone(record);
      return `<div class="history-row">
        <span class="eye-badge ${record.eye === "OD" ? "od" : ""}">${record.eye}</span>
        <div class="history-cell">
          <b>${riskLabel(record)}</b>
          <small>${formatDateTime(record.at)} · ${record.uncertain ? "revisão" : "conduta"}</small>
        </div>
        <div class="history-cell h-quality">
          <b>${record.qualityScore != null ? formatPercent(record.qualityScore, 0) : "—"}</b>
          <small>qualidade</small>
        </div>
        <div class="history-cell h-mode">
          <b>${record.synced ? "Sincronizado" : "No aparelho"}</b>
          <small>${record.sent ? "enviado ao especialista" : "armazenamento local"}</small>
        </div>
        <span class="risk-chip ${tone}">${statusLabel(record)}</span>
      </div>`;
    })
    .join("");
}

function exportCsv() {
  const rows = filteredRecords();
  if (!rows.length) {
    toast("Nada para exportar neste filtro.");
    return;
  }
  const header = ["Data", "Olho", "Resultado", "Qualidade", "Status", "Revisão"];
  const lines = rows.map((record) => [
    formatDateTime(record.at),
    record.eye,
    riskLabel(record),
    record.qualityScore != null ? formatPercent(record.qualityScore, 0) : "",
    statusLabel(record),
    record.sent ? "enviado" : record.uncertain ? "pendente" : "",
  ]);
  const csv = [header, ...lines]
    .map((line) => line.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(";"))
    .join("\r\n");
  downloadFile("retinova-triagens.csv", `\ufeff${csv}`, "text/csv;charset=utf-8");
  toast(`${rows.length} ${rows.length === 1 ? "triagem exportada" : "triagens exportadas"}.`);
}

/* ---------- Especialista ---------- */
function renderSpecialist() {
  const uncertain = state.records.filter((record) => record.uncertain);
  const pending = uncertain.filter((record) => !record.sent);
  const sent = uncertain.filter((record) => record.sent && !record.reviewed);
  $("#esp-count").textContent = `${pending.length} ${pending.length === 1 ? "caso pendente" : "casos pendentes"}`;
  $("#esp-stats").innerHTML = `
    <div class="esp-stat"><b>${uncertain.length}</b><small>incertos</small></div>
    <div class="esp-stat"><b>${pending.length}</b><small>a enviar</small></div>
    <div class="esp-stat"><b>${sent.length}</b><small>enviados</small></div>`;

  const list = $("#specialist-list");
  if (!uncertain.length) {
    list.innerHTML = `<div class="empty-state">
      <span class="empty-icon">${icon("ok")}</span>
      <h3>Nenhum caso incerto na fila</h3>
      <p>Quando o conjunto conformal não decidir, o caso aparece aqui para revisão.</p>
    </div>`;
    return;
  }

  list.innerHTML = uncertain
    .map((record) => {
      const probabilities = RISKS.map(
        (risk, index) => `<div class="prob-row">
          <span>${risk.label}</span>
          <div class="prob-track"><i class="${risk.tone}" style="width:${Math.round((record.probs[index] || 0) * 100)}%"></i></div>
          <b>${formatPercent(record.probs[index] || 0, 0)}</b>
        </div>`,
      ).join("");
      const label = record.reviewed ? "Revisado" : record.sent ? "Enviado" : "Aguardando envio";
      const action = record.reviewed
        ? ""
        : record.sent
          ? `<button type="button" class="btn btn-outline btn-sm" data-review="${record.id}">Marcar como revisado</button>`
          : `<button type="button" class="btn btn-primary btn-sm" data-send="${record.id}">Enviar ao especialista</button>`;
      return `<article class="specialist-card">
        <div class="specialist-top">
          <span class="eye-badge ${record.eye === "OD" ? "od" : ""}">${record.eye}</span>
          <b>${formatDateTime(record.at)}</b>
          <span class="risk-chip uncertain">${label}</span>
        </div>
        <div class="specialist-probs">${probabilities}</div>
        <div class="specialist-foot">
          <small>Qualidade ${record.qualityScore != null ? formatPercent(record.qualityScore, 0) : "—"} · ${record.synced ? "sincronizado" : "somente no aparelho"}</small>
          ${action}
        </div>
      </article>`;
    })
    .join("");
}

function sendToSpecialist(id) {
  const record = state.records.find((item) => item.id === id);
  if (!record) return;
  record.sent = true;
  persist();
  renderSpecialist();
  renderDashboard();
  toast("Caso enviado ao especialista.");
}

function markReviewed(id) {
  const record = state.records.find((item) => item.id === id);
  if (!record) return;
  record.reviewed = true;
  record.sent = true;
  persist();
  renderSpecialist();
  toast("Caso marcado como revisado.");
}

/* ---------- Ajustes ---------- */
function renderSettings() {
  $("#set-lens").checked = state.settings.lens;
  $("#set-gate").checked = state.settings.gate;
  $("#set-offline").checked = state.settings.offline;
  $("#qhat-list").innerHTML = RISKS.map((risk, index) => {
    const qhat = QHATS[index];
    const threshold = 1 - qhat;
    return `<div class="qhat-row">
      <span>${risk.label}</span>
      <div class="qhat-track"><i style="width:${Math.round(threshold * 100)}%"></i></div>
      <b>${formatPercent(threshold, 0)}</b>
    </div>`;
  }).join("");
}

/* ---------- Sincronização ---------- */
function syncNow() {
  if (state.busy) return;
  const queue = state.records.filter((record) => !record.synced);
  if (!queue.length) {
    toast("A fila já está vazia.");
    return;
  }
  if (state.settings.offline) {
    setOnline(true);
    toast("Conexão ativada. Enviando os casos pendentes.");
  }
  state.busy = true;
  renderDashboard();
  setTimeout(() => {
    const count = state.records.filter((record) => !record.synced).length;
    state.records.forEach((record) => { record.synced = true; });
    state.busy = false;
    persist();
    renderDashboard();
    toast(`${count} ${count === 1 ? "caso enviado" : "casos enviados"}. A fila está vazia.`);
  }, 900);
}

/* ---------- Eventos ---------- */
function wire() {
  document.addEventListener("click", (event) => {
    const viewButton = event.target.closest("[data-view]");
    if (viewButton) {
      navigate(viewButton.dataset.view);
      return;
    }
    const goButton = event.target.closest("[data-go]");
    if (goButton) {
      navigate(goButton.dataset.go);
    }
  });

  $("#conn-toggle").addEventListener("click", () => setOnline(state.settings.offline));
  $("#topbar-conn").addEventListener("click", () => setOnline(state.settings.offline));

  $("#consent-check").addEventListener("change", (event) => {
    state.wizard.consent = event.target.checked;
    $("#consent-next").disabled = !event.target.checked;
  });
  $("#consent-next").addEventListener("click", () => {
    if (!state.wizard.consent) return;
    state.wizard.step = 2;
    renderWizard();
  });

  $$("#sample-grid .sample-btn").forEach((button) => {
    button.addEventListener("click", () => {
      const sample = sampleById(button.dataset.sample);
      if (!sample) return;
      state.wizard.sampleId = sample.id;
      state.wizard.eye = sample.eye;
      state.wizard.quality = null;
      state.wizard.lowQuality = false;
      renderCapture();
    });
  });

  $$(".seg[data-eye]").forEach((button) => {
    button.addEventListener("click", () => {
      state.wizard.eye = button.dataset.eye;
      $$(".seg[data-eye]").forEach((item) => {
        const active = item.dataset.eye === state.wizard.eye;
        item.classList.toggle("active", active);
        item.setAttribute("aria-pressed", String(active));
      });
      $("#preview-eye").textContent = eyeName(state.wizard.eye);
    });
  });

  $("#capture-btn").addEventListener("click", () => {
    const button = $("#capture-btn");
    const sample = sampleById(state.wizard.sampleId);
    button.disabled = true;
    button.textContent = "Capturando...";
    $("#scan-line").hidden = false;
    setTimeout(() => {
      state.wizard.quality = { ...sample.quality, metrics: { ...sample.quality.metrics } };
      button.disabled = false;
      button.textContent = "Capturar amostra";
      $("#scan-line").hidden = true;
      renderCapture();
    }, 900);
  });

  $("#sync-btn").addEventListener("click", syncNow);

  $$("#filter-row .filter-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      state.filter = chip.dataset.filter;
      renderHistory();
    });
  });

  $("#export-btn").addEventListener("click", exportCsv);

  $("#specialist-list").addEventListener("click", (event) => {
    const send = event.target.closest("[data-send]");
    if (send) {
      sendToSpecialist(send.dataset.send);
      return;
    }
    const review = event.target.closest("[data-review]");
    if (review) markReviewed(review.dataset.review);
  });

  $("#set-lens").addEventListener("change", (event) => {
    state.settings.lens = event.target.checked;
    persist();
    toast(event.target.checked ? "Lente marcada como calibrada." : "Lente marcada como não calibrada.");
  });
  $("#set-gate").addEventListener("change", (event) => {
    state.settings.gate = event.target.checked;
    persist();
    toast(event.target.checked ? "Portão de qualidade ativado." : "Portão de qualidade desativado.");
  });
  $("#set-offline").addEventListener("change", (event) => {
    setOnline(!event.target.checked);
    toast(event.target.checked ? "Modo offline ativado." : "Modo online ativado.");
  });

  $("#reset-demo").addEventListener("click", () => {
    state.records = seedRecords();
    state.settings = { lens: true, gate: true, offline: true };
    state.filter = "all";
    state.busy = false;
    persist();
    renderConnection();
    renderDashboard();
    renderHistory();
    renderSpecialist();
    renderSettings();
    toast("Dados de demonstração restaurados.");
  });
}

/* ---------- Inicialização ---------- */
function init() {
  loadState();
  const hero = $("#hero-retina");
  if (hero) hero.innerHTML = retinaSvg(sampleById("central"), { label: false });

  const grid = $("#sample-grid");
  grid.innerHTML = SAMPLES.map(
    (sample) => `<button type="button" class="sample-btn" data-sample="${sample.id}" aria-pressed="${sample.id === "central"}" role="listitem">
      <span class="sample-thumb">${retinaSvg(sample, { label: false })}</span>
      <b>${sample.label}</b>
      <small>${sample.hint}</small>
    </button>`,
  ).join("");

  wire();
  renderConnection();
  renderDashboard();
  renderHistory();
  renderSpecialist();
  renderSettings();
  showView("dashboard");
}

init();
