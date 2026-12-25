// Из чего состоит модель: имя узла|сетки|материала и габариты. node scripts/parts.mjs id [сколько строк]
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptDecoder } from 'meshoptimizer'; import fs from 'fs';
await MeshoptDecoder.ready; const [id, max = 40] = process.argv.slice(2), dir = 'raw/sketchfab/' + id, f = fs.readdirSync(dir).find((x) => /\.gl(tf|b)$/.test(x));
const d = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(dir + '/' + f), out = [];
for (const n of d.getRoot().listNodes()) { const m = n.getMesh(); if (!m) continue; const W = n.getWorldMatrix(), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], v = []; let t = 0;
  for (const p of m.listPrimitives()) { const P = p.getAttribute('POSITION'); t += (p.getIndices()?.getCount() ?? P.getCount()) / 3; for (let i = 0; i < P.getCount(); i++) { P.getElement(i, v); for (let k = 0; k < 3; k++) { const q = W[k] * v[0] + W[4 + k] * v[1] + W[8 + k] * v[2] + W[12 + k]; lo[k] = Math.min(lo[k], q); hi[k] = Math.max(hi[k], q); } } }
  out.push([Math.round(t), n.getName() + '|' + m.getName() + '|' + m.listPrimitives().map((p) => p.getMaterial()?.getName()).join('|'), lo.map((x, k) => x.toFixed(2) + '…' + hi[k].toFixed(2)).join('  ')]); }
out.sort((a, b) => b[0] - a[0]).slice(0, +max).forEach((o) => console.log(o.join('  '))); console.log('узлов', out.length);
