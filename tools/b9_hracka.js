// Otisk scény (tvary, polohy, barvy) a obrazu: porovnává Hračku ve staré a nové verzi bonusů 9, 11 a 13.
const H = (h, v) => ((h * 33) ^ (Math.round(v * 1000) | 0)) | 0;
window.__otisk = (lv, kind = 'lili') => {
  const g = __game; let sd = 12345; const R = Math.random; Math.random = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  try {
    g.start(kind, '3d', lv); for (let n = 0; g.state.state === 'scene' && n < 1500; n++) g.tick(1 / 60); for (let i = 0; i < 90; i++) g.tick(1 / 60);
    g.scene.updateMatrixWorld(true); let h = 5381, n = 0, tri = 0; const L = [];
    g.scene.traverse((o) => { if (!o.isMesh && !o.isPoints) return; n++; const a = o.geometry.attributes.position, m = [].concat(o.material)[0]; let k = 7; for (let i = 0; i < a.array.length; i += 7) k = H(k, a.array[i]); for (const e of o.matrixWorld.elements) k = H(k, e); if (o.isInstancedMesh) { k = H(k, o.count); for (let i = 0; i < o.count * 16; i += 3) k = H(k, o.instanceMatrix.array[i]); } if (m.color) k = H(k, m.color.getHex()); k = H(k, m.roughness || 0); k = H(k, m.opacity); k = H(k, +o.castShadow + 2 * o.receiveShadow + 4 * o.visible); L.push(k); tri += (o.geometry.index ? o.geometry.index.count : a.count) / 3 * (o.isInstancedMesh ? o.count : 1); });
    L.sort((a, b) => a - b); for (const k of L) h = H(h, k / 1000); g.state.state = 'over'; window.__posl = L; return [lv, kind, n, Math.round(tri), h];
  } finally { Math.random = R; }
};
