/* ============================================================
   Crisp SVG Weather Icons (WU iconCode + WMO Code + Moon Phase)
   ============================================================ */
window.MeteoIcons = (function () {
  const SVGS = {
    sun: `<svg viewBox="0 0 64 64" fill="none">
      <circle cx="32" cy="32" r="12" fill="#fbbf24" />
      <g stroke="#fbbf24" stroke-width="3.2" stroke-linecap="round">
        <line x1="32" y1="8" x2="32" y2="14"/><line x1="32" y1="50" x2="32" y2="56"/>
        <line x1="8" y1="32" x2="14" y2="32"/><line x1="50" y1="32" x2="56" y2="32"/>
        <line x1="15" y1="15" x2="19.5" y2="19.5"/><line x1="44.5" y1="44.5" x2="49" y2="49"/>
        <line x1="49" y1="15" x2="44.5" y2="19.5"/><line x1="19.5" y1="44.5" x2="15" y2="49"/>
      </g>
    </svg>`,
    moon: `<svg viewBox="0 0 64 64" fill="none">
      <path d="M44.5 39.5A17 17 0 0 1 24.5 19.5a17 17 0 1 0 20 20Z" fill="#a5b4fc" stroke="#818cf8" stroke-width="2" stroke-linejoin="round"/>
      <circle cx="44" cy="18" r="2" fill="#e0e7ff"/><circle cx="50" cy="26" r="1.4" fill="#c7d2fe"/>
    </svg>`,
    partlyDay: `<svg viewBox="0 0 64 64" fill="none">
      <circle cx="24" cy="24" r="9.5" fill="#fbbf24"/>
      <g stroke="#fbbf24" stroke-width="2.5" stroke-linecap="round">
        <line x1="24" y1="8" x2="24" y2="11"/><line x1="8" y1="24" x2="11" y2="24"/>
        <line x1="13" y1="13" x2="15.5" y2="15.5"/><line x1="35" y1="13" x2="32.5" y2="15.5"/>
      </g>
      <path d="M21 46h25a9 9 0 0 0 1.4-17.88A12 12 0 0 0 24.3 25.4 10 10 0 0 0 21 46Z" fill="#cbd5e1" stroke="#94a3b8" stroke-width="1.8"/>
    </svg>`,
    partlyNight: `<svg viewBox="0 0 64 64" fill="none">
      <path d="M33 17a10 10 0 0 1-11 11 10 10 0 1 0 11-11Z" fill="#a5b4fc"/>
      <path d="M20 47h26a9 9 0 0 0 1.4-17.88A12 12 0 0 0 24.3 26.4 10 10 0 0 0 20 47Z" fill="#94a3b8" stroke="#64748b" stroke-width="1.8"/>
    </svg>`,
    cloudy: `<svg viewBox="0 0 64 64" fill="none">
      <path d="M18 44h28a10 10 0 0 0 1.8-19.84A13.5 13.5 0 0 0 21.5 22 11 11 0 0 0 18 44Z" fill="#94a3b8" stroke="#cbd5e1" stroke-width="1.8"/>
      <path d="M25 48h24a7.5 7.5 0 0 0 1.2-14.9A10 10 0 0 0 30.8 31.4 8.5 8.5 0 0 0 25 48Z" fill="#cbd5e1" opacity="0.9"/>
    </svg>`,
    fog: `<svg viewBox="0 0 64 64" fill="none">
      <path d="M17 34h30a8.5 8.5 0 0 0 1.3-16.9A11.5 11.5 0 0 0 25.8 15.5 9.5 9.5 0 0 0 17 34Z" fill="#94a3b8"/>
      <g stroke="#cbd5e1" stroke-width="3" stroke-linecap="round">
        <line x1="14" y1="42" x2="50" y2="42"/><line x1="18" y1="49" x2="46" y2="49"/><line x1="22" y1="56" x2="42" y2="56"/>
      </g>
    </svg>`,
    rain: `<svg viewBox="0 0 64 64" fill="none">
      <path d="M17 38h29a9.5 9.5 0 0 0 1.6-18.85A13 13 0 0 0 22.3 17.3 10.5 10.5 0 0 0 17 38Z" fill="#94a3b8" stroke="#cbd5e1" stroke-width="1.6"/>
      <g stroke="#38bdf8" stroke-width="3" stroke-linecap="round">
        <line x1="23" y1="44" x2="20" y2="53"/><line x1="33" y1="44" x2="30" y2="55"/><line x1="43" y1="44" x2="40" y2="53"/>
      </g>
    </svg>`,
    drizzle: `<svg viewBox="0 0 64 64" fill="none">
      <path d="M17 38h29a9.5 9.5 0 0 0 1.6-18.85A13 13 0 0 0 22.3 17.3 10.5 10.5 0 0 0 17 38Z" fill="#cbd5e1"/>
      <g stroke="#38bdf8" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="1 5">
        <line x1="24" y1="44" x2="22" y2="54"/><line x1="34" y1="44" x2="32" y2="54"/><line x1="44" y1="44" x2="42" y2="54"/>
      </g>
    </svg>`,
    snow: `<svg viewBox="0 0 64 64" fill="none">
      <path d="M17 37h29a9.5 9.5 0 0 0 1.6-18.85A13 13 0 0 0 22.3 16.3 10.5 10.5 0 0 0 17 37Z" fill="#cbd5e1"/>
      <g fill="#e0f2fe">
        <circle cx="23" cy="46" r="2.6"/><circle cx="33" cy="51" r="2.6"/><circle cx="43" cy="46" r="2.6"/>
        <circle cx="28" cy="55" r="2"/><circle cx="38" cy="55" r="2"/>
      </g>
    </svg>`,
    storm: `<svg viewBox="0 0 64 64" fill="none">
      <path d="M17 37h29a9.5 9.5 0 0 0 1.6-18.85A13 13 0 0 0 22.3 16.3 10.5 10.5 0 0 0 17 37Z" fill="#64748b" stroke="#94a3b8" stroke-width="1.6"/>
      <polygon points="34,37 26,49 32,49 29,59 41,45 34,45" fill="#fbbf24"/>
      <line x1="20" y1="44" x2="18" y2="52" stroke="#38bdf8" stroke-width="2.6" stroke-linecap="round"/>
      <line x1="45" y1="44" x2="43" y2="52" stroke="#38bdf8" stroke-width="2.6" stroke-linecap="round"/>
    </svg>`,
    wind: `<svg viewBox="0 0 64 64" fill="none" stroke="#38bdf8" stroke-width="3.2" stroke-linecap="round">
      <path d="M10 26h28a6 6 0 1 0-6-6"/>
      <path d="M10 35h38a6 6 0 1 1-6 6"/>
      <path d="M14 44h18a5 5 0 1 1-5 5"/>
    </svg>`
  };

  function fromWuCode(code, isNight) {
    const c = Number(code);
    if ([0, 1, 2, 3, 4, 37, 38, 47].includes(c)) return SVGS.storm;
    if ([5, 6, 7, 13, 14, 15, 16, 17, 18, 41, 42, 43, 46].includes(c)) return SVGS.snow;
    if ([8, 9, 10, 11].includes(c)) return SVGS.drizzle;
    if ([12, 39, 40, 45].includes(c)) return SVGS.rain;
    if ([19, 20, 21, 22].includes(c)) return SVGS.fog;
    if ([23, 24].includes(c)) return SVGS.wind;
    if ([26].includes(c)) return SVGS.cloudy;
    if ([27, 29, 33].includes(c)) return SVGS.partlyNight;
    if ([28, 30, 34].includes(c)) return SVGS.partlyDay;
    if ([31].includes(c)) return SVGS.moon;
    if ([32, 36].includes(c)) return SVGS.sun;
    return isNight ? SVGS.partlyNight : SVGS.cloudy;
  }

  function fromWmoCode(code, isNight) {
    const c = Number(code);
    if (c === 0) return isNight ? SVGS.moon : SVGS.sun;
    if (c === 1 || c === 2) return isNight ? SVGS.partlyNight : SVGS.partlyDay;
    if (c === 3) return SVGS.cloudy;
    if (c === 45 || c === 48) return SVGS.fog;
    if ([51, 53, 55, 56, 57].includes(c)) return SVGS.drizzle;
    if ([61, 63, 65, 66, 67, 80, 81, 82].includes(c)) return SVGS.rain;
    if ([71, 73, 75, 77, 85, 86].includes(c)) return SVGS.snow;
    if ([95, 96, 99].includes(c)) return SVGS.storm;
    return SVGS.cloudy;
  }

  function wmoLabel(code) {
    const map = {
      0: 'Jasno', 1: 'Převážně jasno', 2: 'Polojasno', 3: 'Zataženo',
      45: 'Mlha', 48: 'Mrznoucí mlha',
      51: 'Slabé mrholení', 53: 'Mrholení', 55: 'Husté mrholení',
      56: 'Mrznoucí mrholení', 57: 'Silné mrznoucí mrholení',
      61: 'Slabý déšť', 63: 'Déšť', 65: 'Silný déšť',
      66: 'Mrznoucí déšť', 67: 'Silný mrznoucí déšť',
      71: 'Slabé sněžení', 73: 'Sněžení', 75: 'Silné sněžení', 77: 'Sněhová zrna',
      80: 'Dešťové přeháňky', 81: 'Silnější přeháňky', 82: 'Prudké přeháňky',
      85: 'Sněhové přeháňky', 86: 'Silné sněhové přeháňky',
      95: 'Bouřka', 96: 'Bouřka s krupobitím', 99: 'Silná bouřka s kroupami'
    };
    return map[Number(code)] || 'Oblačno';
  }

  function moonSvg(phaseDay) {
    const day = Number(phaseDay) || 15;
    // Simple crisp lunar disc representation based on lunar cycle 0..29.5
    const phase = (day % 29.53) / 29.53;
    const isWaxing = phase < 0.5;
    const lit = Math.abs(0.5 - phase) * 2; // 1 at new, 0 at full
    const rx = Math.max(0.5, Math.abs(1 - lit * 2) * 16);
    const sweep1 = isWaxing ? 1 : 0;
    const sweep2 = (phase < 0.25 || phase > 0.75) ? (isWaxing ? 0 : 1) : (isWaxing ? 1 : 0);
    return `<svg viewBox="0 0 40 40" fill="none">
      <circle cx="20" cy="20" r="16" fill="#1e293b" stroke="#64748b" stroke-width="1.5"/>
      <path d="M20 4 A16 16 0 0 ${sweep1} 20 36 A${rx.toFixed(1)} 16 0 0 ${sweep2} 20 4 Z" fill="#e2e8f0"/>
    </svg>`;
  }

  return { fromWuCode, fromWmoCode, wmoLabel, moonSvg };
})();
