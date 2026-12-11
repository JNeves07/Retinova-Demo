import test from "node:test";
import assert from "node:assert/strict";
import {
  QHATS,
  RISKS,
  applyQualityGate,
  decide,
  formatPercent,
  sampleById,
} from "../assets/js/core.js";

test("uma única classe no conjunto decide", () => {
  const decision = decide([0.96, 0.03, 0.01]);
  assert.equal(decision.uncertain, false);
  assert.equal(decision.risk.key, "ok");
  assert.equal(decision.set.length, 1);
});

test("duas classes no conjunto viram não sei", () => {
  const decision = decide([0.5, 0.5, 0], [0.5, 0.5, 0.3]);
  assert.equal(decision.uncertain, true);
  assert.equal(decision.risk, null);
  assert.deepEqual(decision.set.map((risk) => risk.key), ["ok", "acompanhar"]);
});

test("conjunto vazio também vira não sei", () => {
  const decision = decide([0.56, 0.41, 0.03]);
  assert.equal(decision.uncertain, true);
  assert.equal(decision.set.length, 0);
});

test("probabilidades são normalizadas antes da decisão", () => {
  const decision = decide([9.6, 0.3, 0.1]);
  assert.equal(decision.uncertain, false);
  assert.equal(decision.risk.key, "ok");
  assert.ok(Math.abs(decision.probs[0] - 0.96) < 1e-9);
});

test("limiar exato entra no conjunto", () => {
  const threshold = 1 - QHATS[0];
  const decision = decide([threshold, 0.02, 0.02]);
  assert.equal(decision.set.some((risk) => risk.key === "ok"), true);
});

test("casos de demonstração produzem os quatro desfechos", () => {
  const outcomes = ["central", "leve", "urgente", "ambiguo"].map((id) => {
    const decision = decide(sampleById(id).probs);
    return decision.uncertain ? "incerto" : decision.risk.key;
  });
  assert.deepEqual(outcomes, ["ok", "acompanhar", "urgente", "incerto"]);
});

test("foto reprovada nunca termina em Ok", () => {
  const decision = decide([0.96, 0.03, 0.01]);
  const gated = applyQualityGate(decision, { ok: false });
  assert.equal(gated.uncertain, true);
  assert.equal(gated.risk, null);
  assert.equal(gated.gate, "qualidade");
});

test("foto reprovada não sobrescreve um desfecho não-Ok", () => {
  const decision = decide([0.02, 0.05, 0.93]);
  const gated = applyQualityGate(decision, { ok: false });
  assert.equal(gated.risk.key, "urgente");
  assert.equal(gated.gate, undefined);
});

test("foto aprovada preserva a decisão", () => {
  const decision = decide([0.96, 0.03, 0.01]);
  const gated = applyQualityGate(decision, { ok: true });
  assert.equal(gated.risk.key, "ok");
  assert.equal(gated.gate, undefined);
});

test("classes de risco seguem a ordem do app", () => {
  assert.deepEqual(
    RISKS.map((risk) => risk.key),
    ["ok", "acompanhar", "urgente"],
  );
});

test("percentual usa vírgula decimal", () => {
  assert.equal(formatPercent(0.872, 1), "87,2%");
});

test("probabilidades inválidas falham de forma explícita", () => {
  assert.throws(() => decide([1, 0]), /uma entrada/);
  assert.throws(() => decide([0, 0, 0]), /somar/);
});
