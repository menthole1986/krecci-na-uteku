// Nastavení verze HD: vzhled, sedmnáct efektů, kvalita. Pamatuje si ho telefon, původní hry se netýká.
const KEY = 'krecci-hd';
export const FX = ['erosion', 'pbr', 'waves', 'sky', 'clouds', 'post', 'blur', 'ao', 'tracks', 'rays', 'weather', 'mirror', 'dof', 'day', 'sss', 'parts', 'soft'];
const DEF = { erosion: true, pbr: true, waves: true, sky: true, clouds: true, post: true, blur: true, ao: true, tracks: true, rays: true, weather: true, mirror: true, dof: true, day: true, sss: true, parts: true, soft: true, quality: 'auto', fps: true };
export const HD = { ...DEF };
let old = {}; try { Object.assign(HD, old = JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* bez paměti se jede z výchozích hodnot */ }
// Hračka uložená ve starší verzi: nové efekty se k ní nesmí samy zapnout
if (!FX.slice(0, 7).some((k) => HD[k]) && (FX.slice(7, 14).every((k) => HD[k]) || !FX.some((k) => old[k]))) for (const k of FX) HD[k] = false;
{ // pro měření: ?fx=pbr,sky&q=low v adrese přebije uložené nastavení
  const q = new URLSearchParams(location.search);
  if (q.has('fx')) { const on = q.get('fx').split(','); for (const k of FX) HD[k] = on.includes(k) || on[0] === 'all'; }
  if (q.has('q')) HD.quality = q.get('q');
}
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(HD)); } catch { /* nevadí */ } };
export const look = () => (FX.every((k) => HD[k]) ? 'real' : FX.some((k) => HD[k]) ? 'mix' : 'toy');
export const setLook = (real) => { for (const k of FX) HD[k] = real; save(); };

const TOUCH = matchMedia('(pointer: coarse)').matches;
// ao = vzorky stínů v koutech, mirror = rozlišení odrazu, rays = kroky paprsků, rain = počet kapek
// pr = strop rozlišení, shadow = mapa stínů, msaa = vyhlazení hran, grass = trsy trávy, leaves = hustota listí,
// tex = velikost povrchů, cloud = panorama mraků [šířka, výška, kroky], stripes = na kolik snímků se rozloží
export const QUALITY = {
  low: { pr: 1.2, shadow: 1024, msaa: 2, grass: 2200, leaves: 0.4, tex: 256, cloud: [256, 96, 22], stripes: 32, blur: 5, fur: 12, ao: 6, mirror: 0.28, rays: 8, rain: 500, parts: 0.4, soft: 1 },
  med: { pr: 1.7, shadow: 2048, msaa: 4, grass: 5500, leaves: 0.7, tex: 512, cloud: [448, 144, 32], stripes: 28, blur: 7, fur: 15, ao: 9, mirror: 0.38, rays: 12, rain: 1000, parts: 0.7, soft: 3 },
  high: { pr: 2.2, shadow: 2048, msaa: 4, grass: 11000, leaves: 1, tex: 512, cloud: [768, 224, 44], stripes: 32, blur: 10, fur: 18, ao: 12, mirror: 0.5, rays: 16, rain: 1800, parts: 1, soft: 3 },
  // Ultra je jen pro počítač: povrchy z fotek ve velkém rozlišení a hustá příroda. Telefon ho nenabízí a nic z něj nestahuje.
  ultra: { ultra: true, pr: 2.5, shadow: 4096, msaa: 4, grass: 46000, leaves: 1.6, tex: 1024, cloud: [1024, 288, 56], stripes: 32, blur: 14, fur: 26, ao: 20, mirror: 0.8, rays: 28, rain: 2600, parts: 1.4, soft: 4 },
};
let autoQ = TOUCH ? 'med' : 'high';
export const canUltra = !TOUCH || new URLSearchParams(location.search).get('q') === 'ultra';
export const qualityName = () => (QUALITY[HD.quality] && (HD.quality !== 'ultra' || canUltra) ? HD.quality : autoQ);
export const quality = () => QUALITY[qualityName()];
// automatická kvalita o stupeň níž, když nestačí ani menší rozlišení
export const stepDown = () => { const next = { high: 'med', med: 'low' }[autoQ]; if (!next) return false; autoQ = next; return true; };

// Level 5: silnice je širší než v hračkové verzi, okolí se od ní odsune o 4,5 jednotky. Kus u domova zůstává na místě.
const D5 = 4.5;
export function W5(x, z) {
  if (x > 150 && z < 449) return [x, z];
  return [x <= -211 ? x - D5 : x < -189 ? -200 + (x + 200) * (15.5 / 11) : x < 200 ? x + D5 * (1 - (x + 189) / 389) : x,
    z <= -11 ? z - D5 : z < 11 ? z * (15.5 / 11) : z < 449 ? z + D5 - 2 * D5 * ((z - 11) / 438) : z < 471 ? 460 + (z - 460) * (15.5 / 11) : z + D5];
}
