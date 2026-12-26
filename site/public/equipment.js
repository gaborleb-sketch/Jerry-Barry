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
    'Légère': `<path fill="#64c8f2" d="M6 9l10-6q8 17 16 0l10 6q-8 9 0 15l-4 18-14 3-14-3-4-18Q14 18 6 9Z"/>
      <path d="M11 9l6 10h14l6-10M12 34l12 4 12-4" fill="none" stroke="#286087"/>
      <path d="M15 23l9 5 9-5v6l-9 5-9-5z" fill="#ecffff" stroke-width="1.5"/>`,
    Lourde: `<path fill="#42567d" d="M9 8l8-5h14l8 5-2 34-13 4-13-4Z"/>
      <path fill="#91abce" d="M3 9l10-5 4 12-15 6zM45 9L35 4l-4 12 15 6zM16 4h16l-3 7H19z"/>
      <path fill="#26344c" d="M9 17l15-3 15 3-2 17-13 5-13-5z"/>
      <path stroke="#ffca59" fill="none" stroke-width="4" d="M16 21l8 3 8-3m-16 7 8 3 8-3"/>`,
    Explosive: `<circle cx="33" cy="10" r="7" stroke="#c3d5da" fill="none"/>
      <path d="M14 15V6h13v9m-3-8 14 9 5 13" fill="#939c91" stroke-width="4"/>
      <rect x="6" y="13" width="32" height="32" rx="13" fill="#66814e"/>
      <path d="M9 23h26M8 34h28M17 15l-1 27m11-27 1 27" fill="none" stroke="#2b452e"/>
      <path d="M6 25h32v8H6z" fill="#ff6137" stroke-width="2"/><path d="M12 19l3-2" stroke="#ecffbf"/>`,
    Fumigène: `<path d="M17 18Q0 16 6 7Q9 3 15 6Q23-3 29 6Q40 3 42 11Q43 18 31 16Z" fill="#c6f5ff" stroke-width="2"/>
      <rect x="11" y="15" width="26" height="30" rx="6" fill="#4a8fba"/>
      <path d="M10 19h28M10 39h28" stroke="#95e5f4" stroke-width="4"/>
      <path d="M15 28q4-6 9-2t9-1m-18 9q4-6 9-2t9-1" stroke="#edffff" fill="none"/>`,
    Flashbang: `<path fill="#9bb3c3" d="M13 13V5h15l10 8v14h-6V14Z"/>
      <rect x="10" y="12" width="23" height="32" rx="4" fill="#f3f5dc"/>
      <path d="M12 18h19M12 37h19" stroke-width="5"/>
      <path d="M26 9L10 30h10l-3 13 17-21H24z" fill="#ffcf39" stroke-width="2"/>
      <path d="M40 1v6m-4-3h8" stroke="#fff9cd" stroke-width="3"/>`,
    Molotov: `<path d="M24 13Q9 12 16 2l4 4 5-6q11 13-1 13" fill="#ff7632" stroke-width="2"/>
      <g transform="rotate(19 24 26)"><path d="M19 11h10v10l6 6v16Q24 47 13 43V27l6-6z" fill="#66985e"/>
      <path d="M14 28h20v12H14z" fill="#ffd46a"/><path d="M19 14h12l10 6" stroke="#ffe1aa" stroke-width="4" fill="none"/>
      <path fill="#e24f2e" d="M24 25q-12 14 0 14 8-1 4-10l-3 4z" stroke-width="1.5"/></g>`,
    Kit: `<path d="M15 14V6h18v8" stroke="#fddc78" stroke-width="5" fill="none"/>
      <rect x="2" y="12" width="44" height="30" rx="5" fill="#d99832"/>
      <path fill="#ffe18b" d="M2 23h44v8H2z"/><circle cx="24" cy="27" r="13" fill="#164452"/>
      <path d="M17 27l5 5 9-11" stroke="#6bffd1" fill="none" stroke-width="4"/>`,
    Bombe: `<rect x="5" y="7" width="38" height="36" rx="7" fill="#57607b"/>
      <path d="M13 8v34M35 8v34" stroke="#ff755f" stroke-width="6"/>
      <rect x="10" y="16" width="28" height="18" rx="3" fill="#242136"/>
      <path d="M15 22h5v6h-5zM28 22h5v6h-5zM24 23v.1m0 4v.1" fill="none" stroke="#ffbd66"/>`,
    'Chaussures rapides': `<path d="M11 11l10-4q5 14 12 16l10 5 2 11H7V23z" fill="#ef953b"/>
      <path d="M6 34h39v7H6z" fill="#fff3cd"/><path d="M20 21l6-4m-1 9 6-5" stroke="white"/>
      <path d="M3 16h10M1 22h10M5 28h6" stroke="#ffde55" stroke-width="4"/>`,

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
  const icon=k=>Reliefs.actif()&&pictures[k]?Reliefs.objet(k,()=>dessin(k)):dessin(k); // en relief (stick.js) ou à plat
  function dessin(k){
    const e=document.createElementNS('http://www.w3.org/2000/svg','svg');
    e.setAttribute('viewBox','-1 -1 50 50');
    e.setAttribute('aria-label',nomObjet(k));
    e.setAttribute('class','objetIcon');
    e.innerHTML=art(k);
    return e;
  }
  function worn(v){
    const gear=v.inv.filter(k=>pictures[k]&&!['Jetpack','Kit','Bombe','Chaussures rapides'].includes(k));
    // Le premier objet pend à la ceinture, dans le dos ; le dopé garde ses sangles, plus larges.
    const sangle=i=>i?'M50 38L80 57':v.dope?'M50 38L20 57':'M48 52L30 55';
    return gear.map((k,i)=>k==='Ceinture explosive'?'':
      (pipe(sangle(i),ink,8)+pipe(sangle(i),'#846145',4)+art(k,i?66:v.dope?4:13,v.dope?58:44,i||v.dope?30:27))).join('');
  }
  const pack = `<g class="pack" transform="translate(9 22) scale(.93)" stroke="${ink}" stroke-width="2.5">
    <path d="M25 14L45 22V37L24 36Z" fill="#435776"/>${nozzle}<g transform="translate(15 -4)">${nozzle}</g></g>`;
  return {icon,art,worn,pack,has:k=>Object.hasOwn(pictures,k)};
})();
