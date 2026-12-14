// SVG en unités de 48. Les mêmes dessins servent aux cartes, au terrain et aux accessoires portés.
const Equipment = (() => {
  const ink = '#101c2a';
  const pipe = (d, color, w) => `<path fill="none" stroke="${color}" stroke-width="${w}" d="${d}"/>`;
  const nozzle = `<path fill="#435776" d="M5 32h12l2 6H3z"/>
    <rect x="4" y="5" width="14" height="29" rx="6" fill="#68c7f5"/>
    <path d="M7 13v12" stroke="white" fill="none"/><path d="M4 23h14v6H4z" fill="#34648b"/>
    <path d="M8 3h6v5H8z" fill="#ffc552"/>`;
  const tanks = nozzle + '<g transform="translate(26 0)">' + nozzle + '</g>';
  const thrust = '<path fill="#ff812b" stroke="none" d="M5 38h12l-6 10zM31 38h12l-6 10z"/><path stroke="#fff299" d="M11 38v5m26-5v5"/>';
  const cable = 'M13 40C2 45 4 25 6 19C10 1 43-2 43 17S16 34 12 23C7 8 34 2 37 15Q40 25 22 26L14 30Q25 37 35 41';
  const wire = 'M2 32C10-4 23 14 14 27S0 20 17 16S35 34 23 34S23 9 34 13S43 33 35 32S39 17 46 16';
  const pictures = {
    Dopant: `<g transform="rotate(36 24 24)"><rect x="16" y="11" width="16" height="25" rx="4" fill="#d4f9ff"/>
      <path d="M12 11h24M18 3h12M24 3v8M24 36v12"/><path d="M18 20h12v13H18z" stroke="none" fill="#ae49ff"/>
      <path d="M17 17h5m-5 5h4m-4 5h5"/></g><path fill="#f3ff7c" d="M34 22l-9 13h7l-4 10 14-16h-8z"/>`,
    'Trousse de soins': `<path d="M16 13V6h16v7" stroke-width="5" stroke="#92b5c8" fill="none"/>
      <rect x="2" y="11" width="44" height="32" rx="7" fill="#bf3047"/>
      <rect x="2" y="10" width="44" height="24" rx="5" fill="#ff5352"/>
      <path stroke="white" stroke-width="6" d="M24 16v14M17 23h14"/>
      <path d="M7 33h5v5H7zm29 0h5v5h-5z" fill="#ffe1a0"/>`,
    Lasso: pipe(cable,ink,8)+pipe(cable,'#cd7530',5)+pipe(cable,'#ffe29a',2.4)+'<path fill="#da5332" d="M9 29l8-6 6 6-10 6z"/>',
    'Barbelés': `<path fill="#677785" d="M3 8h6v32H3zm36 0h6v32h-6z"/>`+
      pipe(wire,ink,6)+pipe(wire,'#d7eaf6',2.8)+pipe('M4 24h40',ink,4)+pipe('M4 24h40','#95adcb',1.7)+
      '<path fill="#fff" stroke-width="1.5" d="M8 7l7 6 7-5-4 7 4 6-8-4-7 4 5-7zm18 19 6 4 7-5-4 8 4 6-7-4-7 4 4-7z"/>',
    Mine: `<ellipse cx="24" cy="31" rx="22" ry="12" fill="#24354a"/>
      <ellipse cx="24" cy="25" rx="22" ry="13" fill="#586b7b"/>
      <ellipse cx="24" cy="23" rx="19" ry="11" stroke-dasharray="6 5" stroke="#ffd04f" fill="#243445" stroke-width="4"/>
      <ellipse class="sensor" cx="24" cy="20" rx="11" ry="8" fill="#ff3d39"/>
      <path d="M19 18l6-2" stroke="#fff4d9"/>`,
    Caisse: '<image href="/crate.svg" width="48" height="48"/>',
    'Outil de brèche': `<path d="M4 37L24 19Q20 4 35 3L30 12L37 18L45 10Q46 28 30 26L12 45Z" fill="#c6dee9"/>
      <path fill="#ff922d" d="M3 38l14-15 9 9-14 14z"/><path d="M10 32l5 5m-1-10 5 5"/>`,
    Jetpack: '<rect x="12" y="11" width="24" height="19" fill="#385273"/>'+tanks+thrust,
    Taser: `<path fill="#464f64" d="M5 10h34v18H23l-6 16H5l5-18H4z"/><path d="M39 13h6m-6 10h6" stroke="#a9f8ff" stroke-width="4"/>
      <path fill="#ffcd38" d="M3 9h36v14H3z"/><path d="M8 13v5m5-5v5"/><path fill="#e1ffff" d="M30 3L17 19h8l-4 12 15-17h-9z"/>`,
    'Ceinture explosive': `<rect x="1" y="15" width="46" height="20" rx="5" fill="#6c4550"/>
      <path fill="#ee493e" d="M5 9h9v31H5zm29 0h9v31h-9z"/><path d="M6 14h7m22 0h7M6 34h7m22 0h7" stroke="#ffaf66"/>
      <rect x="14" y="12" width="20" height="25" rx="4" fill="#31455d"/><path fill="#ffd653" d="M24 14L15 31h18z"/><path d="M24 22v3m0 3v.2"/>`
  };
  function art(k,x=0,y=0,size=48) {
    return `<g transform="translate(${x} ${y}) scale(${size/48})" stroke="${ink}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${pictures[k]||''}</g>`;
  }
  function icon(k){
    const e=document.createElementNS('http://www.w3.org/2000/svg','svg');
    e.setAttribute('viewBox','-1 -1 50 50');
    e.setAttribute('aria-label',nomObjet(k));
    e.setAttribute('class','objetIcon');
    e.innerHTML=art(k);
    return e;
  }
  function worn(v){
    const gear=v.inv.filter(k=>pictures[k]&&k!=='Jetpack');
    return gear.map((k,i)=>k==='Ceinture explosive'?'':
      (pipe(i?'M50 38L80 57':'M50 38L20 57',ink,8)+pipe(i?'M50 38L80 57':'M50 38L20 57','#846145',4)+art(k,i?66:4,v.dope?58:45,30))).join('');
  }
  const pack = `<g class="pack" transform="translate(9 22) scale(.93)" stroke="${ink}" stroke-width="2.5">
    <path d="M25 14L45 22V37L24 36Z" fill="#435776"/>${nozzle}<g transform="translate(15 -4)">${nozzle}</g></g>`;
  return {icon,art,worn,pack};
})();
