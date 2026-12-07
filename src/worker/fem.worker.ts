// Análisis estático lineal de piezas por elementos finitos: la pieza se voxeliza en hexaedros de 8 nudos
// (todos iguales: una sola matriz de rigidez) y se resuelve K·u = f con gradiente conjugado precondicionado (Jacobi)
// sin ensamblar la matriz. Unidades: mm, N, MPa.
export interface FemIn {
  vertices: Float32Array; normals: Float32Array; triangles: Uint32Array; faceGroups: { start: number; count: number }[];
  h: number; E: number; nu: number;
  fixed: number[];
  loads: { faces: number[]; F?: [number, number, number]; p?: number }[];
  /** Generador de formas (optimización topológica SIMP): fracción de masa a conservar e iteraciones */
  topo?: { frac: number; iters: number };
  /** Ensamblaje: cuerpos (rango de triángulos, módulo E y densidad); los vóxeles de cuerpos que se tocan comparten nudos (contacto unido) */
  bodies?: { start: number; count: number; E: number; rho?: number }[];
  /** Análisis modal: número de modos y densidad (kg/m³) */
  modal?: { n: number; rho: number };
}
export interface FemMode { f: number; vec: Float32Array; mag: Float32Array; mass: number }
export interface FemOut { modes?: FemMode[]; kept?: number; vmVert: Float32Array; dispVert: Float32Array; vmMax: number; dispMax: number; nVox: number; nDof: number; iters: number; ms: number; error?: string; vertices?: Float32Array; normals?: Float32Array; triangles?: Uint32Array }

function hexKe(h: number, E: number, nu: number) {
  const D = (() => { const c = E / ((1 + nu) * (1 - 2 * nu)); const d = new Float64Array(36); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) d[i * 6 + j] = c * (i === j ? 1 - nu : nu); for (let i = 3; i < 6; i++) d[i * 6 + i] = c * (1 - 2 * nu) / 2; return d; })();
  const nodes = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]];
  const Bat = (xi: number, et: number, ze: number) => {
    const B = new Float64Array(6 * 24), J = h / 2;
    for (let a = 0; a < 8; a++) {
      const [xa, ya, za] = nodes[a];
      const dx = (xa * (1 + ya * et) * (1 + za * ze)) / 8 / J, dy = (ya * (1 + xa * xi) * (1 + za * ze)) / 8 / J, dz = (za * (1 + xa * xi) * (1 + ya * et)) / 8 / J;
      const c = a * 3;
      B[0 * 24 + c] = dx; B[1 * 24 + c + 1] = dy; B[2 * 24 + c + 2] = dz;
      B[3 * 24 + c] = dy; B[3 * 24 + c + 1] = dx;
      B[4 * 24 + c + 1] = dz; B[4 * 24 + c + 2] = dy;
      B[5 * 24 + c] = dz; B[5 * 24 + c + 2] = dx;
    }
    return B;
  };
  const K = new Float64Array(576), g = 1 / Math.sqrt(3), detJ = (h / 2) ** 3;
  for (const xi of [-g, g]) for (const et of [-g, g]) for (const ze of [-g, g]) {
    const B = Bat(xi, et, ze);
    const DB = new Float64Array(6 * 24);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 24; j++) { let s = 0; for (let k = 0; k < 6; k++) s += D[i * 6 + k] * B[k * 24 + j]; DB[i * 24 + j] = s; }
    for (let i = 0; i < 24; i++) for (let j = 0; j < 24; j++) { let s = 0; for (let k = 0; k < 6; k++) s += B[k * 24 + i] * DB[k * 24 + j]; K[i * 24 + j] += s * detJ; }
  }
  return { K, D, Bc: Bat(0, 0, 0), Bat };
}

function run(inp: FemIn): FemOut {
  const t0 = performance.now();
  const V = inp.vertices, T = inp.triangles, h = inp.h;
  let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < V.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], V[i + k]); mx[k] = Math.max(mx[k], V[i + k]); }
  mn = mn.map((x) => x - h * 1e-3); mx = mx.map((x) => x + h * 1e-3);
  const nx = Math.max(1, Math.ceil((mx[0] - mn[0]) / h)), ny = Math.max(1, Math.ceil((mx[1] - mn[1]) / h)), nz = Math.max(1, Math.ceil((mx[2] - mn[2]) / h));
  // ---- voxelizado por rayos según Z (paridad) ----
  const bins: number[][] = Array.from({ length: nx * ny }, () => []);
  for (let t = 0; t < T.length; t += 3) {
    const a = T[t] * 3, b = T[t + 1] * 3, c = T[t + 2] * 3;
    const x0 = Math.min(V[a], V[b], V[c]), x1 = Math.max(V[a], V[b], V[c]), y0 = Math.min(V[a + 1], V[b + 1], V[c + 1]), y1 = Math.max(V[a + 1], V[b + 1], V[c + 1]);
    const i0 = Math.max(0, Math.floor((x0 - mn[0]) / h - 0.5)), i1 = Math.min(nx - 1, Math.ceil((x1 - mn[0]) / h - 0.5));
    const j0 = Math.max(0, Math.floor((y0 - mn[1]) / h - 0.5)), j1 = Math.min(ny - 1, Math.ceil((y1 - mn[1]) / h - 0.5));
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) bins[i * ny + j].push(t);
  }
  const occ = new Uint8Array(nx * ny * nz);
  const owner = new Int16Array(nx * ny * nz);
  const vid = (i: number, j: number, k: number) => (i * ny + j) * nz + k;
  const bodies = inp.bodies?.length ? inp.bodies : [{ start: 0, count: T.length, E: inp.E, rho: inp.modal?.rho }];
  const bodyOfTri = (t: number) => { for (let b = 0; b < bodies.length; b++) if (t >= bodies[b].start && t < bodies[b].start + bodies[b].count) return b; return 0; };
  const triBody = new Int16Array(T.length / 3); for (let t = 0; t < T.length; t += 3) triBody[t / 3] = bodyOfTri(t);
  for (let bi = 0; bi < bodies.length; bi++) for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const px = mn[0] + (i + 0.5) * h + 1e-4, py = mn[1] + (j + 0.5) * h + 1.3e-4;
    const zs: number[] = [];
    for (const t of bins[i * ny + j]) {
      if (triBody[t / 3] !== bi) continue;
      const a = T[t] * 3, b = T[t + 1] * 3, c = T[t + 2] * 3;
      const ax = V[a], ay = V[a + 1], bx = V[b], by = V[b + 1], cx = V[c], cy = V[c + 1];
      const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(d) < 1e-12) continue;
      const l1 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / d, l2 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / d, l3 = 1 - l1 - l2;
      if (l1 < 0 || l2 < 0 || l3 < 0) continue;
      zs.push(l1 * V[a + 2] + l2 * V[b + 2] + l3 * V[c + 2]);
    }
    zs.sort((p, q) => p - q);
    for (let s = 0; s + 1 < zs.length; s += 2) {
      const k0 = Math.max(0, Math.ceil((zs[s] - mn[2]) / h - 0.5)), k1 = Math.min(nz - 1, Math.floor((zs[s + 1] - mn[2]) / h - 0.5));
      for (let k = k0; k <= k1; k++) { occ[vid(i, j, k)] = 1; owner[vid(i, j, k)] = bi; }
    }
  }
  // ---- nudos ----
  const NX = nx + 1, NY = ny + 1, NZ = nz + 1;
  const nodeId = new Int32Array(NX * NY * NZ).fill(-1);
  const nid = (i: number, j: number, k: number) => (i * NY + j) * NZ + k;
  const vox: number[] = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) if (occ[vid(i, j, k)]) vox.push(i, j, k);
  const nVox = vox.length / 3;
  if (!nVox) return { vmVert: new Float32Array(), dispVert: new Float32Array(), vmMax: 0, dispMax: 0, nVox: 0, nDof: 0, iters: 0, ms: 0, error: 'No se pudo voxelizar la pieza (¿sólido cerrado?)' };
  let nn = 0;
  const OFF = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
  const conn = new Int32Array(nVox * 8);
  for (let e = 0; e < nVox; e++) for (let a = 0; a < 8; a++) {
    const g = nid(vox[e * 3] + OFF[a][0], vox[e * 3 + 1] + OFF[a][1], vox[e * 3 + 2] + OFF[a][2]);
    if (nodeId[g] < 0) nodeId[g] = nn++;
    conn[e * 8 + a] = nodeId[g];
  }
  const nDof = nn * 3;
  const E0 = inp.E;
  const { K, D, Bc, Bat } = hexKe(h, E0, inp.nu);
  // escala de rigidez por vóxel (material de cada cuerpo del ensamblaje)
  const Es = new Float64Array(nVox).fill(1);
  if (bodies.length > 1) for (let e = 0; e < nVox; e++) Es[e] = bodies[owner[vid(vox[e * 3], vox[e * 3 + 1], vox[e * 3 + 2])]].E / E0;
  // ---- condiciones de contorno: muestreo de las caras elegidas ----
  const nodesOnFaces = (faces: number[]) => {
    const set = new Map<number, number>(); // nudo → área asociada
    for (const fi of faces) {
      const g = inp.faceGroups[fi]; if (!g) continue;
      for (let t = g.start; t < g.start + g.count; t += 3) {
        const a = T[t] * 3, b = T[t + 1] * 3, c = T[t + 2] * 3;
        const e1 = [V[b] - V[a], V[b + 1] - V[a + 1], V[b + 2] - V[a + 2]], e2 = [V[c] - V[a], V[c + 1] - V[a + 1], V[c + 2] - V[a + 2]];
        const area = 0.5 * Math.hypot(e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]);
        const ns = Math.max(1, Math.ceil(Math.max(Math.hypot(...e1), Math.hypot(...e2)) / (h * 0.5)));
        let cnt = 0; const hits: number[] = [];
        for (let u = 0; u <= ns; u++) for (let w = 0; w <= ns - u; w++) {
          const p = [V[a] + (e1[0] * u + e2[0] * w) / ns, V[a + 1] + (e1[1] * u + e2[1] * w) / ns, V[a + 2] + (e1[2] * u + e2[2] * w) / ns];
          const gi = Math.round((p[0] - mn[0]) / h), gj = Math.round((p[1] - mn[1]) / h), gk = Math.round((p[2] - mn[2]) / h);
          let best = -1, bd = Infinity;
          for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) for (let dk = -1; dk <= 1; dk++) {
            const ii = gi + di, jj = gj + dj, kk = gk + dk; if (ii < 0 || jj < 0 || kk < 0 || ii >= NX || jj >= NY || kk >= NZ) continue;
            const id = nodeId[nid(ii, jj, kk)]; if (id < 0) continue;
            const d = (mn[0] + ii * h - p[0]) ** 2 + (mn[1] + jj * h - p[1]) ** 2 + (mn[2] + kk * h - p[2]) ** 2;
            if (d < bd) { bd = d; best = id; }
          }
          if (best >= 0 && bd < (1.2 * h) ** 2) { hits.push(best); cnt++; }
        }
        for (const id of hits) set.set(id, (set.get(id) ?? 0) + area / Math.max(cnt, 1));
      }
    }
    return set;
  };
  const fixed = new Uint8Array(nDof);
  const fx = nodesOnFaces(inp.fixed);
  if (!fx.size) return { vmVert: new Float32Array(), dispVert: new Float32Array(), vmMax: 0, dispMax: 0, nVox, nDof, iters: 0, ms: 0, error: 'Elige al menos una cara fija' };
  for (const id of fx.keys()) { fixed[id * 3] = 1; fixed[id * 3 + 1] = 1; fixed[id * 3 + 2] = 1; }
  const f = new Float64Array(nDof);
  for (const L of inp.loads) {
    const ns = nodesOnFaces(L.faces), tot = [...ns.values()].reduce((a, b) => a + b, 0) || 1;
    let Fv: number[] = L.F ?? [0, 0, 0];
    if (L.p) {
      // presión: fuerza = p·área según la normal media de las caras (hacia dentro)
      let nxs = 0, nys = 0, nzs = 0, A = 0;
      for (const fi of L.faces) { const g = inp.faceGroups[fi]; if (!g) continue; for (let t = g.start; t < g.start + g.count; t += 3) { const a = T[t] * 3, b = T[t + 1] * 3, c = T[t + 2] * 3; const e1 = [V[b] - V[a], V[b + 1] - V[a + 1], V[b + 2] - V[a + 2]], e2 = [V[c] - V[a], V[c + 1] - V[a + 1], V[c + 2] - V[a + 2]]; const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; nxs += n[0] / 2; nys += n[1] / 2; nzs += n[2] / 2; A += Math.hypot(...n) / 2; } }
      const l = Math.hypot(nxs, nys, nzs) || 1; Fv = [-(nxs / l) * L.p * A, -(nys / l) * L.p * A, -(nzs / l) * L.p * A];
    }
    for (const [id, w] of ns) for (let d = 0; d < 3; d++) f[id * 3 + d] += (Fv[d] * w) / tot;
  }
  for (let i = 0; i < nDof; i++) if (fixed[i]) f[i] = 0;
  if (inp.modal) return modal(inp, { nVox, nn, nDof, conn, vox, K, Es, fixed, owner, bodies, vid, nx, ny, nz, mn, h, Bat, t0, V, T });
  if (inp.topo) return topo(inp, { nVox, nn, nDof, conn, vox, K, fixed, f, nx, ny, nz, NX: nx + 1, NY: ny + 1, NZ: nz + 1, mn, h, fxNodes: [...fx.keys()], loadNodes: inp.loads.flatMap((L) => [...nodesOnFaces(L.faces).keys()]), t0 });
  // ---- K·u sin ensamblar ----
  const Ku = (u: Float64Array, out: Float64Array) => {
    out.fill(0);
    const ue = new Float64Array(24);
    for (let e = 0; e < nVox; e++) {
      const es = Es[e];
      for (let a = 0; a < 8; a++) { const n = conn[e * 8 + a] * 3; ue[a * 3] = u[n]; ue[a * 3 + 1] = u[n + 1]; ue[a * 3 + 2] = u[n + 2]; }
      for (let i = 0; i < 24; i++) {
        let s = 0; const r = i * 24;
        for (let j = 0; j < 24; j++) s += K[r + j] * ue[j];
        out[conn[e * 8 + ((i / 3) | 0)] * 3 + (i % 3)] += s * es;
      }
    }
    for (let i = 0; i < nDof; i++) if (fixed[i]) out[i] = u[i];
  };
  const diag = new Float64Array(nDof);
  for (let e = 0; e < nVox; e++) for (let i = 0; i < 24; i++) diag[conn[e * 8 + ((i / 3) | 0)] * 3 + (i % 3)] += K[i * 24 + i] * Es[e];
  for (let i = 0; i < nDof; i++) if (fixed[i] || !diag[i]) diag[i] = 1;
  const u = new Float64Array(nDof), r = Float64Array.from(f), z = new Float64Array(nDof), p = new Float64Array(nDof), Ap = new Float64Array(nDof);
  for (let i = 0; i < nDof; i++) { z[i] = r[i] / diag[i]; p[i] = z[i]; }
  let rz = 0; for (let i = 0; i < nDof; i++) rz += r[i] * z[i];
  const f2 = Math.sqrt(f.reduce((a, b) => a + b * b, 0)) || 1;
  let it = 0;
  for (; it < 6000; it++) {
    Ku(p, Ap);
    let pAp = 0; for (let i = 0; i < nDof; i++) pAp += p[i] * Ap[i];
    const al = rz / pAp;
    let rr = 0;
    for (let i = 0; i < nDof; i++) { u[i] += al * p[i]; r[i] -= al * Ap[i]; rr += r[i] * r[i]; }
    if (Math.sqrt(rr) / f2 < 1e-6) break;
    let rz2 = 0; for (let i = 0; i < nDof; i++) { z[i] = r[i] / diag[i]; rz2 += r[i] * z[i]; }
    const be = rz2 / rz; rz = rz2;
    for (let i = 0; i < nDof; i++) p[i] = z[i] + be * p[i];
    if (it % 50 === 0) (self as unknown as Worker).postMessage({ progress: it });
  }
  // ---- tensiones en el centro de cada vóxel ----
  const vmVox = new Float32Array(nVox);
  const ue = new Float64Array(24), eps = new Float64Array(6);
  let vmMax = 0;
  for (let e = 0; e < nVox; e++) {
    for (let a = 0; a < 8; a++) { const n = conn[e * 8 + a] * 3; ue[a * 3] = u[n]; ue[a * 3 + 1] = u[n + 1]; ue[a * 3 + 2] = u[n + 2]; }
    for (let i = 0; i < 6; i++) { let s = 0; for (let j = 0; j < 24; j++) s += Bc[i * 24 + j] * ue[j]; eps[i] = s; }
    const sg = [0, 0, 0, 0, 0, 0]; for (let i = 0; i < 6; i++) { let s = 0; for (let k = 0; k < 6; k++) s += D[i * 6 + k] * eps[k]; sg[i] = s * Es[e]; }
    const vm = Math.sqrt(0.5 * ((sg[0] - sg[1]) ** 2 + (sg[1] - sg[2]) ** 2 + (sg[2] - sg[0]) ** 2) + 3 * (sg[3] ** 2 + sg[4] ** 2 + sg[5] ** 2));
    vmVox[e] = vm;
  }
  // ---- malla de presentación: triángulos de la pieza subdivididos a ~h/2 y valores en cada vértice ----
  const voxIdx = new Int32Array(nx * ny * nz).fill(-1);
  for (let e = 0; e < nVox; e++) voxIdx[vid(vox[e * 3], vox[e * 3 + 1], vox[e * 3 + 2])] = e;
  let dispMax = 0;
  for (let n = 0; n < nn; n++) dispMax = Math.max(dispMax, Math.hypot(u[n * 3], u[n * 3 + 1], u[n * 3 + 2]));
  const NR = inp.normals;
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  const nTri = T.length / 3;
  let budget = 600000; // vértices máx. de la malla de presentación
  const target = h * 0.5;
  for (let t = 0; t < T.length; t += 3) {
    const a = T[t] * 3, b = T[t + 1] * 3, c = T[t + 2] * 3;
    const L = Math.max(Math.hypot(V[b] - V[a], V[b + 1] - V[a + 1], V[b + 2] - V[a + 2]), Math.hypot(V[c] - V[a], V[c + 1] - V[a + 1], V[c + 2] - V[a + 2]), Math.hypot(V[c] - V[b], V[c + 1] - V[b + 1], V[c + 2] - V[b + 2]));
    const left = nTri - t / 3;
    let n = Math.max(1, Math.ceil(L / target));
    while (n > 1 && ((n + 1) * (n + 2)) / 2 > budget / left) n--;
    const base = pos.length / 3;
    const row: number[] = [];
    let k = 0;
    for (let i = 0; i <= n; i++) { row.push(k); for (let j = 0; j <= n - i; j++) {
      const wb = i / n, wc = j / n, wa = 1 - wb - wc;
      for (let d = 0; d < 3; d++) { pos.push(wa * V[a + d] + wb * V[b + d] + wc * V[c + d]); nor.push(wa * NR[a + d] + wb * NR[b + d] + wc * NR[c + d]); }
      k++;
    } }
    for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) {
      const p0 = base + row[i] + j, p1 = base + row[i + 1] + j, p2 = base + row[i] + j + 1;
      idx.push(p0, p1, p2);
      if (j < n - i - 1) { const p3 = base + row[i + 1] + j + 1; idx.push(p2, p1, p3); }
    }
    budget -= k;
  }
  const nv = pos.length / 3, vmVert = new Float32Array(nv), dispVert = new Float32Array(nv);
  const Nsh = (xi: number, et: number, ze: number) => [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]].map(([x, y, z]) => ((1 + x * xi) * (1 + y * et) * (1 + z * ze)) / 8);
  for (let v = 0; v < nv; v++) {
    const X = pos[v * 3], Y = pos[v * 3 + 1], Z = pos[v * 3 + 2];
    const fi = (X - mn[0]) / h, fj = (Y - mn[1]) / h, fk = (Z - mn[2]) / h;
    const ci = Math.min(nx - 1, Math.max(0, Math.floor(fi))), cj = Math.min(ny - 1, Math.max(0, Math.floor(fj))), ck = Math.min(nz - 1, Math.max(0, Math.floor(fk)));
    let e = voxIdx[vid(ci, cj, ck)];
    if (e < 0) { let bd = Infinity; for (let di = -2; di <= 2; di++) for (let dj = -2; dj <= 2; dj++) for (let dk = -2; dk <= 2; dk++) {
      const ii = ci + di, jj = cj + dj, kk = ck + dk; if (ii < 0 || jj < 0 || kk < 0 || ii >= nx || jj >= ny || kk >= nz) continue;
      const q = voxIdx[vid(ii, jj, kk)]; if (q < 0) continue;
      const d = (ii + 0.5 - fi) ** 2 + (jj + 0.5 - fj) ** 2 + (kk + 0.5 - fk) ** 2; if (d < bd) { bd = d; e = q; }
    } }
    if (e < 0) continue;
    const cl = (x: number) => Math.max(-1, Math.min(1, x));
    const xi = cl((fi - vox[e * 3]) * 2 - 1), et = cl((fj - vox[e * 3 + 1]) * 2 - 1), ze = cl((fk - vox[e * 3 + 2]) * 2 - 1);
    for (let a = 0; a < 8; a++) { const n = conn[e * 8 + a] * 3; ue[a * 3] = u[n]; ue[a * 3 + 1] = u[n + 1]; ue[a * 3 + 2] = u[n + 2]; }
    const B = Bat(xi, et, ze);
    for (let i = 0; i < 6; i++) { let q = 0; for (let j = 0; j < 24; j++) q += B[i * 24 + j] * ue[j]; eps[i] = q; }
    const sg = [0, 0, 0, 0, 0, 0]; for (let i = 0; i < 6; i++) { let q = 0; for (let k = 0; k < 6; k++) q += D[i * 6 + k] * eps[k]; sg[i] = q * Es[e]; }
    vmVert[v] = Math.sqrt(0.5 * ((sg[0] - sg[1]) ** 2 + (sg[1] - sg[2]) ** 2 + (sg[2] - sg[0]) ** 2) + 3 * (sg[3] ** 2 + sg[4] ** 2 + sg[5] ** 2));
    const N = Nsh(xi, et, ze); let ux = 0, uy = 0, uz = 0;
    for (let a = 0; a < 8; a++) { ux += N[a] * ue[a * 3]; uy += N[a] * ue[a * 3 + 1]; uz += N[a] * ue[a * 3 + 2]; }
    dispVert[v] = Math.hypot(ux, uy, uz);
  }
  // máximo robusto en superficie: percentil 99,5 de los vértices (la malla es uniforme, ~h/2)
  { const sv = Float32Array.from(vmVert).sort(); vmMax = sv[Math.min(sv.length - 1, Math.floor(sv.length * 0.995))]; }
  return { vmVert, dispVert, vmMax, dispMax, nVox, nDof, iters: it, ms: performance.now() - t0, vertices: new Float32Array(pos), normals: new Float32Array(nor), triangles: new Uint32Array(idx) };
}

/** Malla de presentación: triángulos subdivididos a ~h/2 y, para cada vértice, su vóxel y coordenadas locales */
function presentation(V: Float32Array, NR: Float32Array, T: Uint32Array, h: number, mn: number[], nx: number, ny: number, nz: number, vox: number[], voxIdx: Int32Array, vid: (i: number, j: number, k: number) => number) {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  const nTri = T.length / 3; let budget = 400000; const target = h * 0.5;
  for (let t = 0; t < T.length; t += 3) {
    const a = T[t] * 3, b = T[t + 1] * 3, c = T[t + 2] * 3;
    const L = Math.max(Math.hypot(V[b] - V[a], V[b + 1] - V[a + 1], V[b + 2] - V[a + 2]), Math.hypot(V[c] - V[a], V[c + 1] - V[a + 1], V[c + 2] - V[a + 2]), Math.hypot(V[c] - V[b], V[c + 1] - V[b + 1], V[c + 2] - V[b + 2]));
    const left = nTri - t / 3; let n = Math.max(1, Math.ceil(L / target));
    while (n > 1 && ((n + 1) * (n + 2)) / 2 > budget / left) n--;
    const base = pos.length / 3, row: number[] = []; let k = 0;
    for (let i = 0; i <= n; i++) { row.push(k); for (let j = 0; j <= n - i; j++) { const wb = i / n, wc = j / n, wa = 1 - wb - wc; for (let d = 0; d < 3; d++) { pos.push(wa * V[a + d] + wb * V[b + d] + wc * V[c + d]); nor.push(wa * NR[a + d] + wb * NR[b + d] + wc * NR[c + d]); } k++; } }
    for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) { const p0 = base + row[i] + j, p1 = base + row[i + 1] + j, p2 = base + row[i] + j + 1; idx.push(p0, p1, p2); if (j < n - i - 1) idx.push(p2, p1, base + row[i + 1] + j + 1); }
    budget -= k;
  }
  const nv = pos.length / 3, ev = new Int32Array(nv).fill(-1), loc = new Float32Array(nv * 3);
  for (let v = 0; v < nv; v++) {
    const fi = (pos[v * 3] - mn[0]) / h, fj = (pos[v * 3 + 1] - mn[1]) / h, fk = (pos[v * 3 + 2] - mn[2]) / h;
    const ci = Math.min(nx - 1, Math.max(0, Math.floor(fi))), cj = Math.min(ny - 1, Math.max(0, Math.floor(fj))), ck = Math.min(nz - 1, Math.max(0, Math.floor(fk)));
    let e = voxIdx[vid(ci, cj, ck)];
    if (e < 0) { let bd = Infinity; for (let di = -2; di <= 2; di++) for (let dj = -2; dj <= 2; dj++) for (let dk = -2; dk <= 2; dk++) { const ii = ci + di, jj = cj + dj, kk = ck + dk; if (ii < 0 || jj < 0 || kk < 0 || ii >= nx || jj >= ny || kk >= nz) continue; const q = voxIdx[vid(ii, jj, kk)]; if (q < 0) continue; const d = (ii + 0.5 - fi) ** 2 + (jj + 0.5 - fj) ** 2 + (kk + 0.5 - fk) ** 2; if (d < bd) { bd = d; e = q; } } }
    if (e < 0) continue;
    const cl = (x: number) => Math.max(-1, Math.min(1, x));
    ev[v] = e; loc[v * 3] = cl((fi - vox[e * 3]) * 2 - 1); loc[v * 3 + 1] = cl((fj - vox[e * 3 + 1]) * 2 - 1); loc[v * 3 + 2] = cl((fk - vox[e * 3 + 2]) * 2 - 1);
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint32Array(idx), ev, loc };
}

/** Análisis modal: K·φ = ω²·M·φ (masa concentrada en los nudos) por iteración en subespacio con solución PCG */
function modal(inp: FemIn, g: { nVox: number; nn: number; nDof: number; conn: Int32Array; vox: number[]; K: Float64Array; Es: Float64Array; fixed: Uint8Array; owner: Int16Array; bodies: { E: number; rho?: number }[]; vid: (i: number, j: number, k: number) => number; nx: number; ny: number; nz: number; mn: number[]; h: number; Bat: unknown; t0: number; V: Float32Array; T: Uint32Array }): FemOut {
  const { nVox, nDof, conn, vox, K, Es, fixed, owner, bodies, vid, nx, ny, nz, mn, h } = g;
  const nM = Math.max(1, Math.min(12, inp.modal!.n)), q = Math.min(nM * 2, nM + 8);
  // masa concentrada (t): ρ (kg/m³) · 1e-12 → t/mm³
  const M = new Float64Array(nDof);
  for (let e = 0; e < nVox; e++) {
    const rho = (bodies[owner[vid(vox[e * 3], vox[e * 3 + 1], vox[e * 3 + 2])]]?.rho ?? inp.modal!.rho) * 1e-12, me = (rho * h * h * h) / 8;
    for (let a = 0; a < 8; a++) { const n = conn[e * 8 + a] * 3; M[n] += me; M[n + 1] += me; M[n + 2] += me; }
  }
  let mass = 0; for (let i = 0; i < nDof; i += 3) mass += M[i];
  for (let i = 0; i < nDof; i++) if (fixed[i]) M[i] = 0;
  const ue = new Float64Array(24);
  const Ku = (u: Float64Array, out: Float64Array) => {
    out.fill(0);
    for (let e = 0; e < nVox; e++) {
      const es = Es[e];
      for (let a = 0; a < 8; a++) { const n = conn[e * 8 + a] * 3; ue[a * 3] = u[n]; ue[a * 3 + 1] = u[n + 1]; ue[a * 3 + 2] = u[n + 2]; }
      for (let i = 0; i < 24; i++) { let s = 0; const r = i * 24; for (let j = 0; j < 24; j++) s += K[r + j] * ue[j]; out[conn[e * 8 + ((i / 3) | 0)] * 3 + (i % 3)] += s * es; }
    }
    for (let i = 0; i < nDof; i++) if (fixed[i]) out[i] = u[i];
  };
  const diag = new Float64Array(nDof);
  for (let e = 0; e < nVox; e++) for (let i = 0; i < 24; i++) diag[conn[e * 8 + ((i / 3) | 0)] * 3 + (i % 3)] += K[i * 24 + i] * Es[e];
  for (let i = 0; i < nDof; i++) if (fixed[i] || !diag[i]) diag[i] = 1;
  const r = new Float64Array(nDof), z = new Float64Array(nDof), p = new Float64Array(nDof), Ap = new Float64Array(nDof);
  let totIt = 0;
  const solve = (b: Float64Array, x: Float64Array, tol: number) => {
    Ku(x, Ap); for (let i = 0; i < nDof; i++) { r[i] = fixed[i] ? 0 : b[i] - Ap[i]; z[i] = r[i] / diag[i]; p[i] = z[i]; }
    let rz = 0; for (let i = 0; i < nDof; i++) rz += r[i] * z[i];
    const b2 = Math.sqrt(b.reduce((a2, v) => a2 + v * v, 0)) || 1;
    for (let it = 0; it < 4000; it++) {
      Ku(p, Ap); let pAp = 0; for (let i = 0; i < nDof; i++) pAp += p[i] * Ap[i]; if (!pAp) break;
      const al = rz / pAp; let rr = 0;
      for (let i = 0; i < nDof; i++) { x[i] += al * p[i]; r[i] -= al * Ap[i]; rr += r[i] * r[i]; }
      totIt++; if (Math.sqrt(rr) / b2 < tol) break;
      let rz2 = 0; for (let i = 0; i < nDof; i++) { z[i] = r[i] / diag[i]; rz2 += r[i] * z[i]; }
      const be = rz2 / rz; rz = rz2; for (let i = 0; i < nDof; i++) p[i] = z[i] + be * p[i];
    }
  };
  // arranque: vectores pseudoaleatorios (semilla fija) en los GDL libres
  let seed = 12345; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff - 0.5; };
  let X = Array.from({ length: q }, (_, k) => { const v = new Float64Array(nDof); for (let i = 0; i < nDof; i++) v[i] = fixed[i] ? 0 : k === 0 ? 1 : rnd(); return v; });
  const Z = Array.from({ length: q }, () => new Float64Array(nDof)), KZ = Array.from({ length: q }, () => new Float64Array(nDof));
  const Y = new Float64Array(nDof);
  let lam = new Float64Array(q), prev = new Float64Array(q).fill(Infinity);
  for (let iter = 0; iter < 20; iter++) {
    for (let k = 0; k < q; k++) { for (let i = 0; i < nDof; i++) Y[i] = M[i] * X[k][i]; solve(Y, Z[k], iter < 3 ? 1e-4 : 1e-6); }
    for (let k = 0; k < q; k++) Ku(Z[k], KZ[k]);
    const Kr = Array.from({ length: q }, () => new Float64Array(q)), Mr = Array.from({ length: q }, () => new Float64Array(q));
    for (let a = 0; a < q; a++) for (let b = a; b < q; b++) {
      let sk = 0, sm = 0; const za = Z[a], zb = Z[b], kb = KZ[b];
      for (let i = 0; i < nDof; i++) { if (fixed[i]) continue; sk += za[i] * kb[i]; sm += za[i] * M[i] * zb[i]; }
      Kr[a][b] = Kr[b][a] = sk; Mr[a][b] = Mr[b][a] = sm;
    }
    const { vals, vecs } = genEig(Kr, Mr);
    const order = [...vals.keys()].sort((a, b) => vals[a] - vals[b]);
    lam = Float64Array.from(order.map((i) => vals[i]));
    X = order.map((oi) => { const v = new Float64Array(nDof); for (let k = 0; k < q; k++) { const c = vecs[k][oi]; if (c) for (let i = 0; i < nDof; i++) v[i] += c * Z[k][i]; } return v; });
    for (let k = 0; k < q; k++) Z[k].set(X[k].map((x) => x / Math.max(1e-30, Math.sqrt(lam[k] > 0 ? lam[k] : 1))));
    (self as unknown as Worker).postMessage({ progress: iter + 1 });
    let conv = true; for (let k = 0; k < nM; k++) if (!(Math.abs(lam[k] - prev[k]) <= 1e-5 * Math.abs(lam[k]))) conv = false;
    prev = Float64Array.from(lam);
    if (conv && iter > 1) break;
  }
  // malla de presentación y formas modales en sus vértices
  const voxIdx = new Int32Array(nx * ny * nz).fill(-1);
  for (let e = 0; e < nVox; e++) voxIdx[vid(vox[e * 3], vox[e * 3 + 1], vox[e * 3 + 2])] = e;
  const P = presentation(g.V, inp.normals, g.T, h, mn, nx, ny, nz, vox, voxIdx, vid);
  const nv = P.pos.length / 3;
  const Nsh = (xi: number, et: number, ze: number) => [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]].map(([x, y, zz]) => ((1 + x * xi) * (1 + y * et) * (1 + zz * ze)) / 8);
  const modes: FemMode[] = [];
  for (let k = 0; k < nM; k++) {
    const phi = X[k], vec = new Float32Array(nv * 3), mag = new Float32Array(nv); let mx = 0;
    for (let v = 0; v < nv; v++) {
      const e = P.ev[v]; if (e < 0) continue;
      const N = Nsh(P.loc[v * 3], P.loc[v * 3 + 1], P.loc[v * 3 + 2]); let ux = 0, uy = 0, uz = 0;
      for (let a = 0; a < 8; a++) { const n = conn[e * 8 + a] * 3; ux += N[a] * phi[n]; uy += N[a] * phi[n + 1]; uz += N[a] * phi[n + 2]; }
      vec[v * 3] = ux; vec[v * 3 + 1] = uy; vec[v * 3 + 2] = uz; const m = Math.hypot(ux, uy, uz); mag[v] = m; if (m > mx) mx = m;
    }
    if (mx > 0) { for (let i = 0; i < vec.length; i++) vec[i] /= mx; for (let i = 0; i < nv; i++) mag[i] /= mx; }
    modes.push({ f: Math.sqrt(Math.max(0, lam[k])) / (2 * Math.PI), vec, mag, mass: mass * 1000 });
  }
  return { modes, vmVert: new Float32Array(), dispVert: new Float32Array(), vmMax: 0, dispMax: 0, nVox, nDof, iters: totIt, ms: performance.now() - g.t0, vertices: P.pos, normals: P.nor, triangles: P.idx };
}

/** Problema generalizado simétrico pequeño K·a = λ·M·a (Cholesky de M y Jacobi) */
function genEig(Kr: Float64Array[], Mr: Float64Array[]): { vals: number[]; vecs: number[][] } {
  const n = Kr.length;
  // Cholesky M = L·Lᵀ (con pequeña regularización)
  const L = Array.from({ length: n }, () => new Float64Array(n));
  const scale = Math.max(...Mr.map((r, i) => Math.abs(r[i]))) || 1;
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
    let s = Mr[i][j]; for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k];
    if (i === j) L[i][i] = Math.sqrt(Math.max(s, 1e-14 * scale)); else L[i][j] = s / L[j][j];
  }
  // C = L⁻¹ K L⁻ᵀ
  const Li = Array.from({ length: n }, () => new Float64Array(n));
  for (let c = 0; c < n; c++) for (let i = 0; i < n; i++) { let s = i === c ? 1 : 0; for (let k = 0; k < i; k++) s -= L[i][k] * Li[k][c]; Li[i][c] = s / L[i][i]; }
  const T1 = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => { let s = 0; for (let k = 0; k < n; k++) s += Li[i][k] * Kr[k][j]; return s; }));
  const C = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => { let s = 0; for (let k = 0; k < n; k++) s += T1[i][k] * Li[j][k]; return s; }));
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const m = (C[i][j] + C[j][i]) / 2; C[i][j] = C[j][i] = m; }
  // Jacobi
  const Vv: number[][] = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < 60; sweep++) {
    let off = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += C[i][j] * C[i][j];
    if (off < 1e-24) break;
    for (let p = 0; p < n; p++) for (let qq = p + 1; qq < n; qq++) {
      if (Math.abs(C[p][qq]) < 1e-300) continue;
      const th = (C[qq][qq] - C[p][p]) / (2 * C[p][qq]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < n; k++) { const a = C[k][p], b = C[k][qq]; C[k][p] = c * a - s * b; C[k][qq] = s * a + c * b; }
      for (let k = 0; k < n; k++) { const a = C[p][k], b = C[qq][k]; C[p][k] = c * a - s * b; C[qq][k] = s * a + c * b; }
      for (let k = 0; k < n; k++) { const a = Vv[k][p], b = Vv[k][qq]; Vv[k][p] = c * a - s * b; Vv[k][qq] = s * a + c * b; }
    }
  }
  const vals = Array.from({ length: n }, (_, i) => C[i][i]);
  // a = L⁻ᵀ·v
  const vecs = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => { let s = 0; for (let k = 0; k < n; k++) s += Li[k][i] * Vv[k][j]; return s; }));
  return { vals, vecs };
}

/** Optimización topológica SIMP (penalización 3, filtro de sensibilidades, criterio de optimalidad) */
function topo(inp: FemIn, g: { nVox: number; nn: number; nDof: number; conn: Int32Array; vox: number[]; K: Float64Array; fixed: Uint8Array; f: Float64Array; nx: number; ny: number; nz: number; NX: number; NY: number; NZ: number; mn: number[]; h: number; fxNodes: number[]; loadNodes: number[]; t0: number }): FemOut {
  const { nVox, nDof, conn, vox, K, fixed, f, nx, ny, nz, h, mn } = g;
  const frac = Math.max(0.05, Math.min(0.95, inp.topo!.frac)), iters = Math.max(5, Math.min(80, inp.topo!.iters)), pen = 3, Emin = 1e-6;
  const vid = (i: number, j: number, k: number) => (i * ny + j) * nz + k;
  const voxIdx = new Int32Array(nx * ny * nz).fill(-1);
  for (let e = 0; e < nVox; e++) voxIdx[vid(vox[e * 3], vox[e * 3 + 1], vox[e * 3 + 2])] = e;
  // vóxeles pasivos (siempre macizos): los que tocan apoyos o cargas
  const passive = new Uint8Array(nVox);
  const keyN = new Set([...g.fxNodes, ...g.loadNodes]);
  for (let e = 0; e < nVox; e++) for (let a = 0; a < 8; a++) if (keyN.has(conn[e * 8 + a])) { passive[e] = 1; break; }
  const x = new Float64Array(nVox).fill(frac); for (let e = 0; e < nVox; e++) if (passive[e]) x[e] = 1;
  // vecinos para el filtro (radio 1,5 vóxeles)
  const nb: number[][] = [], nw: number[][] = [];
  for (let e = 0; e < nVox; e++) {
    const i = vox[e * 3], j = vox[e * 3 + 1], k = vox[e * 3 + 2]; const L: number[] = [], W: number[] = [];
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) for (let dk = -1; dk <= 1; dk++) {
      const ii = i + di, jj = j + dj, kk = k + dk; if (ii < 0 || jj < 0 || kk < 0 || ii >= nx || jj >= ny || kk >= nz) continue;
      const q = voxIdx[vid(ii, jj, kk)]; if (q < 0) continue;
      const w = 1.5 - Math.sqrt(di * di + dj * dj + dk * dk); if (w > 0) { L.push(q); W.push(w); }
    }
    nb.push(L); nw.push(W);
  }
  const u = new Float64Array(nDof), r = new Float64Array(nDof), z = new Float64Array(nDof), p = new Float64Array(nDof), Ap = new Float64Array(nDof), diag = new Float64Array(nDof);
  const Ee = new Float64Array(nVox), ue = new Float64Array(24), ce = new Float64Array(nVox), dc = new Float64Array(nVox);
  const Ku = (v: Float64Array, out: Float64Array) => {
    out.fill(0);
    for (let e = 0; e < nVox; e++) {
      const s = Ee[e];
      for (let a = 0; a < 8; a++) { const n = conn[e * 8 + a] * 3; ue[a * 3] = v[n]; ue[a * 3 + 1] = v[n + 1]; ue[a * 3 + 2] = v[n + 2]; }
      for (let i = 0; i < 24; i++) { let q = 0; const rr = i * 24; for (let j = 0; j < 24; j++) q += K[rr + j] * ue[j]; out[conn[e * 8 + ((i / 3) | 0)] * 3 + (i % 3)] += q * s; }
    }
    for (let i = 0; i < nDof; i++) if (fixed[i]) out[i] = v[i];
  };
  const f2 = Math.sqrt(f.reduce((a, b) => a + b * b, 0)) || 1;
  let c = 0;
  for (let it = 0; it < iters; it++) {
    for (let e = 0; e < nVox; e++) Ee[e] = Emin + x[e] ** pen;
    diag.fill(0);
    for (let e = 0; e < nVox; e++) for (let i = 0; i < 24; i++) diag[conn[e * 8 + ((i / 3) | 0)] * 3 + (i % 3)] += K[i * 24 + i] * Ee[e];
    for (let i = 0; i < nDof; i++) if (fixed[i] || !diag[i]) diag[i] = 1;
    // PCG con arranque en la solución anterior
    Ku(u, Ap);
    for (let i = 0; i < nDof; i++) { r[i] = fixed[i] ? 0 : f[i] - Ap[i]; z[i] = r[i] / diag[i]; p[i] = z[i]; }
    let rz = 0; for (let i = 0; i < nDof; i++) rz += r[i] * z[i];
    for (let k = 0; k < (it === 0 ? 600 : 160); k++) {
      Ku(p, Ap);
      let pAp = 0; for (let i = 0; i < nDof; i++) pAp += p[i] * Ap[i];
      if (!pAp) break;
      const al = rz / pAp; let rr = 0;
      for (let i = 0; i < nDof; i++) { u[i] += al * p[i]; r[i] -= al * Ap[i]; rr += r[i] * r[i]; }
      if (Math.sqrt(rr) / f2 < 2e-3) break;
      let rz2 = 0; for (let i = 0; i < nDof; i++) { z[i] = r[i] / diag[i]; rz2 += r[i] * z[i]; }
      const be = rz2 / rz; rz = rz2;
      for (let i = 0; i < nDof; i++) p[i] = z[i] + be * p[i];
    }
    // flexibilidad y sensibilidades
    c = 0;
    for (let e = 0; e < nVox; e++) {
      for (let a = 0; a < 8; a++) { const n = conn[e * 8 + a] * 3; ue[a * 3] = u[n]; ue[a * 3 + 1] = u[n + 1]; ue[a * 3 + 2] = u[n + 2]; }
      let q = 0; for (let i = 0; i < 24; i++) { let t = 0; const rr = i * 24; for (let j = 0; j < 24; j++) t += K[rr + j] * ue[j]; q += ue[i] * t; }
      ce[e] = q; c += Ee[e] * q; dc[e] = -pen * x[e] ** (pen - 1) * q;
    }
    // filtro de sensibilidades
    const dcf = new Float64Array(nVox);
    for (let e = 0; e < nVox; e++) { let sw = 0, sv = 0; const L = nb[e], W = nw[e]; for (let m = 0; m < L.length; m++) { sw += W[m]; sv += W[m] * x[L[m]] * dc[L[m]]; } dcf[e] = sv / (Math.max(1e-3, x[e]) * sw); }
    // criterio de optimalidad con restricción de volumen
    let l1 = 0, l2 = 1e12; const move = 0.2, xn = new Float64Array(nVox), nAct = nVox;
    while ((l2 - l1) / (l1 + l2) > 1e-4 && l2 > 1e-40) {
      const lm = 0.5 * (l1 + l2); let sum = 0;
      for (let e = 0; e < nVox; e++) {
        if (passive[e]) { xn[e] = 1; sum += 1; continue; }
        const b = Math.sqrt(Math.max(0, -dcf[e]) / lm);
        xn[e] = Math.max(0.001, Math.max(x[e] - move, Math.min(1, Math.min(x[e] + move, x[e] * b)))); sum += xn[e];
      }
      if (sum > frac * nAct) l1 = lm; else l2 = lm;
    }
    x.set(xn);
    (self as unknown as Worker).postMessage({ progress: it + 1 });
  }
  // ---- superficie de los vóxeles con densidad ≥ 0,5, suavizada ----
  const solid = new Uint8Array(nx * ny * nz);
  let kept = 0;
  for (let e = 0; e < nVox; e++) if (x[e] >= 0.5) { solid[vid(vox[e * 3], vox[e * 3 + 1], vox[e * 3 + 2])] = 1; kept++; }
  const isS = (i: number, j: number, k: number) => i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz && solid[vid(i, j, k)] === 1;
  const vmap = new Map<number, number>(), pos: number[] = [], idx: number[] = [];
  const NY = ny + 1, NZ = nz + 1;
  const V = (i: number, j: number, k: number) => { const key = (i * NY + j) * NZ + k; let q = vmap.get(key); if (q === undefined) { q = pos.length / 3; vmap.set(key, q); pos.push(mn[0] + i * h, mn[1] + j * h, mn[2] + k * h); } return q; };
  const quad = (a: number, b: number, cc: number, d: number) => idx.push(a, b, cc, a, cc, d);
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) {
    if (!isS(i, j, k)) continue;
    if (!isS(i - 1, j, k)) quad(V(i, j, k), V(i, j, k + 1), V(i, j + 1, k + 1), V(i, j + 1, k));
    if (!isS(i + 1, j, k)) quad(V(i + 1, j, k), V(i + 1, j + 1, k), V(i + 1, j + 1, k + 1), V(i + 1, j, k + 1));
    if (!isS(i, j - 1, k)) quad(V(i, j, k), V(i + 1, j, k), V(i + 1, j, k + 1), V(i, j, k + 1));
    if (!isS(i, j + 1, k)) quad(V(i, j + 1, k), V(i, j + 1, k + 1), V(i + 1, j + 1, k + 1), V(i + 1, j + 1, k));
    if (!isS(i, j, k - 1)) quad(V(i, j, k), V(i, j + 1, k), V(i + 1, j + 1, k), V(i + 1, j, k));
    if (!isS(i, j, k + 1)) quad(V(i, j, k + 1), V(i + 1, j, k + 1), V(i + 1, j + 1, k + 1), V(i, j + 1, k + 1));
  }
  const nv = pos.length / 3, adj: Set<number>[] = Array.from({ length: nv }, () => new Set());
  for (let t = 0; t < idx.length; t += 3) for (let a = 0; a < 3; a++) { const p0 = idx[t + a], p1 = idx[t + ((a + 1) % 3)]; adj[p0].add(p1); adj[p1].add(p0); }
  const P = Float64Array.from(pos);
  for (let pass = 0; pass < 12; pass++) {
    const lam = pass % 2 ? -0.53 : 0.5, Q = Float64Array.from(P);
    for (let v = 0; v < nv; v++) { const A = adj[v]; if (!A.size) continue; let sx = 0, sy = 0, sz = 0; for (const q of A) { sx += P[q * 3]; sy += P[q * 3 + 1]; sz += P[q * 3 + 2]; } const m = A.size; Q[v * 3] += lam * (sx / m - P[v * 3]); Q[v * 3 + 1] += lam * (sy / m - P[v * 3 + 1]); Q[v * 3 + 2] += lam * (sz / m - P[v * 3 + 2]); }
    P.set(Q);
  }
  const N = new Float32Array(nv * 3);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, cc = idx[t + 2] * 3;
    const e1 = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], e2 = [P[cc] - P[a], P[cc + 1] - P[a + 1], P[cc + 2] - P[a + 2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    for (const q of [a, b, cc]) { N[q] += n[0]; N[q + 1] += n[1]; N[q + 2] += n[2]; }
  }
  for (let v = 0; v < nv; v++) { const l = Math.hypot(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]) || 1; N[v * 3] /= l; N[v * 3 + 1] /= l; N[v * 3 + 2] /= l; }
  return { vmVert: new Float32Array(), dispVert: new Float32Array(), vmMax: c, dispMax: 0, nVox, nDof, iters, ms: performance.now() - g.t0, kept: kept / nVox, vertices: new Float32Array(P), normals: N, triangles: new Uint32Array(idx) };
}

self.onmessage = (ev: MessageEvent<FemIn>) => {
  try { const r = run(ev.data); (self as unknown as Worker).postMessage({ done: r }); }
  catch (e) { (self as unknown as Worker).postMessage({ done: { error: (e as Error).message } }); }
};
