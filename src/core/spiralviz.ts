// Grapa helicoidal del espirotubo como líneas (sin geometría pesada): se dibuja en el 3D y en las vistas del plano
import type { PartDoc } from './doc';
import type { HvacSpec } from './hvac';

export interface SpiralDef { D: number; L: number; z0: number; pitch: number }
/** Hélice de la grapa de una pieza (tubo espiral normal o aislado), en coordenadas de la pieza (eje Z) */
export function spiralOf(doc: PartDoc | null | undefined): SpiralDef | null {
  if (!doc) return null;
  const x = doc as PartDoc & { spiral?: SpiralDef; hvacSpec?: HvacSpec };
  if (x.spiral) return x.spiral;
  const s = x.hvacSpec;
  if (s && s.kind === 'duct' && s.shape === 'round' && s.seam === 'spiral' && !s.seamGeo) {
    const t = s.t ?? (s.D <= 250 ? 0.5 : 0.6), L = s.L - (s.ends === 'socket' ? 60 : 0);
    return { D: s.D + 2 * t, L, z0: 0, pitch: s.D <= 200 ? 100 : 137 };
  }
  return null;
}
/** Puntos de la hélice (y de una segunda paralela a 8 mm, como la grapa de la foto) */
export function spiralPts(h: SpiralDef, stepDeg = 12): [number, number, number][][] {
  const R = h.D / 2 + 0.3, n = Math.max(2, Math.ceil(((h.L / h.pitch) * 360) / stepDeg));
  const one = (dz: number) => { const out: [number, number, number][] = []; for (let i = 0; i <= n; i++) { const z = (h.L * i) / n; const zz = z + dz; if (zz < 0 || zz > h.L) continue; const a = (2 * Math.PI * z) / h.pitch; out.push([R * Math.cos(a), R * Math.sin(a), h.z0 + zz]); } return out; };
  return [one(0), one(Math.min(10, h.pitch * 0.08))];
}
