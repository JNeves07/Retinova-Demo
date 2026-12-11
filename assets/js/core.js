/**
 * Núcleo determinístico do demo Retinova.
 *
 * Reproduz a decisão conformal do app Flutter (`app/lib/core/decision.dart`)
 * e do módulo Python (`ml/src/retinova/conformal.py`): a classe k entra no
 * conjunto se p_k >= 1 - qhat_k. Exatamente uma classe no conjunto decide;
 * qualquer outro tamanho vira "não sei".
 *
 * Os limiares e as probabilidades abaixo são de demonstração. O modelo real
 * ainda não foi treinado e sempre responde "não sei".
 */

export const RISKS = [
  {
    key: "ok",
    label: "Ok",
    short: "Ok",
    guidance: "Sem sinais de alerta. Manter acompanhamento de rotina.",
    tone: "ok",
  },
  {
    key: "acompanhar",
    label: "Acompanhar",
    short: "Acompanhar",
    guidance: "Agendar reavaliação com a equipe de saúde.",
    tone: "warn",
  },
  {
    key: "urgente",
    label: "Encaminhar urgente",
    short: "Urgente",
    guidance: "Encaminhar ao oftalmologista o quanto antes.",
    tone: "urgent",
  },
];

export const QHATS = [0.08, 0.14, 0.11];

export const QUALITY_THRESHOLDS = {
  minFundusFraction: 0.15,
  minBrightness: 0.08,
  maxBrightness: 0.92,
  minContrast: 0.04,
  minSharpness: 15,
  maxSaturated: 0.3,
};

export const QUALITY_MESSAGES = {
  sem_retina: "Não encontrei a retina na foto. Centralize o olho na lente.",
  escura: "Foto muito escura. Aumente a iluminação.",
  estourada: "Foto muito clara. Reduza a luz.",
  sem_contraste: "Foto sem contraste. Ajuste o foco e a lente.",
  reflexos: "Reflexos demais. Mude um pouco o ângulo.",
  desfocada: "Foto desfocada. Ajuste o foco e segure firme.",
};

export function decide(probs, qhats = QHATS) {
  if (!Array.isArray(probs) || probs.length !== RISKS.length) {
    throw new Error("probs precisa ter uma entrada por classe de risco");
  }
  if (!Array.isArray(qhats) || qhats.length !== RISKS.length) {
    throw new Error("qhats precisa ter uma entrada por classe de risco");
  }
  const total = probs.reduce((sum, value) => sum + value, 0);
  if (!Number.isFinite(total) || total <= 0) {
    throw new Error("probs precisa somar mais que zero");
  }

  const normalized = probs.map((value) => value / total);
  const thresholds = qhats.map((qhat) => 1 - qhat);
  const set = [];
  normalized.forEach((probability, index) => {
    if (probability >= thresholds[index] - 1e-12) set.push(index);
  });

  const uncertain = set.length !== 1;
  return {
    uncertain,
    risk: uncertain ? null : RISKS[set[0]],
    set: set.map((index) => RISKS[index]),
    probs: normalized,
    qhats: [...qhats],
    thresholds,
    top: normalized.indexOf(Math.max(...normalized)),
    margin: Math.max(...normalized) - normalized.slice().sort((a, b) => b - a)[1],
  };
}

/**
 * Portão de qualidade: uma foto reprovada nunca pode terminar em "Ok".
 * Só marca `gate` quando a reprovação de fato mudou o desfecho.
 */
export function applyQualityGate(decision, quality) {
  if (!quality || quality.ok) return decision;
  if (decision.risk && decision.risk.key === "ok") {
    return {
      ...decision,
      uncertain: true,
      risk: null,
      set: [],
      gate: "qualidade",
    };
  }
  return decision;
}

export const SAMPLES = [
  {
    id: "central",
    label: "Amostra 1",
    hint: "Retina centralizada",
    eye: "OD",
    quality: {
      ok: true,
      score: 0.93,
      reasons: [],
      metrics: { nitidez: 61.4, brilho: 0.47, contraste: 0.21, saturados: 0.02 },
    },
    probs: [0.96, 0.03, 0.01],
    look: { disc: [312, 176], macula: [150, 224], exudates: 0, blur: 0, flare: 0 },
  },
  {
    id: "leve",
    label: "Amostra 2",
    hint: "Reflexo leve na borda",
    eye: "OE",
    quality: {
      ok: true,
      score: 0.81,
      reasons: [],
      metrics: { nitidez: 39.2, brilho: 0.44, contraste: 0.17, saturados: 0.06 },
    },
    probs: [0.05, 0.9, 0.05],
    look: { disc: [296, 214], macula: [138, 168], exudates: 3, blur: 0, flare: 0.18 },
  },
  {
    id: "urgente",
    label: "Amostra 3",
    hint: "Pontos brilhantes no campo",
    eye: "OD",
    quality: {
      ok: true,
      score: 0.76,
      reasons: [],
      metrics: { nitidez: 31.8, brilho: 0.41, contraste: 0.15, saturados: 0.09 },
    },
    probs: [0.02, 0.05, 0.93],
    look: { disc: [318, 190], macula: [158, 232], exudates: 14, blur: 0, flare: 0.1 },
  },
  {
    id: "ambiguo",
    label: "Amostra 4",
    hint: "Campo parcial e reflexo",
    eye: "OE",
    quality: {
      ok: true,
      score: 0.72,
      reasons: [],
      metrics: { nitidez: 26.5, brilho: 0.38, contraste: 0.12, saturados: 0.12 },
    },
    probs: [0.56, 0.41, 0.03],
    look: { disc: [286, 206], macula: [154, 180], exudates: 5, blur: 0.4, flare: 0.45 },
  },
  {
    id: "limite",
    label: "Amostra 5",
    hint: "Foco no limite",
    eye: "OD",
    quality: {
      ok: true,
      score: 0.68,
      reasons: [],
      metrics: { nitidez: 18.4, brilho: 0.36, contraste: 0.09, saturados: 0.1 },
    },
    probs: [0.89, 0.09, 0.02],
    look: { disc: [306, 186], macula: [148, 214], exudates: 2, blur: 0.7, flare: 0.3 },
  },
  {
    id: "ruim",
    label: "Amostra 6",
    hint: "Desfocada, fora do centro",
    eye: "OE",
    quality: {
      ok: false,
      score: 0.24,
      reasons: ["desfocada", "reflexos", "sem_contraste"],
      metrics: { nitidez: 6.1, brilho: 0.29, contraste: 0.03, saturados: 0.31 },
    },
    probs: [0.42, 0.36, 0.22],
    look: { disc: [270, 220], macula: [126, 150], exudates: 1, blur: 2.4, flare: 0.7, offset: true },
  },
];

export function sampleById(id) {
  return SAMPLES.find((sample) => sample.id === id) || null;
}

export function riskByKey(key) {
  return RISKS.find((risk) => risk.key === key) || null;
}

export function formatDateTime(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatPercent(value, digits = 0) {
  return `${(value * 100).toFixed(digits).replace(".", ",")}%`;
}
