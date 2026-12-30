/* ============================================================
   API Klient (CZ): Weather Underground PWS v2 + WU v3 cs-CZ + Open-Meteo
   ============================================================ */
window.MeteoAPI = (function () {
  const LOCAL_CFG = (typeof window !== 'undefined' && window.METEO_LOCAL_CONFIG) || {};
  const PROD_PROXY_BASE = 'https://weather.mzapdata.com/api/weather';
  const DEFAULTS = {
    stationId: LOCAL_CFG.stationId || 'ISKALI85',
    apiKey: LOCAL_CFG.apiKey || '',
    windUnit: 'kmh', // 'kmh' nebo 'ms' (české jednotky vždy metrické: °C, hPa, mm)
    refreshSec: 60
  };

  function getProxyBase() {
    if (LOCAL_CFG.proxyUrl) return LOCAL_CFG.proxyUrl;
    if (typeof location === 'undefined') return PROD_PROXY_BASE;
    const host = location.hostname || '';
    // V ostrém Cloudflare Pages nasazení použij stejný origin (/api/weather)
    if (
      (location.protocol === 'https:' || location.protocol === 'http:') &&
      host !== 'appassets.androidplatform.net' &&
      host !== 'localhost' &&
      host !== '127.0.0.1'
    ) {
      return '/api/weather';
    }
    // Android WebView (appassets.androidplatform.net) i lokální otevření bez vlastního klíče využijí veřejnou proxy
    return PROD_PROXY_BASE;
  }

  function useDirectApi(cfg) {
    return Boolean(cfg && cfg.apiKey && cfg.apiKey.trim());
  }

  function hasApiOrProxy(cfg) {
    return useDirectApi(cfg) || Boolean(getProxyBase());
  }

  function buildWuUrl(type, cfg, extraParams = {}) {
    if (useDirectApi(cfg)) {
      const st = encodeURIComponent(cfg.stationId);
      const key = encodeURIComponent(cfg.apiKey.trim());
      switch (type) {
        case 'current':
          return `https://api.weather.com/v2/pws/observations/current?stationId=${st}&format=json&units=m&numericPrecision=decimal&apiKey=${key}`;
        case 'today':
          return `https://api.weather.com/v2/pws/observations/all/1day?stationId=${st}&format=json&units=m&numericPrecision=decimal&apiKey=${key}`;
        case 'hourly7day':
          return `https://api.weather.com/v2/pws/observations/hourly/7day?stationId=${st}&format=json&units=m&numericPrecision=decimal&apiKey=${key}`;
        case 'daily7day':
          return `https://api.weather.com/v2/pws/dailysummary/7day?stationId=${st}&format=json&units=m&numericPrecision=decimal&apiKey=${key}`;
        case 'history':
          return `https://api.weather.com/v2/pws/history/all?stationId=${st}&format=json&units=m&date=${encodeURIComponent(extraParams.date)}&numericPrecision=decimal&apiKey=${key}`;
        case 'forecast':
          return `https://api.weather.com/v3/wx/forecast/daily/5day?geocode=${extraParams.lat},${extraParams.lon}&format=json&units=m&language=cs-CZ&apiKey=${key}`;
      }
    }
    const qs = new URLSearchParams({ type, stationId: cfg.stationId });
    Object.entries(extraParams).forEach(([k, v]) => {
      if (v != null) qs.set(k, String(v));
    });
    return `${getProxyBase()}?${qs.toString()}`;
  }

  const STORAGE_KEY = 'iskali85_meteo_cz_v2';

  function getConfig() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return { ...DEFAULTS, ...saved };
    } catch (_) {
      return { ...DEFAULTS };
    }
  }

  function saveConfig(partial) {
    const next = { ...getConfig(), ...partial };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  }

  function resetConfig() {
    localStorage.removeItem(STORAGE_KEY);
    return { ...DEFAULTS };
  }

  function unitBag(obs) {
    if (!obs) return {};
    return obs.metric || {};
  }

  function windUnitLabel(windUnit) {
    return windUnit === 'ms' ? 'm/s' : 'km/h';
  }

  function formatSpeedVal(kmh, windUnit) {
    if (kmh == null || Number.isNaN(Number(kmh))) return null;
    const v = Number(kmh);
    return windUnit === 'ms' ? +(v / 3.6).toFixed(1) : +v.toFixed(1);
  }

  function cardinalFromDeg(deg) {
    if (deg == null || Number.isNaN(Number(deg))) return '--';
    const dirs = ['S', 'SSV', 'SV', 'VSV', 'V', 'VJV', 'JV', 'JJV', 'J', 'JJZ', 'JZ', 'ZJZ', 'Z', 'ZSZ', 'SZ', 'SSZ'];
    return dirs[Math.round(((Number(deg) % 360) / 22.5)) % 16];
  }

  function translateWuWindDir(card) {
    if (!card) return '';
    return String(card)
      .replace(/N/g, 'S').replace(/E/g, 'V').replace(/S/g, (m, off, s) => s === 'S' ? 'J' : m) // handled cleanly below
      ;
  }

  function wuCardinalToCz(card) {
    if (!card) return '';
    const map = {
      N: 'S', NNE: 'SSV', NE: 'SV', ENE: 'VSV', E: 'V', ESE: 'VJV', SE: 'JV', SSE: 'JJV',
      S: 'J', SSW: 'JJZ', SW: 'JZ', WSW: 'ZJZ', W: 'Z', WNW: 'ZSZ', NW: 'SZ', NNW: 'SSZ'
    };
    return map[String(card).toUpperCase()] || card;
  }

  function beaufort(speedKmh) {
    const kmh = Number(speedKmh || 0);
    if (kmh < 1) return { scale: 0, label: 'Bezvětří' };
    if (kmh < 6) return { scale: 1, label: 'Vánek' };
    if (kmh < 12) return { scale: 2, label: 'Slabý vítr' };
    if (kmh < 20) return { scale: 3, label: 'Mírný vítr' };
    if (kmh < 29) return { scale: 4, label: 'Dosti čerstvý' };
    if (kmh < 39) return { scale: 5, label: 'Čerstvý vítr' };
    if (kmh < 50) return { scale: 6, label: 'Silný vítr' };
    if (kmh < 62) return { scale: 7, label: 'Prudký vítr' };
    if (kmh < 75) return { scale: 8, label: 'Bouřlivý vítr' };
    if (kmh < 89) return { scale: 9, label: 'Vichřice' };
    return { scale: 10, label: 'Silná vichřice' };
  }

  function aqiMeta(eaqi) {
    const v = Number(eaqi);
    if (Number.isNaN(v)) return { label: 'N/A', cls: '' };
    if (v <= 20) return { label: 'Výborná', cls: 'good' };
    if (v <= 40) return { label: 'Dobrá', cls: 'good' };
    if (v <= 60) return { label: 'Střední', cls: 'warn' };
    if (v <= 80) return { label: 'Zhoršená', cls: 'warn' };
    if (v <= 100) return { label: 'Špatná', cls: 'danger' };
    return { label: 'Velmi špatná', cls: 'danger' };
  }

  function uvMeta(uv) {
    const v = Number(uv || 0);
    if (v < 3) return { label: 'Nízký', cls: 'good' };
    if (v < 6) return { label: 'Střední', cls: 'warn' };
    if (v < 8) return { label: 'Vysoký', cls: 'warn' };
    if (v < 11) return { label: 'Velmi vysoký', cls: 'danger' };
    return { label: 'Extrémní', cls: 'danger' };
  }

  function pressureTendency(delta3h, currentHpa) {
    if (delta3h == null || Number.isNaN(delta3h)) {
      return { badge: 'Ustálený', cls: 'info', note: 'Čekám na více měření pro trend…' };
    }
    const d = Number(delta3h);
    const p = Number(currentHpa || 1013);
    if (d >= 1.5) return { badge: 'Prudce stoupá ↑', cls: 'good', note: 'Vyjasňování, přechod do tlakové výše' };
    if (d >= 0.5) return { badge: 'Stoupá ↗', cls: 'good', note: p > 1018 ? 'Tlaková výše · Klidnější počasí' : 'Postupné zlepšování počasí' };
    if (d <= -1.5) return { badge: 'Prudce klesá ↓', cls: 'danger', note: 'Blíží se fronta · Možný vítr či déšť' };
    if (d <= -0.5) return { badge: 'Klesá ↘', cls: 'warn', note: 'Mírný pokles tlaku · Proměnlivé počasí' };
    return {
      badge: 'Ustálený →',
      cls: 'info',
      note: p >= 1020 ? 'Stabilní oblast vysokého tlaku' : (p <= 1005 ? 'Oblast nižšího tlaku vzduchu' : 'Vyrovnaný tlak vzduchu')
    };
  }

  // Biometeorologická zátěž (ČHMÚ škála 1–3) vypočítaná z tlakových změn, teplotního skoku, větru a vlhkosti
  function computeBioIndex(currentObs, omHourly, delta3h) {
    let score = 0; // 0..10 interní skóre -> mapováno na stupeň 1, 2, 3
    let presDelta24 = null;
    let tempSwing24 = null;
    let maxGust24 = null;
    let minTemp24 = null;
    let maxTemp24 = null;
    let avgHum24 = null;

    if (omHourly && omHourly.hourly) {
      const h = omHourly.hourly;
      const refTime = (omHourly.current && omHourly.current.time)
        ? omHourly.current.time.slice(0, 13)
        : new Date().toISOString().slice(0, 13);
      let sIdx = h.time.findIndex((tm) => tm.slice(0, 13) >= refTime);
      if (sIdx < 0) sIdx = 0;
      const eIdx = Math.min(sIdx + 24, h.time.length);

      const pSlice = (h.surface_pressure || []).slice(sIdx, eIdx).filter((v) => v != null);
      const tSlice = (h.temperature_2m || []).slice(sIdx, eIdx).filter((v) => v != null);
      const gSlice = (h.wind_gusts_10m || []).slice(sIdx, eIdx).filter((v) => v != null);
      const hSlice = (h.relative_humidity_2m || []).slice(sIdx, eIdx).filter((v) => v != null);

      if (pSlice.length >= 2) {
        presDelta24 = +(pSlice[pSlice.length - 1] - pSlice[0]).toFixed(1);
        const pRange = Math.max(...pSlice) - Math.min(...pSlice);
        const absP = Math.max(Math.abs(presDelta24), pRange);
        if (absP >= 10) score += 4;
        else if (absP >= 6) score += 2.5;
        else if (absP >= 3.5) score += 1;
      }

      if (tSlice.length >= 2) {
        minTemp24 = Math.min(...tSlice);
        maxTemp24 = Math.max(...tSlice);
        tempSwing24 = +(maxTemp24 - minTemp24).toFixed(1);
        if (tempSwing24 >= 12) score += 2.5;
        else if (tempSwing24 >= 8) score += 1.2;
        if (minTemp24 <= -7 || maxTemp24 >= 30) score += 2;
        else if (minTemp24 <= -2 || maxTemp24 >= 26) score += 0.8;
      }

      if (gSlice.length) {
        maxGust24 = Math.max(...gSlice);
        if (maxGust24 >= 55) score += 2.5;
        else if (maxGust24 >= 35) score += 1.2;
      }

      if (hSlice.length) {
        avgHum24 = hSlice.reduce((a, b) => a + b, 0) / hSlice.length;
        if (avgHum24 >= 92 && (maxTemp24 ?? 10) <= 5) score += 1; // sychravo / mlha
        if (avgHum24 >= 75 && (maxTemp24 ?? 10) >= 24) score += 2; // dusno
      }
    }

    if (delta3h != null && Math.abs(delta3h) >= 2.0) score += 1.5;

    let level = 1;
    let title = 'Stupeň 1 – Mírná zátěž';
    let badge = 'BIO 1 · Mírná';
    let cls = 'good';
    let advice = 'Příznivé biometeorologické podmínky. Vhodné pro běžné denní aktivity i venkovní sport bez omezení.';

    if (score >= 5.5) {
      level = 3;
      title = 'Stupeň 3 – Vysoká zátěž';
      badge = 'BIO 3 · Vysoká';
      cls = 'danger';
      advice = 'Výrazná změna tlaku či frontální přechod. Citlivé osoby, kardiaci a lidé se sklonem k migrénám mohou pociťovat únavu, bolesti hlavy či kloubů. Omezte nadměrnou fyzickou zátěž.';
    } else if (score >= 2.5) {
      level = 2;
      title = 'Stupeň 2 – Střední zátěž';
      badge = 'BIO 2 · Střední';
      cls = 'warn';
      advice = 'Mírné až střední kolísání tlaku nebo počasí. Meteosenzitivní osoby mohou zaznamenat kolísání krevního tlaku, únavu či zhoršenou koncentraci. Dbejte na pitný režim.';
    }

    const humLabel = avgHum24 == null
      ? '--'
      : (avgHum24 >= 75 && (maxTemp24 ?? 10) >= 24 ? 'Dusno' : (avgHum24 >= 88 && (minTemp24 ?? 10) <= 4 ? 'Sychravo / vlhko' : (minTemp24 <= 0 ? 'Mráz / chlad' : 'Příznivá')));

    return { level, title, badge, cls, advice, presDelta24, tempSwing24, maxGust24, humLabel };
  }

  function formatCzDate(isoOrLocal) {
    if (!isoOrLocal) return '--';
    const m = String(isoOrLocal).match(/(\d{4})-(\d{2})-(\d{2})/);
    return m ? `${Number(m[3])}. ${Number(m[2])}. ${m[1]}` : isoOrLocal;
  }

  function formatCzDateShort(isoOrLocal) {
    if (!isoOrLocal) return '--';
    const m = String(isoOrLocal).match(/(\d{4})-(\d{2})-(\d{2})/);
    return m ? `${Number(m[3])}. ${Number(m[2])}.` : isoOrLocal;
  }

  async function fetchJson(url, name, diagnostics) {
    const start = performance.now();
    try {
      const res = await fetch(url);
      const ms = Math.round(performance.now() - start);
      if (res.status === 204) {
        if (diagnostics) diagnostics[name] = { ok: true, status: 204, ms, detail: 'Bez záznamů pro toto období' };
        return null;
      }
      if (!res.ok) {
        if (diagnostics) diagnostics[name] = { ok: false, status: res.status, ms, detail: `HTTP ${res.status}` };
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();
      if (diagnostics) diagnostics[name] = { ok: true, status: res.status, ms, detail: `Online (${ms} ms)` };
      return data;
    } catch (err) {
      const ms = Math.round(performance.now() - start);
      if (diagnostics && !diagnostics[name]) {
        diagnostics[name] = { ok: false, status: 'CHYBA', ms, detail: err.message };
      }
      throw err;
    }
  }

  async function fetchCurrent(cfg, diag) {
    const url = buildWuUrl('current', cfg);
    const data = await fetchJson(url, 'WU Aktuální měření (v2)', diag);
    return data && data.observations && data.observations[0] ? data.observations[0] : null;
  }

  async function fetchTodayAll(cfg, diag) {
    const url = buildWuUrl('today', cfg);
    const data = await fetchJson(url, 'WU Dnes po 5 min (v2)', diag);
    return (data && data.observations) || [];
  }

  async function fetchHourly7Day(cfg, diag) {
    const url = buildWuUrl('hourly7day', cfg);
    const data = await fetchJson(url, 'WU 7 dní hodinově (v2)', diag);
    return (data && data.observations) || [];
  }

  async function fetchDaily7Day(cfg, diag) {
    const url = buildWuUrl('daily7day', cfg);
    const data = await fetchJson(url, 'WU 7 dní souhrn (v2)', diag);
    return (data && data.summaries) || [];
  }

  async function fetchHistoryDay(cfg, yyyymmdd, diag) {
    const url = buildWuUrl('history', cfg, { date: yyyymmdd });
    const data = await fetchJson(url, `WU Historie ${yyyymmdd}`, diag);
    return (data && data.observations) || [];
  }

  async function fetchWuForecast5Day(cfg, lat, lon, diag) {
    const url = buildWuUrl('forecast', cfg, { lat, lon });
    return await fetchJson(url, 'WU 5denní předpověď (cs-CZ)', diag);
  }

  async function fetchOpenMeteoHourly(lat, lon, diag) {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=weather_code,is_day,cloud_cover,visibility&hourly=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation_probability,precipitation,rain,snowfall,weather_code,cloud_cover,visibility,sunshine_duration,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index,is_day&daily=sunshine_duration,daylight_duration,uv_index_max,precipitation_sum,precipitation_probability_max&forecast_days=3&timezone=auto`;
    return await fetchJson(url, 'Open-Meteo 48h (Slunce/Mlha/Déšť/Tlak)', diag);
  }

  async function fetchOpenMeteoAqi(lat, lon, diag) {
    const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=european_aqi,pm10,pm2_5,nitrogen_dioxide,ozone&hourly=european_aqi,pm2_5,pm10&forecast_days=2&timezone=auto`;
    return await fetchJson(url, 'Open-Meteo Kvalita ovzduší', diag);
  }

  return {
    DEFAULTS,
    getConfig,
    saveConfig,
    resetConfig,
    hasApiOrProxy,
    unitBag,
    windUnitLabel,
    formatSpeedVal,
    cardinalFromDeg,
    wuCardinalToCz,
    beaufort,
    aqiMeta,
    uvMeta,
    pressureTendency,
    computeBioIndex,
    formatCzDate,
    formatCzDateShort,
    fetchCurrent,
    fetchTodayAll,
    fetchHourly7Day,
    fetchDaily7Day,
    fetchHistoryDay,
    fetchWuForecast5Day,
    fetchOpenMeteoHourly,
    fetchOpenMeteoAqi
  };
})();
