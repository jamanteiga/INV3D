// Cálculos de ingeniería: selección de VAV y difusores, balance de presiones por recinto, Hazen-Williams (PCI),
// flexibilidad simplificada de tuberías (ASME B31.3 / EN 13480) y espesores de aislamiento RITE IT 1.2.4.2.1.

// ---------- selección de cajas VAV ----------
export const VAV_SIZES: { D: number; qmin: number; qmax: number }[] = [
  { D: 100, qmin: 30, qmax: 300 }, { D: 125, qmin: 50, qmax: 450 }, { D: 160, qmin: 80, qmax: 750 }, { D: 200, qmin: 120, qmax: 1200 },
  { D: 250, qmin: 200, qmax: 1900 }, { D: 315, qmin: 300, qmax: 3000 }, { D: 400, qmin: 500, qmax: 4800 },
];
/** Nivel de potencia sonora orientativo por velocidad (m/s) y área (m²): Lw ≈ K + 50·log v + 10·log A (K = 25 regulador radiado, 40 difusor) */
const lw = (v: number, A: number, K = 40) => K + 50 * Math.log10(Math.max(0.3, v)) + 10 * Math.log10(Math.max(1e-3, A));
/** NC aproximado en el local (atenuación de sala ≈ 10 dB y techo/plenum 8 dB) */
const ncOf = (Lw: number, att = 18) => Math.max(15, Math.round(Lw - att - 3));
export function selectVav(qmax: number, qmin: number, ncMax = 35) {
  return VAV_SIZES.map((s) => {
    const A = Math.PI * (s.D / 1000) ** 2 / 4, v = qmax / 3600 / A, nc = ncOf(lw(v, A, 25), 14);
    const ok = qmax <= s.qmax && qmin >= s.qmin && nc <= ncMax;
    const why = qmax > s.qmax ? 'caudal máximo excesivo' : qmin < s.qmin ? 'caudal mínimo por debajo del regulable' : nc > ncMax ? `NC ${nc} > ${ncMax}` : '';
    return { ...s, v, nc, ok, why, dp: Math.round(0.6 * 1.2 * v * v / 2 + 25) };
  });
}

// ---------- selección de difusores ----------
export type DiffType = 'square' | 'swirl' | 'linear' | 'round' | 'nozzle' | 'displ';
export const DIFF: Record<DiffType, { name: string; sizes: number[]; vmax: number; Ak: number; K: number }> = {
  square: { name: 'Difusor cuadrado de conos', sizes: [160, 200, 250, 315, 400], vmax: 4, Ak: 0.85, K: 1.3 },
  swirl: { name: 'Difusor rotacional', sizes: [160, 200, 250, 315, 400], vmax: 4.5, Ak: 0.7, K: 0.9 },
  linear: { name: 'Difusor lineal (por metro y 2 ranuras)', sizes: [600, 900, 1200, 1500, 2000], vmax: 3, Ak: 1, K: 2.5 },
  round: { name: 'Difusor circular de conos', sizes: [160, 200, 250, 315, 400, 500], vmax: 4, Ak: 0.85, K: 1.4 },
  nozzle: { name: 'Tobera de largo alcance', sizes: [100, 125, 160, 200, 250, 315, 400], vmax: 12, Ak: 0.3, K: 6 },
  displ: { name: 'Difusor de desplazamiento (Ø×1000)', sizes: [300, 400, 500, 600, 800], vmax: 0.25, Ak: 1, K: 0 },
};
export function selectDiffuser(type: DiffType, q: number, ncMax = 35, n = 1) {
  const T = DIFF[type], qq = q / Math.max(1, n);
  return T.sizes.map((s) => {
    // área de cuello: circular; lineal: 2 ranuras de 20 mm por metro; desplazamiento: superficie frontal Ø × 1 m (media caña)
    const A = type === 'linear' ? 2 * 0.02 * (s / 1000) : type === 'displ' ? Math.PI * (s / 1000) * 1 / 2 : Math.PI * (s / 1000) ** 2 / 4;
    const v = qq / 3600 / A, nc = type === 'displ' ? 20 : ncOf(lw(v, A * T.Ak), type === 'nozzle' ? 14 : 18);
    const thr = T.K ? T.K * v * Math.sqrt(A * T.Ak) * 4 : 0; // alcance a 0,25 m/s (orientativo)
    const ok = v <= T.vmax && nc <= ncMax;
    return { size: s, v, nc, throw: thr, ok, why: v > T.vmax ? `v ${v.toFixed(1)} > ${T.vmax} m/s` : nc > ncMax ? `NC ${nc}` : '' };
  });
}

// ---------- balance de presiones por recinto ----------
export interface Room { name: string; sup: number; ext: number; leak: number; target: number }
export interface Transfer { from: string; to: string; q: number }
/** Caudal neto (m³/h) y presión resultante por las rendijas: Q = 0,827·A·√Δp (A en m², Q en m³/s); leak en cm² */
export function roomBalance(rooms: Room[], tr: Transfer[]) {
  return rooms.map((r) => {
    const tin = tr.filter((t) => t.to === r.name).reduce((a, t) => a + t.q, 0), tout = tr.filter((t) => t.from === r.name).reduce((a, t) => a + t.q, 0);
    const net = r.sup - r.ext + tin - tout, A = r.leak / 1e4;
    const dp = A > 0 ? Math.sign(net) * (Math.abs(net) / 3600 / (0.827 * A)) ** 2 : NaN;
    const need = r.target && A > 0 ? Math.sign(r.target) * 0.827 * A * Math.sqrt(Math.abs(r.target)) * 3600 : 0;
    return { ...r, tin, tout, net, dp, need, state: Math.abs(net) < 5 ? 'equilibrado' : net > 0 ? 'sobrepresión' : 'depresión', adj: r.target ? Math.round(need - net) : 0 };
  });
}

// ---------- Hazen-Williams (EN 12845 / NFPA 13) ----------
/** pérdida (bar) en L metros con Q l/min, d interior mm y coeficiente C */
export const hwLoss = (Q: number, d: number, L: number, C: number) => (6.05e5 * L * Math.pow(Q, 1.85)) / (Math.pow(C, 1.85) * Math.pow(d, 4.87));
export interface HwSeg { name: string; Q: number; d: number; L: number; Leq: number; C: number; dz: number }
/** Recorre los tramos desde el punto más desfavorable hacia la fuente: presión necesaria en cada nudo */
export function hwPath(p0: number, segs: HwSeg[]) {
  let p = p0; return segs.map((s) => { const hf = hwLoss(s.Q, s.d, s.L + s.Leq, s.C), hz = 0.0981 * s.dz; p += hf + hz; const v = s.Q / 60000 / (Math.PI * (s.d / 1000) ** 2 / 4); return { ...s, hf, hz, p, v }; });
}
/** Rociador: caudal mínimo q = densidad · área por rociador; presión (q/K)² con mínimo de 0,35 bar (EN 12845) */
export function sprinklerDemand(density: number, areaPer: number, K: number, opArea: number) {
  const q = density * areaPer, p = Math.max(0.35, (q / K) ** 2), qReal = K * Math.sqrt(p), n = Math.ceil(opArea / areaPer);
  return { q, p, qReal, n, Qtot: qReal * n };
}
export const HW_C: [string, number][] = [['Acero negro (húmedo)', 120], ['Acero galvanizado', 120], ['Acero (sistema seco)', 100], ['Cobre / inox', 140], ['PVC / CPVC / PE', 150], ['Fundición dúctil revestida', 140]];
export const SPR_RISK: [string, number, number][] = [['OH1 · riesgo ordinario 1', 5, 72], ['OH2 · riesgo ordinario 2', 5, 144], ['OH3 · riesgo ordinario 3', 5, 216], ['OH4 · riesgo ordinario 4', 5, 360], ['HHP1 · riesgo alto (proceso)', 7.5, 260], ['HHP2', 10, 260], ['LH · riesgo ligero', 2.25, 84]];

// ---------- flexibilidad simplificada ----------
export interface PipeMat { name: string; E: (T: number) => number; alpha: (T: number) => number; S: (T: number) => number }
const interp = (t: [number, number][], T: number) => { if (T <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (T <= t[i][0]) { const [a, x] = t[i - 1], [b, y] = t[i]; return x + (y - x) * (T - a) / (b - a); } return t[t.length - 1][1]; };
export const FLEX_MATS: PipeMat[] = [
  { name: 'Acero al carbono A106 B / P235GH', E: (T) => interp([[21, 203.4], [100, 198], [200, 191], [300, 184], [400, 175]], T) * 1000, alpha: (T) => interp([[21, 11.5], [100, 11.9], [200, 12.4], [300, 12.9], [400, 13.4]], T) * 1e-6, S: (T) => interp([[38, 138], [200, 138], [250, 132], [300, 126], [350, 121], [400, 101]], T) },
  { name: 'Inoxidable 316L / 1.4404', E: (T) => interp([[21, 195], [100, 189], [200, 182], [300, 175], [400, 168]], T) * 1000, alpha: (T) => interp([[21, 15.9], [100, 16.3], [200, 16.9], [300, 17.4], [400, 17.8]], T) * 1e-6, S: (T) => interp([[38, 115], [100, 115], [150, 110], [200, 103], [300, 94], [400, 88]], T) },
  { name: 'Cobre C12200 (recocido)', E: (T) => interp([[21, 117], [100, 114], [200, 110]], T) * 1000, alpha: (T) => interp([[21, 16.9], [100, 17.2], [200, 17.6]], T) * 1e-6, S: (T) => interp([[38, 41], [100, 33], [150, 30], [200, 27]], T) },
];
export type FlexCfg = 'L' | 'Z' | 'U';
/**
 * Método del voladizo guiado: la dilatación δ de un tramo la absorbe la flexión del tramo perpendicular de longitud Lb.
 * F = 12·E·I·δ/Lb³ ; M = 6·E·I·δ/Lb² ; S = i·M/Z (i del codo B31.3: h = t·R/r², i = 0,9/h^(2/3)) ; SA = f·(1,25·Sc + 0,25·Sh)
 */
export function flexCheck(p: { cfg: FlexCfg; OD: number; t: number; R: number; mat: PipeMat; T: number; Tamb: number; L1: number; L2: number; L3: number; f: number }) {
  const { OD, t, mat } = p, dT = p.T - p.Tamb, E = mat.E(p.Tamb), a = mat.alpha(p.T);
  const ri = OD / 2 - t, I = (Math.PI / 64) * (OD ** 4 - (OD - 2 * t) ** 4), Z = I / (OD / 2);
  const r2 = (OD - t) / 2, h = (t * (p.R || 1.5 * OD)) / (r2 * r2), iSIF = Math.max(1, 0.9 / Math.pow(h, 2 / 3));
  const SA = p.f * (1.25 * mat.S(p.Tamb) + 0.25 * mat.S(p.T));
  const legs: { name: string; delta: number; Lb: number; F: number; M: number; S: number; Lmin: number }[] = [];
  const leg = (name: string, delta: number, Lb: number) => {
    const F = (12 * E * I * delta) / Lb ** 3, M = (6 * E * I * delta) / Lb ** 2, S = (iSIF * M) / Z, Lmin = Math.sqrt((3 * E * OD * delta * iSIF) / SA);
    legs.push({ name, delta, Lb, F, M, S, Lmin });
  };
  if (p.cfg === 'L') { leg('Dilatación de L1 absorbida por L2', a * p.L1 * dT, p.L2); leg('Dilatación de L2 absorbida por L1', a * p.L2 * dT, p.L1); }
  else if (p.cfg === 'Z') leg('Dilatación de L1 + L3 absorbida por el tramo L2', a * (p.L1 + p.L3) * dT, p.L2);
  else leg('Dilatación del tramo recto (L1) repartida entre las dos patas de la lira (altura L2)', (a * p.L1 * dT) / 2, p.L2);
  const SE = Math.max(...legs.map((l) => l.S));
  return { E, a, I, Z, iSIF, h, SA, legs, SE, ok: SE <= SA, ri };
}

// ---------- espesores de aislamiento RITE ----------
/** IT 1.2.4.2.1 (λ ref = 0,040 W/m·K a 10 °C). Tablas 1.2.4.2.1 (calientes, interior) y 1.2.4.2.3 (fríos, interior); exterior +10 (caliente) / +20 mm (frío) */
const HOT = [[35, 25, 25, 30], [60, 30, 30, 40], [90, 30, 30, 40], [140, 30, 40, 50], [Infinity, 35, 40, 50]];
const COLD = [[35, 30, 20, 20], [60, 40, 30, 20], [90, 40, 30, 30], [140, 50, 40, 30], [Infinity, 50, 40, 30]];
export function riteE(od: number, T: number, where: 'int' | 'ext'): { e: number; mode: 'hot' | 'cold'; col: string } {
  const hot = T >= 40; const t = hot ? HOT : COLD; const row = t.find((r) => od <= r[0])!;
  const ci = hot ? (T <= 60 ? 1 : T <= 100 ? 2 : 3) : (T <= 0 ? 1 : T <= 10 ? 2 : 3);
  const col = hot ? ['40–60 °C', '60–100 °C', '100–180 °C'][ci - 1] : ['−10–0 °C', '0–10 °C', '> 10 °C'][ci - 1];
  return { e: row[ci] + (where === 'ext' ? (hot ? 10 : 20) : 0), mode: hot ? 'hot' : 'cold', col };
}
/** Corrección por conductividad distinta de la de referencia (fórmula del RITE para tuberías) */
export function riteLambda(od: number, eRef: number, lam: number) {
  if (Math.abs(lam - 0.04) < 1e-6) return eRef;
  return Math.ceil((od / 2) * (Math.exp((lam / 0.04) * Math.log((od + 2 * eRef) / od)) - 1));
}
