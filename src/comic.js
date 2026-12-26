// Komiksové obrázky kreslené jako SVG a přehrávač panelů.
const FUR = {
  lili: { fur: '#e3b574', belly: '#ffffff' },
  faflik: { fur: '#8d8176', belly: '#f4f1ec' },
};

export function hamsterSvg(kind, cx, cy, s = 1, mood = 'happy') {
  const c = FUR[kind];
  const mouth = mood === 'sad'
    ? '<path d="M-6 12 Q0 7 6 12" stroke="#7a5a4a" fill="none" stroke-width="2" stroke-linecap="round"/>'
    : '<path d="M-6 8 Q0 14 6 8" stroke="#7a5a4a" fill="none" stroke-width="2" stroke-linecap="round"/>';
  return `<g transform="translate(${cx},${cy}) scale(${s})">
    <circle cx="-24" cy="-30" r="11" fill="${c.fur}"/><circle cx="24" cy="-30" r="11" fill="${c.fur}"/>
    <circle cx="-24" cy="-30" r="6" fill="#f5a9b8"/><circle cx="24" cy="-30" r="6" fill="#f5a9b8"/>
    <ellipse cx="0" cy="0" rx="40" ry="36" fill="${c.fur}"/>
    ${kind === 'faflik' ? '<rect x="-5" y="-36" width="10" height="24" rx="5" fill="#3d3530"/>' : ''}
    <ellipse cx="0" cy="13" rx="28" ry="22" fill="${c.belly}"/>
    ${kind === 'lili' ? '<circle cx="-14" cy="-19" r="5" fill="#fff"/><circle cx="14" cy="-19" r="5" fill="#fff"/>' : ''}
    <circle cx="-14" cy="-8" r="5.5" fill="#1a1a1a"/><circle cx="14" cy="-8" r="5.5" fill="#1a1a1a"/>
    <circle cx="-12" cy="-10" r="1.8" fill="#fff"/><circle cx="16" cy="-10" r="1.8" fill="#fff"/>
    <ellipse cx="0" cy="2" rx="4" ry="3" fill="#f28ca0"/>
    ${mouth}
    <ellipse cx="-18" cy="34" rx="9" ry="5" fill="#f5b7a6"/><ellipse cx="18" cy="34" rx="9" ry="5" fill="#f5b7a6"/>
  </g>`;
}

// Natálka: dlouhé zrzavé vlasy, o hlavu vyšší, světle fialový top a světle modré džíny. Terezka: tmavé kudrnaté vlasy a růžové šaty.
export function girlSvg(x, groundY, type, scale = 1) {
  const y = groundY - 105 * scale;
  const skin = type === 'curly' ? '#d9a074' : '#fbd9c5';
  const hair = type === 'curly'
    ? [[-16, -8], [16, -8], [-20, 6], [20, 6], [-12, -18], [12, -18], [0, -22], [-22, 20], [22, 20]]
        .map(([a, b]) => `<circle cx="${a}" cy="${b}" r="11" fill="#4a2c20"/>`).join('')
    : '<path d="M-20 -6 Q-22 -24 0 -24 Q22 -24 20 -6 L24 62 L10 62 L10 0 L-10 0 L-10 62 L-24 62 Z" fill="#e58a4e"/>';
  const glasses = type === 'curly' ? '#d6336c' : '#3a2a35';
  const clothes = type === 'curly'
    ? '<path d="M-14 22 L14 22 L24 78 L-24 78 Z" fill="#f08cc4"/><rect x="-14" y="20" width="28" height="14" rx="5" fill="#fff"/>'
    : '<rect x="-14" y="20" width="28" height="34" rx="6" fill="#c9a8ef"/><rect x="-13" y="52" width="26" height="12" rx="3" fill="#9cc9ee"/>';
  // Natálka má dlouhé světle modré džíny, Terezka pod šaty holé nohy
  const leg = type === 'curly' ? skin : '#9cc9ee';
  return `<g transform="translate(${x},${y}) scale(${scale})">
    <rect x="-22" y="24" width="14" height="34" rx="6" fill="#ffb347"/>
    ${hair}
    ${clothes}
    ${type === 'curly' ? `<rect x="-9" y="76" width="7" height="24" fill="${leg}"/><rect x="2" y="76" width="7" height="24" fill="${leg}"/>` : `<rect x="-12" y="60" width="11" height="40" rx="3" fill="${leg}"/><rect x="1" y="60" width="11" height="40" rx="3" fill="${leg}"/>`}
    <rect x="-12" y="98" width="11" height="7" rx="3" fill="#fff" stroke="#bbb"/><rect x="1" y="98" width="11" height="7" rx="3" fill="#fff" stroke="#bbb"/>
    <circle cx="0" cy="0" r="17" fill="${skin}"/>
    ${type === 'curly' ? '<circle cx="-10" cy="-14" r="8" fill="#4a2c20"/><circle cx="8" cy="-15" r="8" fill="#4a2c20"/>' : '<path d="M-17 -4 Q-14 -19 0 -18 Q14 -19 17 -4 Q8 -12 0 -11 Q-8 -12 -17 -4Z" fill="#e58a4e"/>'}
    <circle cx="-6" cy="1" r="5.5" fill="#fff" stroke="${glasses}" stroke-width="2"/><circle cx="6" cy="1" r="5.5" fill="#fff" stroke="${glasses}" stroke-width="2"/>
    <circle cx="-6" cy="1" r="2" fill="#3a2a35"/><circle cx="6" cy="1" r="2" fill="#3a2a35"/>
    <path d="M-4 9 Q0 12 4 9" stroke="#a3524a" fill="none" stroke-width="1.6" stroke-linecap="round"/>
  </g>`;
}

function cageSvg(open) {
  const bars = Array.from({ length: 11 }, (_, i) => `<line x1="${110 + i * 18}" y1="60" x2="${110 + i * 18}" y2="190"/>`).join('');
  const door = open
    ? '<path d="M254 110 L300 96 L300 176 L254 190 Z" fill="#fff8" stroke="#7d8a99" stroke-width="3"/>'
    : '<rect x="218" y="110" width="36" height="80" fill="none" stroke="#7d8a99" stroke-width="3"/>';
  return `<rect x="100" y="188" width="200" height="16" rx="6" fill="#ff8fb8"/>
    <rect x="104" y="170" width="192" height="20" fill="#f3dfb5"/>
    <g stroke="#9aa7b5" stroke-width="2.5">${bars}</g>
    <rect x="104" y="60" width="192" height="130" rx="10" fill="none" stroke="#7d8a99" stroke-width="4"/>
    ${door}`;
}

const wrap = (bg, inner) => `<svg viewBox="0 0 400 240" xmlns="http://www.w3.org/2000/svg"><rect width="400" height="240" fill="${bg}"/>${inner}</svg>`;

export function titleArt() {
  return wrap('#fff3e2',
    `<ellipse cx="200" cy="212" rx="170" ry="16" fill="#ffd9a8"/>
     ${hamsterSvg('lili', 130, 150, 1.35)}
     ${hamsterSvg('faflik', 270, 142, 1.6)}`);
}

export function portrait(kind) {
  return `<svg viewBox="0 0 200 170" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="100" cy="150" rx="70" ry="10" fill="#ffe3ee"/>
    ${hamsterSvg(kind, 100, 90, kind === 'lili' ? 1.45 : 1.75)}</svg>`;
}

export function introPanels(kind, name) {
  const she = kind === 'lili';
  return [
    {
      svg: wrap('#dff1ff',
        `<rect x="0" y="200" width="400" height="40" fill="#e8c9a0"/>
         <rect x="270" y="40" width="90" height="162" rx="4" fill="#b98556"/><circle cx="284" cy="124" r="5" fill="#f4d35e"/>
         <text x="40" y="52" font-size="26" font-weight="800" fill="#d6336c" font-family="sans-serif">7:40</text>
         ${girlSvg(125, 202, 'straight', 1.2)}${girlSvg(205, 202, 'curly', 0.92)}`),
      text: 'Ráno. Natálka a Terezka spěchají do školy.',
    },
    {
      svg: wrap('#ffe6ef', `${cageSvg(false)}${hamsterSvg(kind, 170, 150, 0.8, 'sad')}`),
      text: she ? `Doma zůstala jen ${name}. A strašně se jí stýská.` : `Doma zůstal jen ${name}. A strašně se mu stýská.`,
    },
    {
      svg: wrap('#ffe6ef', `${cageSvg(true)}${hamsterSvg(kind, 190, 150, 0.8)}
        <text x="318" y="80" font-size="44" font-weight="900" fill="#d6336c" font-family="sans-serif">!</text>`),
      text: 'Jenže dvířka klece zůstala pootevřená...',
    },
    {
      svg: wrap('#fff3c4',
        `<g stroke="#ffd35c" stroke-width="10">${Array.from({ length: 12 }, (_, i) => {
          const a = i * Math.PI / 6;
          return `<line x1="${200 + Math.cos(a) * 70}" y1="${125 + Math.sin(a) * 70}" x2="${200 + Math.cos(a) * 260}" y2="${125 + Math.sin(a) * 260}"/>`;
        }).join('')}</g>${hamsterSvg(kind, 200, 128, 1.7)}`),
      text: `„Jdu holky najít!“ A velké dobrodružství může začít.`,
    },
  ];
}

// Bonus 1: mapa cesty z Prahy do Lemešan a klec s kolečkem.
export function tripPanels() {
  const X = (lon) => 10 + (lon - 12) * 35.8, Y = (lat) => 22 + (51.1 - lat) * 58.8;
  const poly = (pts) => pts.map(([lo, la]) => `${X(lo).toFixed(1)},${Y(la).toFixed(1)}`).join(' ');
  const CZ = [[12.1, 50.25], [13.0, 50.5], [14.3, 51.05], [14.9, 50.87], [15.3, 51.0], [16.3, 50.65], [16.9, 50.45], [17.0, 50.25], [17.7, 50.3], [18.85, 49.52], [18.55, 49.5], [18.1, 49.05], [17.2, 48.85], [16.95, 48.6], [16.1, 48.75], [15.0, 49.0], [14.7, 48.6], [14.0, 48.6], [13.5, 48.95], [12.7, 49.4], [12.4, 49.8]];
  const SK = [[16.95, 48.6], [17.2, 48.85], [18.1, 49.05], [18.55, 49.5], [18.85, 49.52], [19.5, 49.6], [19.8, 49.2], [20.6, 49.4], [21.6, 49.45], [22.55, 49.08], [22.15, 48.4], [21.7, 48.35], [20.5, 48.55], [19.9, 48.15], [18.8, 48.05], [18.7, 47.76], [17.8, 47.75], [17.1, 48.0]];
  // města na trase: [jméno, délka, šířka, posun popisku x, y]
  const ROUTE = [['Praha', 14.42, 50.08, -8, -9], ['Hradec Králové', 15.83, 50.21, -18, -9], ['Olomouc', 17.25, 49.59, -40, 14], ['Žilina', 18.74, 49.22, -14, 15], ['Poprad', 20.3, 49.06, -16, 15], ['Prešov', 21.24, 49.0, -4, -8], ['Lemešany', 21.27, 48.85, -16, 19]];
  const path = 'M' + ROUTE.map(([, lo, la]) => `${X(lo).toFixed(1)} ${Y(la).toFixed(1)}`).join(' L');
  const dots = ROUTE.map(([n, lo, la, dx, dy], i) => {
    const end = i === 0 || i === ROUTE.length - 1;
    return `<circle cx="${X(lo)}" cy="${Y(la)}" r="${end ? 5 : 3.2}" fill="${end ? '#d6336c' : '#fff'}" stroke="#3a2a35" stroke-width="1.5"/>
      <text x="${X(lo) + dx}" y="${Y(la) + dy}" font-size="${end ? 13 : 9.5}" font-weight="${end ? 900 : 700}" fill="#3a2a35" font-family="sans-serif">${n}</text>`;
  }).join('');
  const map = wrap('#cfe9ff',
    `<polygon points="${poly(CZ)}" fill="#bfe5a8" stroke="#6aa35a" stroke-width="2" stroke-linejoin="round"/>
     <polygon points="${poly(SK)}" fill="#ffe3a3" stroke="#c9a04a" stroke-width="2" stroke-linejoin="round"/>
     <text x="${X(14.9)}" y="${Y(49.45)}" font-size="15" font-weight="900" fill="#5c8f4e" font-family="sans-serif" opacity=".8">Česko</text>
     <text x="${X(17.9)}" y="${Y(48.42)}" font-size="15" font-weight="900" fill="#b08a34" font-family="sans-serif" opacity=".8">Slovensko</text>
     <path id="trip-route" d="${path}" fill="none" stroke="#3b2fd6" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1">
       <animate attributeName="stroke-dashoffset" from="1" to="0" begin="0.5s" dur="4.5s" fill="freeze"/>
     </path>
     ${dots}
     <g>
       <rect x="-9" y="-9" width="18" height="7" rx="2.5" fill="#2f9e44" stroke="#fff" stroke-width="1.2"/><rect x="-5" y="-13" width="9" height="5" rx="2" fill="#2f9e44" stroke="#fff" stroke-width="1.2"/>
       <circle cx="-5" cy="-2" r="2.4" fill="#1d1f22"/><circle cx="5" cy="-2" r="2.4" fill="#1d1f22"/>
       <animateMotion begin="0.5s" dur="4.5s" fill="freeze" path="${path}"/>
     </g>
     <rect x="262" y="196" width="128" height="34" rx="10" fill="#fff" stroke="#3a2a35" stroke-width="2"/>
     <text x="326" y="218" text-anchor="middle" font-size="14" font-weight="900" fill="#d6336c" font-family="sans-serif">610 km · 6 h 50</text>`);
  const wheel = `<g transform="translate(168,124)"><circle r="46" fill="#e9f6ff" stroke="#74c0fc" stroke-width="7"/>
    ${Array.from({ length: 8 }, (_, i) => `<line x1="0" y1="0" x2="${Math.cos(i * Math.PI / 4) * 44}" y2="${Math.sin(i * Math.PI / 4) * 44}" stroke="#a5d8ff" stroke-width="3"/>`).join('')}
    <circle r="5" fill="#74c0fc"/><animateTransform attributeName="transform" type="rotate" from="0" to="-360" dur="2.4s" repeatCount="indefinite" additive="sum"/></g>`;
  const cageArt = wrap('#ffe6ef',
    `${cageSvg(false).replace(/<rect x="218"[^>]*>/, '')}
     ${wheel}
     ${hamsterSvg('lili', 168, 152, 0.42)}
     <path d="M232 188 L232 150 L256 132 L280 150 L280 188 Z" fill="#c98b52" stroke="#7a4a2c" stroke-width="2"/><path d="M246 188 L246 168 Q256 158 266 168 L266 188 Z" fill="#4a2c20"/>
     ${hamsterSvg('faflik', 256, 174, 0.3)}
     <rect x="120" y="70" width="12" height="46" rx="5" fill="#9fd8ff" stroke="#4d9ad6" stroke-width="2"/><rect x="124" y="114" width="4" height="12" fill="#8c97a1"/>`);
  const pileArt = (x, y, k = 1) => `<g transform="translate(${x},${y}) scale(${k})"><circle cx="-13" cy="2" r="13" fill="#e2c489"/><circle cx="12" cy="3" r="12" fill="#d9b876"/><circle cx="0" cy="-8" r="15" fill="#edd6a4"/><path d="M-20 12 l-7 6 M18 12 l8 5 M2 -22 l3 -8" stroke="#b8935a" stroke-width="2.5" stroke-linecap="round"/></g>`;
  const tip = (x, label, art) => `<rect x="${x}" y="54" width="112" height="148" rx="14" fill="#fff" stroke="#3a2a35" stroke-width="2.5"/>${art}
    <text x="${x + 56}" y="190" text-anchor="middle" font-size="${label.length > 9 ? 12.5 : 15}" font-weight="900" fill="#d6336c" font-family="sans-serif">${label}</text>`;
  const rules = wrap('#fff4d6',
    `<text x="200" y="38" text-anchor="middle" font-size="19" font-weight="900" fill="#3a2a35" font-family="sans-serif">Pozor na piliny!</text>
     ${tip(20, 'Uhni', `${pileArt(58, 128, 0.8)}${hamsterSvg('lili', 100, 132, 0.26)}<path d="M72 96 q16 -16 30 0" fill="none" stroke="#4dabf7" stroke-width="4" stroke-linecap="round"/><path d="M96 90 l8 7 l-10 3 z" fill="#4dabf7"/>`)}
     ${tip(144, 'Přeskoč', `${pileArt(200, 142, 0.8)}${hamsterSvg('faflik', 200, 96, 0.26)}<path d="M168 128 q32 -62 64 0" fill="none" stroke="#4dabf7" stroke-width="4" stroke-linecap="round" stroke-dasharray="6 7"/>`)}
     ${tip(268, 'Rozbij otočkou', `<g opacity="0.75">${pileArt(302, 112, 0.35)}${pileArt(348, 104, 0.3)}${pileArt(296, 148, 0.3)}${pileArt(352, 146, 0.35)}</g>${hamsterSvg('lili', 324, 128, 0.26)}<path d="M300 128 a24 24 0 1 1 10 20" fill="none" stroke="#f06595" stroke-width="4" stroke-linecap="round"/><path d="M304 152 l9 -6 l1 11 z" fill="#f06595"/>`)}`);
  return [
    { svg: map, text: 'Z Prahy do Lemešan je to 610 kilometrů. Skoro sedm hodin v autě!' },
    { svg: cageArt, text: 'Co budou křečci celou cestu dělat? Přece běhat v kolečku!' },
    { svg: rules, text: 'Pozor na chuchvalce pilin! Uhni jim do strany, přeskoč je, nebo je rozbij otočkou. Sbírej semínka, mrkev vrací srdíčko.' },
  ];
}

export function playComic(panels, onDone) {
  const art = document.getElementById('comic-art');
  const text = document.getElementById('comic-text');
  const next = document.getElementById('comic-next');
  let i = 0;
  const show = () => {
    art.innerHTML = panels[i].svg;
    const svg = art.querySelector('svg');
    if (svg && svg.setCurrentTime) svg.setCurrentTime(0);   // animace v obrázku začne od začátku
    text.textContent = panels[i].text;
    next.textContent = i === panels.length - 1 ? 'Jdeme na to!' : 'Dál';
  };
  next.onclick = () => {
    i++;
    if (i >= panels.length) { next.onclick = null; onDone(); } else show();
  };
  show();
}
