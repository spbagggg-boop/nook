// Nook v5 — static geometry kit: accumulate vertex-coloured primitives and merge them
// into ONE Lambert mesh (+ one additive glow mesh) per world → tiny draw-call budget.
import * as THREE from '../vendor/three.module.js';

function mergeColored(list) {
  let total = 0, totalIdx = 0;
  for (const g of list) {
    total += g.attributes.position.count;
    totalIdx += g.index ? g.index.count : g.attributes.position.count;
  }
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
  const idx = totalIdx > 65535 ? new Uint32Array(totalIdx) : new Uint16Array(totalIdx);
  let vo = 0, io = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array, vo * 3);
    nor.set(g.attributes.normal.array, vo * 3);
    col.set(g.attributes.color.array, vo * 3);
    const n = g.attributes.position.count;
    if (g.index) {
      const gi = g.index.array;
      for (let i = 0; i < gi.length; i++) idx[io + i] = gi[i] + vo;
      io += gi.length;
    } else {
      for (let i = 0; i < n; i++) idx[io + i] = i + vo;
      io += n;
    }
    vo += n;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

export function createKit() {
  const lam = [], glow = [], trans = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), vp = new THREE.Vector3(), vs = new THREE.Vector3();
  const cA = new THREE.Color(), cB = new THREE.Color();

  function applyColor(geo, color, c0, c1) {
    const p = geo.attributes.position;
    const n = p.count;
    const arr = new Float32Array(n * 3);
    if (c0 !== undefined && c1 !== undefined) {
      cA.set(c0); cB.set(c1);
      let minY = 1e9, maxY = -1e9;
      for (let i = 0; i < n; i++) { const y = p.getY(i); if (y < minY) minY = y; if (y > maxY) maxY = y; }
      const span = maxY - minY || 1;
      for (let i = 0; i < n; i++) {
        const t = (p.getY(i) - minY) / span;
        arr[i * 3] = cA.r + (cB.r - cA.r) * t;
        arr[i * 3 + 1] = cA.g + (cB.g - cA.g) * t;
        arr[i * 3 + 2] = cA.b + (cB.b - cA.b) * t;
      }
    } else {
      cA.set(color);
      for (let i = 0; i < n; i++) { arr[i * 3] = cA.r; arr[i * 3 + 1] = cA.g; arr[i * 3 + 2] = cA.b; }
    }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  }

  // add(bucket, geometry, color, tf) — tf: {x,y,z, rx,ry,rz, sx,sy,sz | s, c0, c1, order}
  function add(geo, color, tf = {}, bucket = 'lam') {
    const g = geo.index ? geo : geo;   // primitives are indexed
    if (tf.order) e.order = tf.order;
    e.set(tf.rx || 0, tf.ry || 0, tf.rz || 0, tf.order || 'XYZ');
    q.setFromEuler(e);
    const s = tf.s !== undefined ? tf.s : 1;
    vs.set(tf.sx !== undefined ? tf.sx : s, tf.sy !== undefined ? tf.sy : s, tf.sz !== undefined ? tf.sz : s);
    vp.set(tf.x || 0, tf.y || 0, tf.z || 0);
    m4.compose(vp, q, vs);
    g.applyMatrix4(m4);
    // recompute normals after (non-uniform) scale so lighting stays correct
    g.computeVertexNormals();
    applyColor(g, color, tf.c0, tf.c1);
    (bucket === 'glow' ? glow : bucket === 'trans' ? trans : lam).push(g);
    return g;
  }

  const K = {
    add,
    box(w, h, d, color, tf, bucket) { return add(new THREE.BoxGeometry(w, h, d), color, tf, bucket); },
    cyl(rt, rb, h, seg, color, tf, bucket, open) { return add(new THREE.CylinderGeometry(rt, rb, h, seg, 1, !!open), color, tf, bucket); },
    cone(r, h, seg, color, tf, bucket, open) { return add(new THREE.ConeGeometry(r, h, seg, 1, !!open), color, tf, bucket); },
    sphere(r, color, tf, bucket, ws, hs) { return add(new THREE.SphereGeometry(r, ws || 14, hs || 10), color, tf, bucket); },
    torus(r, tube, color, tf, bucket, arc, rs, ts) { return add(new THREE.TorusGeometry(r, tube, rs || 10, ts || 28, arc || Math.PI * 2), color, tf, bucket); },
    lathe(pts, seg, color, tf, bucket) {
      const prof = pts.map((p) => new THREE.Vector2(p[0], p[1]));
      return add(new THREE.LatheGeometry(prof, seg || 18), color, tf, bucket);
    },
    // thin additive light slit / beam plane (double-sided, additive)
    slit(w, h, color, tf) { return add(new THREE.PlaneGeometry(w, h), color, tf, 'glow'); },
    // prism: tapered square frustum via 4-sided cylinder rotated 45° (glacier slabs, obelisks, pylons)
    prism(wBottom, wTop, h, color, tf, bucket) {
      const geo = new THREE.CylinderGeometry(wTop * 0.7071, wBottom * 0.7071, h, 4, 1);
      const t = Object.assign({ ry: Math.PI / 4 }, tf);
      return add(geo, color, t, bucket);
    },
    finalize(scene) {
      if (lam.length) {
        const mesh = new THREE.Mesh(mergeColored(lam), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
        mesh.name = 'static'; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; scene.add(mesh);
      }
      if (trans.length) {
        const mesh = new THREE.Mesh(mergeColored(trans), new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false }));
        mesh.name = 'staticTrans'; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 2; scene.add(mesh);
      }
      if (glow.length) {
        const mesh = new THREE.Mesh(mergeColored(glow), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 1.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
        mesh.name = 'staticGlow'; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 3; scene.add(mesh);
      }
    }
  };
  return K;
}
