// Materiály verze HD: každé ploše se podle barvy, tvaru a jména přidělí skutečný povrch (asfalt, dlažba, omítka, okna...).
// Původní materiál zůstává, jen se mu do shaderu přidá druhá cesta, takže jde vzhled kdykoli přepnout zpátky.
import * as THREE from 'three';
import { HD, quality } from './hdset.js';
import { SURF, surfTexture, macroTexture } from './hdnoise.js';
import { shared, SKY_FN, MIR_FN } from './hdsky.js';
import { macro } from './hdbonus.js';
import * as SCAN from './hdscan.js';

// ---------- mlha: dálka přechází do skutečné barvy oblohy v daném směru
THREE.Material.prototype.onBeforeCompile = function (sh) { Object.assign(sh.uniforms, shared); };
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vHdFogDir;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogDepth = - mvPosition.z; vHdFogDir = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
 uniform vec3 fogColor; varying float vFogDepth; varying vec3 vHdFogDir; uniform float fogNear; uniform float fogFar; uniform float uHdFog, uHdDim; uniform vec3 uHdNight; uniform sampler2D uHdSkyLut;
 ${SKY_FN}
 uniform vec4 uHdMist;
 #ifdef STANDARD
  ${MIR_FN}
  uniform sampler2D uHdMac, uHdRoof; uniform vec4 uHdRoofP; uniform float uHdWetS, uHdT0; uniform float uHdSss; float hdPud = 0.0; vec2 hdPudN = vec2(0.0);
 #endif
#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
 float fogFactor = smoothstep(fogNear, fogFar, vFogDepth); vec3 hdFogC = fogColor;
 if (uHdFog > 0.5) { vec3 fd = normalize(vHdFogDir); hdFogC = hdSky(vec3(fd.x, max(fd.y, 0.015), fd.z)) * uHdDim * uHdNight;
  #ifdef TONE_MAPPING
   hdFogC = toneMapping(hdFogC);
  #endif
  hdFogC = linearToOutputTexel(vec4(hdFogC, 1.0)).rgb; float dd = max(0.0, vFogDepth - 12.0); fogFactor = max(fogFactor, (1.0 - exp(-dd * 0.0017)) * 0.62);
  // ranní mlha drží při zemi
  if (uHdMist.x > 0.0) { float y0 = cameraPosition.y - uHdMist.w, y1 = y0 + vHdFogDir.y, h = uHdMist.z, dy = (y1 - y0) / h, m = abs(dy) < 0.01 ? exp(-max(y0, 0.0) / h) : (exp(-max(y0, 0.0) / h) - exp(-max(y1, 0.0) / h)) / dy; fogFactor = max(fogFactor, uHdMist.x * (1.0 - exp(-vFogDepth * uHdMist.y * max(m, 0.0)))); } }
 gl_FragColor.rgb = mix(max(gl_FragColor.rgb, vec3(0.0)), hdFogC, fogFactor);   // záporná barva by v odrazech dělala bílé fleky
#endif`;

// ---------- mokro: vlhká zem ztmavne a leskne se, v prohlubních stojí kaluže s kroužky od kapek; pod střechou je sucho
THREE.ShaderChunk.lights_physical_fragment = `#ifdef USE_FOG
 if (uHdWet.x > 0.0) { vec3 hw = cameraPosition + vHdFogDir, wn = (vec4(nonPerturbedNormal, 0.0) * viewMatrix).xyz;
  if (abs(hw.y - uHdWet.w) < 0.3 && wn.y > 0.75) {
   float open = 1.0; if (uHdRoofP.w > 0.5) { vec2 ru = (hw.xz - uHdRoofP.xy) * uHdRoofP.z; ru.y = 1.0 - ru.y; if (min(ru.x, ru.y) > 0.0 && max(ru.x, ru.y) < 1.0) open = step((1.0 - texture2D(uHdRoof, ru).r) * 100.0 - 10.0, hw.y - uHdWet.w + 1.5); }
   vec2 wp = hw.xz * uHdWetS; float n1 = texture2D(uHdMac, wp * 0.031).r * 0.72 + texture2D(uHdMac, wp * 0.09).g * 0.28, edge = mix(0.7, 0.42, uHdWet.y); hdPud = smoothstep(edge, edge + 0.035, n1) * step(0.01, uHdWet.y) * open;
   float damp = uHdWet.x * open; diffuseColor.rgb *= mix(1.0, 0.56, damp * (1.0 - hdPud)); roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.42, damp);
   if (hdPud > 0.0) { float far = exp(-vFogDepth * 0.045); hdPudN = (hdRings(hw.xz, uHdT0) * 0.35 + hdDrops(wp, uHdT0) * 0.22 * uHdWet.z) * far; vec3 pn = normalize((viewMatrix * vec4(hdPudN.x, 1.0, hdPudN.y, 0.0)).xyz); normal = normalize(mix(normal, pn, hdPud)); roughnessFactor = mix(roughnessFactor, 0.05, hdPud); diffuseColor.rgb *= mix(1.0, 0.42, hdPud); }
  } }
#endif
` + THREE.ShaderChunk.lights_physical_fragment;
THREE.ShaderChunk.opaque_fragment = `#if defined(USE_FOG) && defined(STANDARD)
 if (hdPud > 0.0) { vec4 mr = hdMirror(cameraPosition + vHdFogDir, hdPudN * 0.08); float ff = 0.05 + 0.95 * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 4.0); vec3 sd = normalize(reflect(vHdFogDir, normalize(vec3(-hdPudN.x, 1.0, -hdPudN.y)))); sd.y = max(sd.y, 0.02); vec3 sk = uHdFog > 0.5 ? hdSky(sd) * uHdNight : fogColor; outgoingLight = mix(outgoingLight, mix(sk * uHdDim * 1.7, mr.rgb, mr.a), clamp(ff * 1.2 + 0.2, 0.0, 0.95) * hdPud); }
#endif
#if defined(USE_FOG) && defined(HD_SSS) && NUM_DIR_LIGHTS > 0
 // světlo, které projde pod povrchem: okraj stínu zteplá a tenká místa (uši, srst) se proti slunci rozzáří
 if (uHdSss > 0.0) { vec3 sL = directionalLights[0].direction, sV = normalize(vViewPosition); float nl = dot(normal, sL), nv = clamp(dot(normal, sV), 0.0, 1.0), sh = 1.0, thru = pow(max(dot(sV, -sL), 0.0), 2.0);
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
   { vec3 sc = vDirectionalShadowCoord[0].xyz / vDirectionalShadowCoord[0].w; if (min(sc.x, sc.y) > 0.0 && max(sc.x, sc.y) < 1.0 && sc.z < 1.0) sh = texture2DCompare(directionalShadowMap[0], sc.xy, sc.z - 0.03); }
  #endif
  #if HD_SSS == 3
   vec3 add = diffuseColor.rgb * vec3(1.15, 1.0, 0.78) * (thru * pow(1.0 - nv, 2.0) * 1.3 + smoothstep(-0.5, 0.1, nl) * smoothstep(0.5, 0.0, nl) * 0.2);
  #else
   float mk = 1.0;
   #if HD_SSS == 1
    vec3 dc = diffuseColor.rgb; float mx = max(dc.r, 0.001); mk = smoothstep(-0.01, 0.03, dc.g - dc.b) * smoothstep(0.0, 0.04, dc.r - dc.g) * smoothstep(0.03, 0.3, mx) * smoothstep(0.15, 0.4, (mx - dc.b) / mx) * smoothstep(0.92, 0.8, (mx - dc.b) / mx);
   #endif
   #if HD_SSS == 2
    vec3 thin = mix(diffuseColor.rgb, vec3(0.7, 0.5, 0.4), 0.45);   // tenké ucho pouští světlo, i když je zvenku tmavé
   #else
    vec3 thin = diffuseColor.rgb;
   #endif
   vec3 add = thin * mk * (vec3(1.0, 0.42, 0.26) * smoothstep(-0.45, 0.05, nl) * smoothstep(0.55, 0.05, nl) * (HD_SSS == 2 ? 0.5 : 0.24) + vec3(1.0, 0.24, 0.12) * thru * (0.25 + 0.75 * pow(1.0 - nv, 2.0)) * (HD_SSS == 2 ? 1.0 : 0.45));
  #endif
  outgoingLight += add * directionalLights[0].color * RECIPROCAL_PI * sh * uHdSss; }
#endif
` + THREE.ShaderChunk.opaque_fragment;
// ---------- stíny: u dotyku ostré, čím dál od předmětu, tím měkčí. Zapíná je sun.shadow.radius; srst a listí (HD_HARD) zůstávají u levnější verze.
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace('float getShadow( sampler2D', `
 #ifndef HD_HARD
 float hdSoft(sampler2D m, vec2 size, vec3 c) { float ro = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832, sum = 0.0, n = 0.0;
  for (int i = 0; i < 8; i++) { float r = sqrt((float(i) + 0.5) / 8.0) * 8.0, a = float(i) * 2.39996 + ro, d = unpackRGBAToDepth(texture2D(m, c.xy + vec2(cos(a), sin(a)) * r / size)); if (d < c.z - 0.00025 * r) { sum += d; n += 1.0; } }
  if (n < 0.5) return 1.0; float pen = clamp((c.z - sum / n) * size.x * 0.066, 1.2, 9.0), s = 0.0;
  for (int i = 0; i < 14; i++) { float r = sqrt((float(i) + 0.5) / 14.0) * pen, a = float(i) * 2.39996 + ro; s += texture2DCompare(m, c.xy + vec2(cos(a), sin(a)) * r / size, c.z - 0.00025 * r); } return s / 14.0; }
 #endif
 float getShadow( sampler2D`).replace('if ( frustumTest ) {', `
 #ifndef HD_HARD
  if (frustumTest && shadowRadius > 2.0) return mix(1.0, hdSoft(shadowMap, shadowMapSize, shadowCoord.xyz), shadowIntensity);
 #endif
  if ( frustumTest ) {`);

// ---------- přidělení povrchu
const C = (h) => new THREE.Color(h);
const HEX = {
  0x86c97a: ['grass', 0x4f6b2a, 1], 0x5d6168: ['asphalt', 0x6a6b6c, 1], 0x74787e: ['asphalt', 0x7c7d7d, 1], 0x6d7278: ['asphalt', 0x6a6b6c, 1],
  0xb07f68: ['paver', 0xa06a56, 0.7], 0xcdb184: ['paver', 0xb39a72, 0.75], 0xa8a39b: ['cobble', 0x8d8b87, 0.9], 0xcfc6b4: ['paver', 0xb3a68f, 0.8], 0xd8d2c6: ['paver', 0xaaa69e, 0.8], 0xa4604e: ['paver', 0x8c5a4c, 0.7],
  0xf4f4f0: ['paint', 0xd6d6d0, 1], 0x9a9790: ['concrete', 0x9a978f, 1], 0x8f8a84: ['concrete', 0x7d7a75, 1], 0xb9b4aa: ['concrete', 0xa3a099, 1], 0x8f9194: ['concrete', 0x86857f, 1], 0x9a9d9f: ['concrete', 0x86857f, 1],
  0x7a5236: ['bark', 0x5c4a3a, 1], 0x7a4a2c: ['grain', 0x6e4a30, 0.7], 0x7d5230: ['grain', 0x6e4c30, 0.7], 0x9c6b3f: ['grain', 0x86603c, 0.6], 0x6c4a2f: ['grain', 0x5e4230, 0.6], 0x6b4a2f: ['grain', 0x5e4230, 0.6], 0xb98350: ['grain', 0xa67a4e, 0.6], 0x8a5a34: ['grain', 0x7a5434, 0.6], 0xc98b52: ['grain', 0xb08050, 0.6], 0xc9a26b: ['grain', 0xb08c5c, 0.6],
  0x34495e: ['glass', 0x1a2530, 1], 0x26323d: ['glass', 0x10161c, 1], 0x1f2a33: ['glass', 0x10161c, 1], 0x1b242c: ['glass', 0x0c1116, 1], 0x5fa39a: ['glass', 0x35564f, 1], 0xd9b24c: ['glass', 0x6e5a30, 1],
  0x2f3338: ['fabric', 0x2c2b29, 1], 0x34506e: ['fabric', 0x2a3c54, 1], 0xe8cf9a: ['soil', 0xcdb07a, 1],
};
const NAMES = { wood: 'grain', woodDark: 'grain', metal: 'metal', metalDark: 'metal', metalMedium: 'metal', metalLight: 'metal', carpet: 'fabric', carpetWhite: 'fabric', carpetDarker: 'fabric', carpetBlue: 'fabric', fur: 'fabric', plant: 'leaf', glass: 'glass', Sole: 'plastic', Main: 'leather', Laces: 'fabric', Steel: 'metal' };
const KIND = { wood: 'wood', tile: 'tile', dots: 'plaster', plaster: 'plaster' };
const SKIP = /^(Fur|FurShell|FurPlain|Pink|Eye|Glint|Skin|Body|Legs|Knee|EyeWhite|Pupil|lamp|colormap|Dark)$/;
const hsl = {};

function classify(mesh, mat, inside) {
  if (mat.userData.hd) return mat.userData.hd;
  if (SKIP.test(mat.name)) return null;
  if (NAMES[mat.name]) return [NAMES[mat.name]];
  const g = mesh.geometry, box = g.type === 'BoxGeometry', kind = mat.map && mat.map.userData.kind;
  if (kind === 'win') return ['facade'];
  if (kind === 'paver') return HEX[mat.color.getHex()] || ['paver'];
  if (kind === 'steel') return ['steel'];
  if (kind) { const base = mat.map.userData.hex; if (base === 0xe8cf9a) return HEX[base]; return [KIND[kind] || 'plaster', base, 0]; }
  if (mat.map || mat.transparent) return null;
  if (HEX[mat.color.getHex()]) return HEX[mat.color.getHex()];
  if (mat.metalness > 0.35) return ['metal'];
  mat.color.getHSL(hsl, THREE.SRGBColorSpace);
  const p = g.parameters || {}, big = box ? Math.max(p.width, p.height, p.depth) : 1;
  if (!box && (!/^Cylinder/.test(g.type) || p.height < 0.2) && hsl.h > 0.18 && hsl.h < 0.42 && hsl.s > 0.25 && hsl.l < 0.62) return ['leaf', new THREE.Color().setHSL(hsl.h * 0.6 + 0.09, 0.42, hsl.l * 0.55, THREE.SRGBColorSpace).getHex(), 0.9];
  if (!inside && box && hsl.h > 0.2 && hsl.h < 0.42 && hsl.s > 0.3 && hsl.l < 0.5 && big > 6) return ['leaf', 0x3f5a28, 0.95];       // živý plot
  if (/^Cylinder/.test(g.type) && hsl.h > 0.3 && hsl.h < 0.45 && hsl.s > 0.4 && hsl.l < 0.5 && mesh.userData.hdDyn && p.radiusTop > 0.25) return ['glass', 0x0e3a20, 1];   // lahev
  if (mesh.userData.hdDyn) return hsl.s < 0.15 && hsl.l < 0.75 && !box ? ['metal'] : ['plastic'];
  if (box && big > 9 && hsl.s < 0.75) return ['plaster'];
  if (g.type === 'SphereGeometry' && hsl.s < 0.2 && hsl.l < 0.72) return ['fabric'];
  if (!box && hsl.s < 0.2 && hsl.l < 0.72) return ['metal'];
  return ['plastic'];
}

const PARS_V = `
varying vec3 vHdP, vHdN; varying vec3 vHdX, vHdY, vHdZ;`;
const MAIN_V = `
#include <project_vertex>
#ifdef HD_WORLD
  vHdP = (modelMatrix * vec4(position, 1.0)).xyz; vHdN = normal;
  vHdX = viewMatrix[0].xyz; vHdY = viewMatrix[1].xyz; vHdZ = viewMatrix[2].xyz;
#else
  vec3 hdS3 = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));
  vHdP = position * hdS3; vHdN = normal;
  vHdX = normalize(modelViewMatrix[0].xyz); vHdY = normalize(modelViewMatrix[1].xyz); vHdZ = normalize(modelViewMatrix[2].xyz);
#endif`;
const PARS_F = `
varying vec3 vHdP, vHdN; varying vec3 vHdX, vHdY, vHdZ;
uniform sampler2D uHdT, uHdM; uniform vec4 uHdP; uniform vec4 uHdTint; uniform vec4 uHdQ;
vec3 hdDn; float hdRough; float hdMetal; vec3 hdHue = vec3(1.0);
#ifdef HD_SCAN
// povrch z fotky: barva dělená průměrem (0,22), nerovnosti a drsnost. Druhý, jinak velký otisk rozbije opakování.
uniform sampler2D uHdC;
vec4 hdOne(vec2 uv, vec3 T, vec3 B, float w) { vec2 q = uv * uHdP.x; vec3 c = texture2D(uHdC, q).rgb, n = texture2D(uHdT, q).rgb;
 #ifdef HD_ANTI
  float k = smoothstep(0.44, 0.56, texture2D(uHdM, uv * 0.017 + 0.3).g); vec2 q2 = q * 0.77 + vec2(0.37, 0.19); c = mix(c, texture2D(uHdC, q2).rgb, k); n = mix(n, texture2D(uHdT, q2).rgb, k);
 #endif
  hdDn += (T * (n.x * 2.0 - 1.0) + B * (n.y * 2.0 - 1.0)) * w; c /= 0.22; float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); hdHue += c / max(l, 0.04) * w; return vec4(0.5, 0.5, l * 0.476, n.b) * w; }
#else
vec4 hdOne(vec2 uv, vec3 T, vec3 B, float w) { vec4 t = texture2D(uHdT, uv * uHdP.x); hdDn += (T * (t.x * 2.0 - 1.0) + B * (t.y * 2.0 - 1.0)) * w; return t * w; }
#endif
#ifdef HD_MUD
uniform sampler2D uHdC2;
#endif
vec4 hdSample() {
  vec3 a = abs(vHdN); hdDn = vec3(0.0);
#ifdef HD_SCAN
  hdHue = vec3(0.0);
#endif
#ifdef HD_TRI
  vec3 w = pow(a, vec3(5.0)); w /= w.x + w.y + w.z;
  return hdOne(vHdP.xz, vec3(1.0, 0.0, 0.0), vec3(0.0, 0.0, 1.0), w.y) + hdOne(vHdP.zy, vec3(0.0, 0.0, 1.0), vec3(0.0, 1.0, 0.0), w.x) + hdOne(vHdP.xy, vec3(1.0, 0.0, 0.0), vec3(0.0, 1.0, 0.0), w.z);
#else
  if (a.y > 0.707) { 
  #ifdef HD_LONGZ
    return hdOne(vHdP.zx, vec3(0.0, 0.0, 1.0), vec3(1.0, 0.0, 0.0), 1.0);
  #else
    return hdOne(vHdP.xz, vec3(1.0, 0.0, 0.0), vec3(0.0, 0.0, 1.0), 1.0);
  #endif
  }
  if (a.x > a.z) return hdOne(vHdP.zy, vec3(0.0, 0.0, 1.0), vec3(0.0, 1.0, 0.0), 1.0);
  return hdOne(vHdP.xy, vec3(1.0, 0.0, 0.0), vec3(0.0, 1.0, 0.0), 1.0);
#endif
}
vec2 hdPlan() { return abs(vHdN.y) > 0.707 ? vHdP.xz : vec2(vHdP.x + vHdP.z, vHdP.y); }
float hdLum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
`;
// společný základ: barva se stáhne k reálné, přidá se kresba povrchu a velké nepravidelné skvrny
const BASE = `
  vec4 hdT = hdSample(); vec4 hdMac = texture2D(uHdM, hdPlan() * 0.021);
  vec3 hdC = mix(diffuse, uHdTint.rgb, uHdTint.a) * hdHue; hdRough = hdT.a; hdMetal = metalness;`;
const BODY = {
  std: `${BASE} hdC = mix(vec3(hdLum(hdC)), hdC, uHdQ.x); hdC *= mix(1.0, hdT.b * 2.1, uHdQ.y) * (1.0 + (hdMac.r - 0.5) * uHdQ.z); hdRough = clamp(hdT.a * uHdQ.w, 0.05, 1.0);`,
  grass: `${BASE} vec4 m2 = texture2D(uHdM, vHdP.xz * 0.0067); 
#if defined(HD_MUD)
    float bare = 0.35 + hdMac.b * 0.9;
#elif defined(HD_SCAN)
    float bare = 0.05 + hdMac.b * 0.5;   // bez hustých stébel Ultra by hlína působila jako vyschlý trávník
#else
    float bare = (1.0 - hdT.a) * 1.55;
#endif
    float soil = clamp(bare, 0.0, 1.0) * smoothstep(0.42, 0.62, m2.r + (hdMac.g - 0.5) * 0.5) * uHdQ.y;
    vec3 g1 = mix(vec3(0.075, 0.115, 0.022), vec3(0.17, 0.19, 0.055), smoothstep(0.3, 0.7, hdMac.r + (m2.g - 0.5) * 0.6)); 
#if defined(HD_SCAN) && !defined(HD_MUD)
    hdT.b = min(1.3, pow(hdT.b * 2.1, 2.0) * 0.5);   // malý obrázek trávy je bez hustých stébel plochý, víc kontrastu
#endif
    hdC = g1 * hdHue * (0.35 + hdT.b * 1.75);
    
#ifdef HD_MUD
    hdC = mix(hdC, texture2D(uHdC2, vHdP.xz / 8.0).rgb * vec3(1.45, 1.5, 1.35), soil);
#else
    hdC = mix(hdC, vec3(0.17, 0.115, 0.07) * (0.45 + hdT.b * 1.6), soil);
#endif
    hdRough = 0.95;`,
  glass: `${BASE} hdRough = 0.06 + hdMac.b * 0.05; hdMetal = 0.55; hdC = hdC * 0.8 + vec3(0.05, 0.06, 0.07); hdDn = vec3(hdMac.r - 0.5, hdMac.g - 0.5, hdMac.b - 0.5) * 0.02;`,
  car: `vec4 hdMac = texture2D(uHdM, vHdP.zy * 0.05); hdDn = vec3(0.0); vec3 hdC = mix(vec3(hdLum(diffuse)), diffuse, 0.86); hdC *= 0.8; float dirt = smoothstep(2.6, 0.9, vHdP.y + (hdMac.g - 0.5) * 1.6); hdC = mix(hdC, vec3(0.15, 0.135, 0.115), dirt * 0.5); hdRough = 0.2 + dirt * 0.5; hdMetal = 0.32;`,
  // panelák: spáry mezi panely, okna s rámy, hloubkou, závěsy a odleskem nebe
  facade: `${BASE} hdC = mix(vec3(hdLum(hdC)), hdC, 0.8) * (hdT.b * 2.0) * (0.86 + (hdMac.r - 0.5) * 0.5);
    float low = smoothstep(0.0, 9.0, vHdP.y - uHdQ.w); hdC *= 0.78 + 0.22 * low; hdRough = 0.92;
    if (abs(vHdN.y) < 0.5) {
      vec2 g = vMapUv * 4.0, id = floor(g), f = fract(g), fw = fwidth(g) + 1e-4; vec3 rn = texture2D(uHdM, (id * vec2(0.37, 0.61) + uHdQ.z) * 0.173).rgb; float rv = fract(sin(dot(id + uHdQ.z * 17.0, vec2(12.9898, 78.233))) * 43758.5453);
      float seam = max(smoothstep(0.012 + fw.x, 0.004, min(f.x, 1.0 - f.x)), smoothstep(0.014 + fw.y, 0.005, min(f.y, 1.0 - f.y))); hdC *= 1.0 - seam * 0.38;
      vec2 c = (f - vec2(0.5, 0.52)), hs = vec2(0.27, 0.24), q = abs(c) - hs; float ins = max(q.x, q.y), aa = max(fw.x, fw.y);
      float streak = smoothstep(0.0, 0.03, -c.y - hs.y) * smoothstep(0.34, 0.0, -c.y - hs.y) * smoothstep(0.02, -0.02, q.x); hdC *= 1.0 - streak * 0.22 * (0.4 + hdT.b);
      float sill = smoothstep(aa, -aa, abs(c.x) - hs.x - 0.03) * smoothstep(aa, -aa, abs(c.y + hs.y + 0.018) - 0.018); hdC = mix(hdC, vec3(0.42, 0.42, 0.41), sill);
      float w = smoothstep(aa, -aa, ins);
      if (w > 0.0) {
        vec2 wc = c / hs; float mull = min(abs(wc.x + 0.24) * hs.x, 1.0), edge = -ins, fr = max(smoothstep(0.03 + aa, 0.03 - aa, edge), smoothstep(0.013 + aa, 0.013 - aa, mull));
        // místnost za sklem: posune se podle pohledu, takže má hloubku
        vec3 vd = normalize(vViewPosition); vec2 par = vec2(dot(vd, abs(vHdN.x) > 0.5 ? vHdZ : vHdX), dot(vd, vHdY)) / max(0.25, abs(dot(vd, normalize(vNormal)))) ; vec2 rp = wc * 0.5 + 0.5 - par * 0.22;
        vec3 room = mix(vec3(0.05, 0.05, 0.055), vec3(0.12, 0.105, 0.09), smoothstep(0.0, 1.0, rp.y)) * (0.6 + rv * 0.9);
        float cur = smoothstep(0.02, 0.06, abs(rp.x - 0.5) - 0.5 + 0.13 + rn.x * 0.3); cur *= step(0.3, rv); vec3 curC = mix(vec3(0.6, 0.57, 0.5), vec3(0.42, 0.36, 0.3), fract(rv * 7.0)) * (0.7 + 0.3 * sin(rp.x * 90.0)); 
        room = mix(room, curC * 0.55, cur); float blind = step(0.8, fract(rv * 13.0)) * step(0.35 + rn.y * 0.6, wc.y * 0.5 + 0.5); room = mix(room, vec3(0.45, 0.44, 0.42) * (0.75 + 0.25 * sin(wc.y * 55.0)), blind);
        float sh = smoothstep(0.0, 0.05, hs.y - c.y) * smoothstep(0.0, 0.03, hs.x - abs(c.x)); vec3 frame = vec3(0.62) * (0.55 + 0.45 * sh);
        vec3 wcol = mix(room, frame, fr); hdC = mix(hdC, wcol, w); hdRough = mix(hdRough, mix(0.04, 0.5, fr), w); hdMetal = mix(0.0, 0.0, w); hdDn *= 1.0 - w; hdGlass = w * (1.0 - fr);
        hdDn += (vHdX * 0.0) + vec3(rn.x - 0.5, rn.z - 0.5, rn.y - 0.5) * 0.035 * hdGlass;
      }
    } else hdC = vec3(0.16, 0.155, 0.15) * (0.6 + hdT.b);`,
};
// surf, sytost, síla kresby, síla skvrn, drsnost, zrno
const CLS = {
  asphalt: ['asphalt', 1, 1, 0.26, 1], wall: ['wall', 0.88, 1, 0.05, 1], paver: ['paver', 1, 1, 0.55, 1], cobble: ['cobble', 1, 1, 0.5, 1], brick: ['brick', 1, 1, 0.4, 1], plaster: ['plaster', 0.88, 1, 0.16, 1], concrete: ['concrete', 1, 1, 0.5, 1],
  paint: ['asphalt', 1, 0.75, 0.6, 0.85], soil: ['soil', 1, 1, 0.4, 1], wood: ['wood', 0.85, 0.72, 0.15, 0.85], grain: ['grain', 0.85, 1, 0.3, 1], bark: ['bark', 1, 1, 0.3, 1], tile: ['tile', 0.8, 1, 0.16, 1],
  metal: ['metal', 0.8, 0.8, 0.05, 1], fabric: ['fabric', 0.82, 1, 0.2, 1], leather: ['metal', 0.86, 0.6, 0.2, 1.15], plastic: ['metal', 0.88, 0.4, 0.05, 1.05], leaf: ['leaf', 1, 1, 0.7, 1],
};
const LIGHT = new Set([0xb3a68f, 0xaaa69e]);   // světlé čtvercové dlaždice, ostatní dlažba jsou cihličky
const tmp = new THREE.Color();
const patched = new Set();
let renderer = null;
export const initMaterials = (r) => { renderer = r; };

function patch(mat, mesh, cls, hex, tint, world, ground) {
  const id = cls === 'facade' || cls === 'grass' || cls === 'glass' || cls === 'car' ? cls : 'std';
  let spec = CLS[cls] || ['plaster', 1, 1, 0.3, 1];
  if (cls === 'grass') spec = ['grass', 1, 1, 0, 1];
  if (cls === 'facade') { mat.color.getHSL(hsl, THREE.SRGBColorSpace); spec = [hsl.s > 0.4 && (hsl.h < 0.09 || hsl.h > 0.95) ? 'brick' : 'plaster']; }
  const type = mesh.geometry.type, tri = !(type === 'BoxGeometry' || type === 'PlaneGeometry'), p = mesh.geometry.parameters || {};
  const longz = type === 'BoxGeometry' && (cls === 'grain' || cls === 'wood') && p.depth > p.width * 1.2;
  const surf = SURF[spec[0]], tc = tint ? C(hex) : tmp.set(0xffffff);
  const scan = spec[0] === 'paver' && !LIGHT.has(hex) ? 'brick' : spec[0] === 'brick' ? null : spec[0];
  const u = {
    uHdC: { value: null }, uHdC2: { value: null }, uHdT: { value: null }, uHdM: { value: null }, uHdP: { value: new THREE.Vector4(1 / surf.tile, surf.bump, 0, 0) }, uHdTint: { value: new THREE.Vector4(tc.r, tc.g, tc.b, tint || 0) },
    uHdQ: { value: cls === 'facade' ? new THREE.Vector4(1, 1, (Math.abs(mesh.position.x * 0.731 + mesh.position.z * 0.377) % 1), ground) : cls === 'grass' ? new THREE.Vector4(1, 1, 0, 0) : new THREE.Vector4(spec[1], spec[2], spec[3], spec[4]) },
  };
  // vzorované povrchy bytu mají barvu v textuře, vezme se jejich základní odstín
  if (hex !== undefined && !tint) { const b = C(hex); u.uHdTint.value.set(b.r, b.g, b.b, 1); }
  mat.userData.hdInfo = { surf: spec[0], u, metalness: mat.metalness, env: mat.envMapIntensity };
  const flat = mat.map ? 'vMapUv' : '';
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared, u);
    if (!HD.pbr) return;
    const sc = scan && SCAN.surf(scan), mud = sc && cls === 'grass' && SCAN.now().mud;
    if (sc) { u.uHdC.value = sc.c; u.uHdT.value = sc.n; u.uHdP.value.set(1 / sc.tile, sc.bump, 0, 0); if (mud) u.uHdC2.value = mud; }
    else { u.uHdT.value = surfTexture(renderer, spec[0], quality().tex); u.uHdP.value.set(1 / surf.tile, surf.bump, 0, 0); }
    u.uHdM.value = macroTexture(renderer);
    if (cls === 'grass') u.uHdQ.value.y = HD.erosion ? 1 : 0;
    const def = `${sc ? '#define HD_SCAN\n' : ''}${sc && SCAN.anti(scan) ? '#define HD_ANTI\n' : ''}${mud ? '#define HD_MUD\n' : ''}${world ? '#define HD_WORLD\n' : ''}${tri ? '#define HD_TRI\n' : ''}${longz ? '#define HD_LONGZ\n' : ''}`;
    sh.vertexShader = def + sh.vertexShader.replace('#include <common>', '#include <common>' + PARS_V).replace('#include <project_vertex>', MAIN_V);
    sh.fragmentShader = def + sh.fragmentShader
      .replace('#include <common>', '#include <common>' + PARS_F + (id === 'facade' ? 'float hdGlass = 0.0;' : ''))
      .replace('#include <map_fragment>', `${BODY[id]} diffuseColor.rgb = hdC;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = hdRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = hdMetal;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(normal + (vHdX * hdDn.x + vHdY * hdDn.y + vHdZ * hdDn.z) * uHdP.y * faceDirection);');
    if (id === 'facade') sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularF90 = 1.0; material.specularColor = mix(material.specularColor, vec3(0.16), hdGlass);');
    if (id === 'car') sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor = max(material.specularColor, vec3(0.07));');
  };
  mat.customProgramCacheKey = () => (HD.pbr ? `hd-${id}-${+world}${+tri}${+longz}${flat}${scan && SCAN.surf(scan) ? SCAN.key() + +SCAN.anti(scan) : ''}` : 'toy');
  patched.add(mat); mat.addEventListener('dispose', () => patched.delete(mat));
}

// Projde nově postavený level. ground = výška země, root = skupina levelu.
export function dress(root, ground, inside) {
  const dyn = (o) => { for (let q = o; q && q !== root; q = q.parent) if (q.userData.hdCar) return 'car'; return null; };
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.userData.hdSkip) return;
    const direct = o.parent === root;
    for (const m of [].concat(o.material)) {
      if (!m.isMeshStandardMaterial || m.userData.hdInfo || !m.onBeforeCompile) continue;
      if (m.name === 'FurShell') continue;
      o.userData.hdDyn = !direct;
      let c = classify(o, m, inside); if (!c) continue;
      if (dyn(o) && c[0] === 'plastic') c = m.userData.hd || ['car'];
      if (c[0] === 'steel') continue;
      if (inside && c[0] === 'plaster') c = ['wall', c[1], c[2]];
      else if (c[0] === 'plaster' && direct && (o.rotation.z || o.rotation.x)) c = ['metal'];
      if (c[0] === 'paint' && !(o.geometry.parameters && o.geometry.parameters.height < 0.12)) c = o.geometry.type === 'BoxGeometry' && direct ? ['plaster'] : ['plastic'];
      if (c[0] === 'grass' && o.geometry.type !== 'BoxGeometry') c = ['leaf', 0x4a6a2c, 1];
      patch(m, o, c[0], c[1], c[2], direct && o.geometry.type === 'BoxGeometry' && o.rotation.x === 0 && o.rotation.y === 0 && o.rotation.z === 0, ground);
    }
  });
}
// ---------- drobná kresba pro kusy, které si barvu a tvar řeší samy (bonusy): zrno, nerovnosti a skvrny navíc k jejich materiálu
// povrch: [textura, síla kresby, skvrny, drsnost, nerovnost]
const FINE = {
  snow: ['snow', 0.9, 0.14, 0.5, 1], sand: ['sand', 1, 0.3, 0.4, 1], moon: ['moon', 1, 0.35, 0.3, 1], rock: ['rock', 0.6, 0.4, 0.4, 0.6], soil: ['soil', 0.8, 0.5, 0.3, 0.9], stone: ['concrete', 0.9, 0.4, 0.4, 1], cobble: ['concrete', 0.7, 0.5, 0.5, 0.8],
  grain: ['grain', 0.65, 0.2, 0.4, 0.9], metal: ['metal', 0.5, 0.12, 0.8, 0.8], fabric: ['fabric', 0.55, 0.12, 0.2, 0.8], plaster: ['plaster', 0.55, 0.16, 0.3, 0.8], plastic: ['metal', 0.22, 0.05, 0.45, 0.45],
};
const ERODED = /^(snow|sand|moon|rock|soil)$/, BASE_COMPILE = THREE.Material.prototype.onBeforeCompile;
function fine(o, m) {
  if (m.userData.surf) return m.userData.surf; if (m.transparent || m.vertexColors || m.emissiveMap || m.emissiveIntensity > 0.5 && m.emissive.getHex()) return null;
  m.color.getHSL(hsl, THREE.SRGBColorSpace); if (m.metalness > 0.5) return 'metal'; if (m.map) return 'plastic';
  if (hsl.h > 0.04 && hsl.h < 0.13 && hsl.s > 0.18 && hsl.s < 0.72 && hsl.l > 0.18 && hsl.l < 0.72 && m.roughness >= 0.55 && m.roughness < 0.95) return 'grain';
  return m.roughness >= 0.95 ? 'fabric' : m.roughness >= 0.82 ? 'plaster' : 'plastic';
}
export function detail(root, skip) {
  const walk = (o) => {
    if (o === skip || o.userData.hdPerson || o.userData.fam || o.isSprite || o.isPoints) return;
    if (o.isMesh && !o.isSkinnedMesh) for (const m of [].concat(o.material)) {
      if (!m.isMeshStandardMaterial || m.userData.hdInfo || m.userData.hdFine || m.onBeforeCompile !== BASE_COMPILE || SKIP.test(m.name)) continue;
      const s = fine(o, m); if (!s || s === 'none') continue; const F = FINE[s], big = ERODED.test(s), map = m.map ? 1 : 0, gl = m.userData.glossy || 0;
      const u = { uHdT: { value: null }, uHdM: macro, uHdP: { value: new THREE.Vector4(1 / SURF[F[0]].tile, SURF[F[0]].bump * F[4], 0, 0) }, uHdTint: { value: new THREE.Vector4() }, uHdQ: { value: new THREE.Vector4(1, F[1], F[2], F[3]) } };
      m.userData.hdFine = s;
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, shared, u); if (!HD.pbr) return; u.uHdT.value = surfTexture(renderer, F[0], quality().tex);
        u.uHdP.value.y = SURF[F[0]].bump * F[4] * (big && !HD.erosion ? 0.25 : 1);
        sh.vertexShader = '#define HD_TRI\n' + sh.vertexShader.replace('#include <common>', '#include <common>' + PARS_V).replace('#include <project_vertex>', FINE_V);
        sh.fragmentShader = '#define HD_TRI\n' + sh.fragmentShader.replace('#include <common>', '#include <common>' + PARS_F)
          .replace('#include <color_fragment>', `#include <color_fragment>\n vec4 hdT = hdSample(); vec4 hdMac = texture2D(uHdM, (vHdP.xz + vHdP.y * 0.7) * 0.021); diffuseColor.rgb *= mix(1.0, hdT.b * 2.1, uHdQ.y) * (1.0 + (hdMac.r - 0.5) * uHdQ.z);`)
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor * mix(1.0, 0.45 + hdT.a * 0.75, uHdQ.w), 0.03, 1.0);')
          .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(normal + (vHdX * hdDn.x + vHdY * hdDn.y + vHdZ * hdDn.z) * uHdP.y * faceDirection);');
        if (gl) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n hdPud = max(hdPud, ${gl.toFixed(2)}); hdPudN = hdDn.xz * 0.25;`);
      };
      m.customProgramCacheKey = () => (HD.pbr ? `hdf${map}${gl}` : 'toy');
    }
    for (const c of o.children) walk(c);
  };
  walk(root);
}
const FINE_V = `
#include <project_vertex>
  mat4 hdM = modelMatrix;
#ifdef USE_INSTANCING
  hdM = modelMatrix * instanceMatrix;
#endif
  vHdP = position * vec3(length(hdM[0].xyz), length(hdM[1].xyz), length(hdM[2].xyz)); vHdN = normal;
#ifdef USE_INSTANCING
  vHdP += instanceMatrix[3].xyz * 0.37;
#endif
  mat3 hdR = mat3(viewMatrix) * mat3(hdM); vHdX = normalize(hdR[0]); vHdY = normalize(hdR[1]); vHdZ = normalize(hdR[2]);`;
export function clearPatched() { patched.clear(); }
export function refresh(root) { root.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; }); }
