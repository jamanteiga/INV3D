// Gestión de datos: empaquetar (pack and go), bóveda con check-in / check-out y revisiones, visor 3D (HTML) y ficha PDF 3D.
import { create } from 'zustand';
import { useStore, vaultLocked } from '../core/store';
import { serializeDoc, download, openFile } from '../core/files';
import { kvGet, kvSet, writeInFolder } from '../core/persist';
import { zipStore } from '../core/zip';
import { cad } from '../core/cadClient';
import type { PartDoc } from '../core/doc';
import type { AsmDoc } from '../core/asm';
import type { DrawingDoc } from '../core/drawing';
import type { View3D } from './view3d';

const S = () => useStore.getState();
const EXT: Record<string, string> = { part: '.i3p', assembly: '.i3a', drawing: '.i3d' };
const SUB: Record<string, string> = { part: 'Piezas', assembly: 'Ensamblajes', drawing: 'Planos' };
const base = (n: string) => n.replace(/\.(i3p|i3a|i3d|json)$/i, '');

// ───────────── Empaquetar ─────────────
export interface PackItem { id: string; kind: string; name: string; path?: string; why: string; include: boolean }
/** Documento activo + todo lo que usa (piezas y subensamblajes, origen de las vistas) y, opcionalmente, los planos abiertos que lo usan */
export function packItems(withDrawings: boolean): PackItem[] {
  const s = S(), out = new Map<string, PackItem>();
  const add = (id: string, why: string) => {
    if (out.has(id)) return;
    const e = s.docs.find((d) => d.id === id), data = s.docData(id); if (!e || !data) return;
    out.set(id, { id, kind: e.kind, name: e.fileName, path: e.path, why, include: true });
    if (e.kind === 'assembly') for (const o of (data as AsmDoc).occurrences) add(o.part, `usada en ${e.fileName}`);
    if (e.kind === 'drawing') for (const v of (data as DrawingDoc).views) add(v.source, `vista de ${e.fileName}`);
  };
  add(s.active, 'documento activo');
  if (withDrawings) for (const e of s.docs) if (e.kind === 'drawing' && !out.has(e.id)) {
    const d = s.docData(e.id) as DrawingDoc | null;
    if (d?.views.some((v) => out.has(v.source))) add(e.id, 'plano que usa estos documentos');
  }
  return [...out.values()];
}
export async function packAndGo(items: PackItem[], o: { prefix: string; suffix: string; folders: boolean; renamePN: boolean; step: boolean }) {
  const s = S(), files: { name: string; data: Uint8Array }[] = [], enc = new TextEncoder(), list: string[] = [];
  const top = base(s.fileName);
  for (const it of items.filter((x) => x.include)) {
    let txt = serializeDoc(it.id);
    if (o.renamePN && (o.prefix || o.suffix)) {
      try { const j = JSON.parse(txt); if (j.iProperties?.partNumber) j.iProperties.partNumber = `${o.prefix}${j.iProperties.partNumber}${o.suffix}`; if (j.embedded) for (const k of Object.keys(j.embedded)) { const d = j.embedded[k].data; if (d?.iProperties?.partNumber) d.iProperties.partNumber = `${o.prefix}${d.iProperties.partNumber}${o.suffix}`; } txt = JSON.stringify(j); } catch { /* */ }
    }
    const fn = `${o.prefix}${base(it.name)}${o.suffix}${EXT[it.kind] ?? '.json'}`;
    const path = o.folders ? `${SUB[it.kind] ?? 'Otros'}/${fn}` : fn;
    files.push({ name: path, data: enc.encode(txt) }); list.push(`${path}\t${it.why}`);
  }
  if (o.step && s.kind !== 'drawing') {
    try { const st = await cad.exportSTEP(s.kind === 'assembly' ? 'asm' : 'part'); files.push({ name: `${o.prefix}${top}${o.suffix}.step`, data: new Uint8Array(await new Blob([st as BlobPart]).arrayBuffer()) }); list.push(`${o.prefix}${top}${o.suffix}.step\tSTEP del documento activo`); }
    catch (e) { s.notify(`STEP no incluido: ${(e as Error).message}`, 'error'); }
  }
  const now = new Date().toLocaleString('es-ES');
  files.push({ name: 'LEEME.txt', data: enc.encode(`Paquete INV3D de ${s.fileName}\r\nCreado ${now} por ${s.settings.userName || '—'}\r\n\r\n${list.join('\r\n')}\r\n\r\nCada fichero lleva sus piezas embebidas: se abre solo en INV3D (Archivo › Abrir).\r\n`) });
  download(zipStore(files), `${o.prefix}${top}${o.suffix}-paquete.zip`, 'application/zip');
  s.notify(`Paquete creado: ${files.length - 1} ficheros`);
}

// ───────────── Bóveda ─────────────
export interface VaultVer { ver: number; rev: string; at: number; by: string; comment: string; kind: string; name: string; data: string }
export interface VaultEntry { key: string; state: 'in' | 'out'; by?: string; at?: number; versions: VaultVer[] }
export const useVault = create<{ entry: VaultEntry | null; key: string }>(() => ({ entry: null, key: '' }));
const keyOf = (id: string) => { const e = S().docs.find((d) => d.id === id); return e ? `vault:${e.path ?? e.fileName}` : ''; };
export const nextRev = (r: string) => { if (!r || r === '-') return 'A'; const c = r.toUpperCase(); if (/^[A-Y]$/.test(c)) return String.fromCharCode(c.charCodeAt(0) + 1); if (/^\d+$/.test(c)) return String(Number(c) + 1); return c + '1'; };
async function refresh() {
  const s = S(), key = keyOf(s.active);
  const entry = key ? ((await kvGet<VaultEntry>(key)) ?? null) : null;
  vaultLocked.clear(); if (entry?.state === 'in') vaultLocked.add(s.active);
  useVault.setState({ entry, key });
}
let started = false;
export function startVault() {
  if (started) return; started = true;
  let last = '';
  useStore.subscribe((s) => { const k = `${s.active}|${s.docs.find((d) => d.id === s.active)?.path ?? s.fileName}`; if (k !== last) { last = k; void refresh(); } });
  void refresh();
}
const revOfDoc = (): string => { const s = S(); const d = s.docData(s.active) as { iProperties?: { revision?: string } } | null; return d?.iProperties?.revision ?? ''; };
export async function checkIn(comment: string, newRev: boolean) {
  const s = S(), key = keyOf(s.active); if (!key) return;
  const e: VaultEntry = (await kvGet<VaultEntry>(key)) ?? { key, state: 'out', versions: [] };
  let rev = revOfDoc() || 'A';
  if (newRev && e.versions.length) {
    rev = nextRev(e.versions[e.versions.length - 1].rev);
    const setRev = (d: { iProperties?: { revision?: string } }) => { if (d.iProperties) d.iProperties.revision = rev; };
    vaultLocked.delete(s.active);
    if (s.kind === 'part') s.commit(setRev as (d: PartDoc) => void); else if (s.kind === 'assembly') s.commitAsm(setRev as (d: AsmDoc) => void); else s.commitDrw(setRev as (d: DrawingDoc) => void);
  }
  const data = serializeDoc(s.active), ent = s.docs.find((d) => d.id === s.active)!;
  const v: VaultVer = { ver: (e.versions[e.versions.length - 1]?.ver ?? 0) + 1, rev, at: Date.now(), by: s.settings.userName || 'usuario', comment, kind: ent.kind, name: ent.fileName, data };
  e.versions.push(v); e.state = 'in'; e.by = undefined; e.at = v.at;
  await kvSet(key, e);
  if (s.folder.state === 'granted') { try { await writeInFolder(`_Boveda/${base(ent.path ?? ent.fileName)}.v${String(v.ver).padStart(3, '0')}${EXT[ent.kind]}`, data, 'application/json'); } catch { /* */ } }
  await refresh();
  s.notify(`Check-in: ${ent.fileName} rev. ${rev}, versión ${v.ver}. Queda protegido (solo lectura)`);
}
export async function checkOut() {
  const s = S(), key = keyOf(s.active); const e = await kvGet<VaultEntry>(key); if (!e) return;
  if (e.state === 'out' && e.by && e.by !== (s.settings.userName || 'usuario')) { if (!(await s.ask(`Retirado por ${e.by}. ¿Retirarlo igualmente?`, 'Retirar'))) return; }
  e.state = 'out'; e.by = s.settings.userName || 'usuario'; e.at = Date.now(); await kvSet(key, e); await refresh();
  s.notify('Check-out: ya puedes modificar el documento');
}
export async function undoCheckOut() {
  const s = S(), key = keyOf(s.active); const e = await kvGet<VaultEntry>(key); const last = e?.versions[e.versions.length - 1]; if (!e || !last) return;
  if (!(await s.ask('Se descartan los cambios desde el último check-in y el documento vuelve a quedar protegido. ¿Continuar?', 'Descartar'))) return;
  const id = s.active;
  await openVersion(last, true);
  s.closeDocument(id);
  e.state = 'in'; e.by = undefined; await kvSet(key, e); await refresh();
}
export async function openVersion(v: VaultVer, asCurrent = false) {
  const name = asCurrent ? v.name : `${base(v.name)} (v${v.ver} rev ${v.rev})${EXT[v.kind]}`;
  await openFile(new File([v.data], name, { type: 'application/json' }));
}
export async function removeFromVault() {
  const s = S(), key = keyOf(s.active); if (!key) return;
  if (!(await s.ask('Se borra el historial de versiones de este documento en la bóveda de este navegador. ¿Continuar?', 'Borrar'))) return;
  const { kvDel } = await import('../core/persist'); await kvDel(key); await refresh();
}

// ───────────── Visor 3D (HTML) y ficha PDF ─────────────
const b64 = (u8: Uint8Array) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export async function export3DHtml() {
  const s = S(); if (s.kind === 'drawing') return s.notify('Abre una pieza o un ensamblaje', 'error');
  const { parseSTL, toGLB } = await import('../core/meshexport');
  const m = parseSTL(await cad.exportSTL(s.kind === 'assembly' ? 'asm' : 'part'));
  const name = base(s.fileName), glb = b64(toGLB(m, name));
  const d = s.docData(s.active) as { iProperties?: Record<string, string> } | null, ip = d?.iProperties ?? {};
  const props = s.kind === 'part' ? s.result?.props : null;
  const info = [ip.partNumber, ip.description, ip.material ? `Material: ${ip.material}` : '', ip.revision ? `Rev. ${ip.revision}` : '', props ? `Volumen ${(props.volume / 1000).toFixed(1)} cm³` : ''].filter(Boolean).map((x) => esc(String(x))).join(' · ');
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(name)} · visor 3D</title>
<style>html,body{margin:0;height:100%;font:13px system-ui,sans-serif;background:#eef1f5;color:#223}#v{position:fixed;inset:0}#bar{position:fixed;left:8px;top:8px;right:8px;display:flex;gap:6px;flex-wrap:wrap;align-items:center;background:#fffd;border:1px solid #ccd3dd;border-radius:6px;padding:6px 8px}
button{font:inherit;border:1px solid #b8c2cf;background:#fff;border-radius:4px;padding:3px 8px;cursor:pointer}button.on{background:#2f6fe0;color:#fff;border-color:#2f6fe0}#t{font-weight:600;margin-right:6px}#i{color:#556;flex-basis:100%}#hint{position:fixed;bottom:8px;left:8px;color:#667;font-size:12px}</style>
<script type="importmap">{"imports":{"three":"https://unpkg.com/three@0.170.0/build/three.module.js","three/addons/":"https://unpkg.com/three@0.170.0/examples/jsm/"}}</script></head>
<body><div id="v"></div><div id="bar"><span id="t">${esc(name)}</span><button data-v="iso">Isométrica</button><button data-v="front">Alzado</button><button data-v="top">Planta</button><button data-v="right">Perfil</button><button id="w">Alámbrico</button>
<label>Sección <input id="sec" type="range" min="0" max="100" value="100"></label><button id="m">Medir</button><span id="mm"></span><div id="i">${info}</div></div><div id="hint">Ratón: girar (izq.), desplazar (der.), zoom (rueda) · Generado con INV3D</div>
<script type="module">
import * as THREE from 'three';import {OrbitControls} from 'three/addons/controls/OrbitControls.js';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const el=document.getElementById('v'),r=new THREE.WebGLRenderer({antialias:true});r.setPixelRatio(devicePixelRatio);el.appendChild(r.domElement);r.localClippingEnabled=true;
const sc=new THREE.Scene();sc.background=new THREE.Color('#eef1f5');sc.add(new THREE.HemisphereLight('#fff','#889',1.2));const dl=new THREE.DirectionalLight('#fff',1.6);sc.add(dl);
const cam=new THREE.PerspectiveCamera(35,1,1,1e7);cam.up.set(0,0,1);const oc=new OrbitControls(cam,r.domElement);
const clip=new THREE.Plane(new THREE.Vector3(0,0,-1),0);let box=new THREE.Box3(),grp;
const bin=Uint8Array.from(atob('${glb}'),c=>c.charCodeAt(0));
new GLTFLoader().parse(bin.buffer,'',g=>{grp=g.scene;grp.traverse(o=>{if(o.isMesh){o.material.side=THREE.DoubleSide;o.material.clippingPlanes=[clip];o.material.metalness=.1;o.material.roughness=.6;const e=new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry,25),new THREE.LineBasicMaterial({color:'#334',clippingPlanes:[clip]}));o.add(e);}});grp.rotation.x=Math.PI/2;sc.add(grp);grp.updateMatrixWorld(true);box.setFromObject(grp);view('iso');sec();});
const V={iso:[1,-1,.8],front:[0,-1,0],top:[0,0,1],right:[1,0,0]};
function view(n){const c=box.getCenter(new THREE.Vector3()),d=box.getSize(new THREE.Vector3()).length()||100,v=new THREE.Vector3(...V[n]).normalize();cam.position.copy(c).addScaledVector(v,d*1.6);cam.up.set(0,n==='top'?1:0,n==='top'?0:1);oc.target.copy(c);cam.near=d/1000;cam.far=d*100;cam.updateProjectionMatrix();oc.update();}
function sec(){const t=+document.getElementById('sec').value/100;clip.constant=box.min.z+(box.max.z-box.min.z)*t+1e-6;}
document.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>view(b.dataset.v));document.getElementById('sec').oninput=sec;
document.getElementById('w').onclick=e=>{e.target.classList.toggle('on');grp?.traverse(o=>{if(o.isMesh)o.material.wireframe=e.target.classList.contains('on')})};
let meas=false,pts=[];const mb=document.getElementById('m'),mm=document.getElementById('mm'),ray=new THREE.Raycaster();mb.onclick=()=>{meas=!meas;pts=[];mb.classList.toggle('on',meas);mm.textContent=meas?'clic en dos puntos':''};
r.domElement.addEventListener('click',e=>{if(!meas||!grp)return;const b=r.domElement.getBoundingClientRect();ray.setFromCamera({x:(e.clientX-b.left)/b.width*2-1,y:-(e.clientY-b.top)/b.height*2+1},cam);const h=ray.intersectObject(grp,true).find(x=>x.object.isMesh);if(!h)return;pts.push(h.point.clone());if(pts.length===2){const d=pts[0].distanceTo(pts[1]);mm.textContent='Distancia '+d.toFixed(2).replace('.',',')+' mm';pts=[];}else mm.textContent='segundo punto';});
function size(){r.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();}addEventListener('resize',size);size();
(function loop(){requestAnimationFrame(loop);dl.position.copy(cam.position);r.render(sc,cam);})();
</script></body></html>`;
  download(html, `${name}-3D.html`, 'text/html');
  s.notify('Visor 3D exportado: se abre con cualquier navegador (necesita internet para cargar el visor)');
}
/** Ficha PDF: 4 vistas del modelo, eProperties y (ensamblaje) lista de piezas */
export async function export3DPdf() {
  const s = S(); if (s.kind === 'drawing') return s.notify('Abre una pieza o un ensamblaje', 'error');
  const V = (window as unknown as { __v3d?: View3D }).__v3d; if (!V) return;
  const { jsPDF } = await import('jspdf');
  V.saveCamera();
  const shots: string[] = [];
  for (const v of ['iso', 'front', 'top', 'right']) { V.setView(v); V.renderer.render(V.scene, V.camera); const src = V.renderer.domElement, cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height; const cx = cv.getContext('2d')!; cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(src, 0, 0); shots.push(cv.toDataURL('image/jpeg', 0.9)); }
  V.setView('restore');
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const d = s.docData(s.active) as { iProperties?: Record<string, string> } | null, ip = d?.iProperties ?? {};
  const cw = V.renderer.domElement.width, ch = V.renderer.domElement.height, ar = ch / cw;
  pdf.setFontSize(14); pdf.text(`${ip.partNumber || base(s.fileName)}${ip.description ? ' · ' + ip.description : ''}`, 10, 12);
  pdf.setFontSize(9); pdf.text(`${s.fileName} · Rev. ${ip.revision || '—'} · ${ip.material || ''} · ${new Date().toLocaleDateString('es-ES')}`, 10, 18);
  const W = 132, H = Math.min(s.kind === 'assembly' ? 70 : 80, W * ar), labs = ['Isométrica', 'Alzado', 'Planta', 'Perfil'];
  shots.forEach((u, i) => { const x = 10 + (i % 2) * (W + 6), y = 24 + Math.floor(i / 2) * (H + 10); pdf.addImage(u, 'JPEG', x, y, W, H); pdf.rect(x, y, W, H); pdf.text(labs[i], x + 2, y + H + 5); });
  let y = 24 + 2 * (H + 10) + 4;
  if (s.kind === 'assembly') {
    const cnt = new Map<string, number>(); for (const o of s.asm.occurrences) if (!o.suppressed && o.tag !== 'insulation') cnt.set(o.part, (cnt.get(o.part) ?? 0) + 1);
    pdf.setFontSize(10); pdf.text('Lista de piezas', 10, y); y += 5; pdf.setFontSize(8.5);
    for (const [pid, n] of cnt) { if (y > 200) { pdf.addPage(); y = 15; } const pd = s.docData(pid) as PartDoc | null; pdf.text(`${n} ×  ${pd?.iProperties.partNumber ?? s.docs.find((x) => x.id === pid)?.fileName ?? pid}  ${pd?.iProperties.description ?? ''}  ${pd?.iProperties.material ?? ''}`, 12, y); y += 4.5; }
  } else if (s.result?.props) {
    const p = s.result.props; pdf.setFontSize(9);
    pdf.text(`Volumen ${(p.volume / 1000).toFixed(2)} cm³ · Área ${(p.area / 100).toFixed(1)} cm² · CdG (${p.cog.map((x) => x.toFixed(1)).join('; ')}) mm`, 10, y);
  }
  download(pdf.output('arraybuffer'), `${base(s.fileName)}-ficha3D.pdf`, 'application/pdf');
}
