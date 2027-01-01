// Vyveze tvar bytu pro výpočet světla (tools/l1_svetlo.cpp). Spouští se z konzole po __l1start(), data přijme místní přijímač na portu 4319.
window.__l1svetlo = async () => {
  const THREE = await import('three'), { debug, SVETLO } = await import('/hd/src/hdbyt.js?v=' + window.__v), S = debug.stav, out = [], v = [0, 1, 2].map(() => new THREE.Vector3()), c = new THREE.Color(), im = new THREE.Matrix4(), mx = new THREE.Matrix4();
  S.root.updateMatrixWorld(true);
  for (const o of S.root.children) { if (S.zive.has(o)) continue; o.traverse((m) => {
    if (!m.isMesh || !(m.layers.mask & 1) || !m.visible || m.isSkinnedMesh) return; const t = [].concat(m.material)[0]; if (t.transparent || t.opacity < 1 || t.isShaderMaterial || !t.color) return;
    const g = m.geometry, P = g.attributes.position, I = g.index, C = t.vertexColors && g.attributes.color, n = I ? I.count : P.count, e = m.userData.lampa ? 1 : 0, two = t.side === 2 ? 1 : 0, h = t.userData.hdInfo && t.userData.hdInfo.u;
    for (let k = 0; k < (m.isInstancedMesh ? m.count : 1); k++) {
      mx.copy(m.matrixWorld); if (m.isInstancedMesh) { m.getMatrixAt(k, im); mx.multiply(im); } c.copy(t.color); if (m.instanceColor) { const q = new THREE.Color(); m.getColorAt(k, q); c.multiply(q); } if (h) { const u = h.uHdTint.value; c.lerp(new THREE.Color(u.x, u.y, u.z), u.w); }
      for (let i = 0; i < n; i += 3) { const a = [0, 1, 2].map((j) => (I ? I.getX(i + j) : i + j)); a.forEach((q, j) => v[j].fromBufferAttribute(P, q).applyMatrix4(mx)); if (Math.max(v[0].x, v[1].x, v[2].x) < -50 || Math.min(v[0].x, v[1].x, v[2].x) > 110 || Math.min(v[0].z, v[1].z, v[2].z) > 70) continue; const q = a[0]; out.push(...v[0], ...v[1], ...v[2], C ? C.getX(q) : c.r, C ? C.getY(q) : c.g, C ? C.getZ(q) : c.b, e + two * 2); } }
  }); }
  const r = await fetch('http://127.0.0.1:4319/geo-l1', { method: 'POST', body: new Float32Array(out).buffer }); return [out.length / 13, r.status, SVETLO.slunce.toArray()];
};
