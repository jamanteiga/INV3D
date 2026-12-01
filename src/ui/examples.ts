// Ejemplos para practicar desde la ayuda: documentos nuevos (no tocan los del usuario)
import { useStore } from '../core/store';

const S = () => useStore.getState();
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Ensamblaje HVAC: recto, codo, recto, transición, espiral, te, codo prensado, recto y difusor */
export async function exampleHvac(): Promise<void> {
  const { execAsmTool } = await import('../ai/asmtools');
  S().newDocument('asmHvac');
  await wait(300);
  const T = (spec: object, extra: Record<string, unknown> = {}) => execAsmTool('insert_hvac', { spec: JSON.stringify(spec), ...extra });
  await T({ kind: 'duct', shape: 'rect', W: 600, H: 400, L: 1400 }, { first: JSON.stringify({ ep: 'ep1', pos: [0, 0, 0], face: '-Z' }) });
  await T({ kind: 'elbow' }, { towards: '+X' });
  await T({ kind: 'duct', L: 1400 });
  await T({ kind: 'transition', shape2: 'round', D2: 315, L: 400 });
  await T({ kind: 'duct', shape: 'round', D: 315, L: 1000, seam: 'spiral' });
  await T({ kind: 'branch', branch: 'tee' }, { towards: '-Z' });
  await T({ kind: 'elbow', elbowType: 'pressed' }, { towards: '+Y' });
  await T({ kind: 'duct', L: 500, seam: 'spiral' });
  await T({ kind: 'diffuser', shape: 'round' });
  await wait(600); S().setView('home');
  S().notify('Ejemplo HVAC creado (documento nuevo sin guardar): practica sin miedo, Ctrl+Z deshace.', 'info');
}

/** Pieza: transición rectangular-circular de chapa */
export async function examplePart(): Promise<void> {
  const { makeHvacPart } = await import('../core/hvac');
  const d = makeHvacPart({ kind: 'transition', shape: 'rect', W: 600, H: 400, shape2: 'round', D2: 315, L: 500, std: 'EN', ends: 'none', material: 'Acero galvanizado DX51D+Z275' } as never);
  S().addDocument('part', d as never, 'Ejemplo transición.i3p', true);
  S().notify('Pieza de ejemplo creada (sin guardar).', 'info');
}

export const EXAMPLES: Record<string, { label: string; run: () => Promise<void> }> = {
  hvac: { label: 'Ensamblaje HVAC de ejemplo', run: exampleHvac },
  part: { label: 'Pieza de chapa de ejemplo', run: examplePart },
};
/** Ejemplo adecuado para cada tema (los demás no lo necesitan) */
export const EXAMPLE_FOR: Record<string, string> = {
  hvac: 'hvac', hvacgen: 'hvac', routeto: 'hvac', cut: 'hvac', segunits: 'hvac', branch: 'hvac', spiro: 'hvac', spironwt: 'hvac', spiroins: 'hvac', spirotight: 'hvac', spirotake: 'hvac', eng: 'hvac', insulate: 'hvac', calc: 'hvac', supports: 'hvac',
  asm: 'hvac', asmmove: 'hvac', constrain: 'hvac', bom: 'hvac', interf: 'hvac', fab: 'hvac', nest: 'hvac', labels: 'hvac', budget: 'hvac', status: 'hvac', fabdrw: 'hvac', autodrw: 'hvac',
  sheet: 'part', flat: 'part', sheetstyle: 'part', sheetfl: 'part', drw: 'part', drwviews: 'part', drwdims: 'part', measure: 'part', fem: 'part',
};
