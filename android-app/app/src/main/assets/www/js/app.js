/* ============================================================
   Hlavní řadič — ISKALI85 Skalička Meteo (3 záložky, čeština, Android/PWA)
   ============================================================ */
(function () {
  const state = {
    cfg: MeteoAPI.getConfig(),
    activeTab: 'actual', // 'actual' | 'forecast' | 'history'
    chartRange: '1day',  // '1day' | '7day-hourly' | '7day-daily' | 'custom'
    customDate: null,
    current: null,
    todayAll: [],
    hourly7Day: [],
    daily7Day: [],
    customHistory: [],
    wuForecast: null,
    omHourly: null,
    omAqi: null,
    delta3h: null,
    bio: null,
    diagnostics: {},
    countdown: 60,
    timerId: null
  };

  const $ = (id) => document.getElementById(id);

  function fmtNum(v, decimals = 1) {
    if (v == null || Number.isNaN(Number(v))) return '--';
    return Number(v).toFixed(decimals).replace('.', ',');
  }

  function showBanner(msg) {
    const el = $('alertBanner');
    if (!msg) { el.classList.add('hidden'); el.textContent = ''; return; }
    el.textContent = msg;
    el.classList.remove('hidden');
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function formatTimeShort(isoStr) {
    if (!isoStr) return '--:--';
    const m = String(isoStr).match(/T(\d{2}:\d{2})/);
    return m ? m[1] : String(isoStr).slice(11, 16) || '--:--';
  }

  function localHourPrefix(omData) {
    if (omData && omData.current && omData.current.time) return omData.current.time.slice(0, 13);
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}`;
  }

  function fmtSpeed(kmh) {
    const val = MeteoAPI.formatSpeedVal(kmh, state.cfg.windUnit);
    return val == null ? '--' : `${fmtNum(val, 1)} ${MeteoAPI.windUnitLabel(state.cfg.windUnit)}`;
  }

  function fmtVis(meters) {
    if (meters == null || Number.isNaN(Number(meters))) return '--';
    const m = Number(meters);
    if (m < 1000) return `${Math.round(m)} m`;
    return `${fmtNum(m / 1000, 1)} km`;
  }

  function fmtDurationSec(sec) {
    if (sec == null || Number.isNaN(Number(sec))) return '--';
    const totalMin = Math.round(Number(sec) / 60);
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return h > 0 ? `${h} h ${m} min` : `${m} min`;
  }

  function getActiveHistoryDataset() {
    if (state.chartRange === '7day-hourly') return state.hourly7Day;
    if (state.chartRange === '7day-daily') return state.daily7Day;
    if (state.chartRange === 'custom') return state.customHistory;
    return state.todayAll;
  }

  function computeDelta3h() {
    if (state.todayAll.length < 2) return null;
    const latest = state.todayAll[state.todayAll.length - 1];
    const targetEpoch = (latest.epoch || 0) - 3 * 3600;
    let ref = state.todayAll[0];
    for (let i = state.todayAll.length - 1; i >= 0; i--) {
      if ((state.todayAll[i].epoch || 0) <= targetEpoch) { ref = state.todayAll[i]; break; }
    }
    const pNow = MeteoAPI.unitBag(latest).pressureMax;
    const pOld = MeteoAPI.unitBag(ref).pressureMax;
    return (pNow != null && pOld != null) ? +(pNow - pOld).toFixed(2) : null;
  }

  // ==================== VYKRESLOVÁNÍ ====================

  function renderHeader() {
    const c = state.current;
    $('stationIdBadge').textContent = state.cfg.stationId;
    $('footerStationId').textContent = state.cfg.stationId;
    $('wuExternalLink').href = `https://www.wunderground.com/dashboard/pws/${encodeURIComponent(state.cfg.stationId)}`;

    if (!c) return;
    const bag = MeteoAPI.unitBag(c);
    const rawHood = c.neighborhood || state.cfg.stationId;
    const hood = state.cfg.stationId === 'ISKALI85' && /^skalice$/i.test(String(rawHood).trim())
      ? 'Skalička'
      : rawHood;
    $('stationNameHeading').textContent = hood;
    document.title = `${fmtNum(bag.temp, 1)} °C · ${hood} (${state.cfg.stationId})`;

    const elevStr = bag.elev != null ? `${Math.round(bag.elev)} m n. m.` : '--';
    const timeStr = c.obsTimeLocal ? `${MeteoAPI.formatCzDateShort(c.obsTimeLocal)} ${c.obsTimeLocal.slice(11, 16)}` : '--';
    $('stationMetaLine').textContent = `ČR · ${fmtNum(c.lat, 3)}°S, ${fmtNum(c.lon, 3)}°V · ${elevStr} · ${timeStr}`;

    const badge = $('liveBadge');
    const ageMin = c.epoch ? Math.max(0, Math.round((Date.now() / 1000 - c.epoch) / 60)) : 0;
    badge.classList.remove('stale', 'error');
    if (ageMin > 20) {
      badge.classList.add('stale');
      $('liveStatusText').textContent = `Zpožděno (${ageMin} min)`;
    } else {
      $('liveStatusText').textContent = ageMin <= 1 ? 'ŽIVĚ · právě teď' : `ŽIVĚ · před ${ageMin} min`;
    }
  }

  function renderHeroAndAstro() {
    const c = state.current;
    if (!c) return;
    const bag = MeteoAPI.unitBag(c);
    const temp = bag.temp;
    const feels = temp <= 10 ? (bag.windChill ?? temp) : (bag.heatIndex ?? temp);

    $('heroTemp').textContent = fmtNum(temp, 1);
    $('heroFeelsLike').textContent = `${fmtNum(feels, 1)} °C`;
    $('heroDewPoint').textContent = `${fmtNum(bag.dewpt, 1)} °C`;
    $('heroHumidity').textContent = `${fmtNum(c.humidity, 0)} %`;
    $('heroPressure').textContent = `${fmtNum(bag.pressure, 1)} hPa`;
    $('heroWind').textContent = `${fmtNum(MeteoAPI.formatSpeedVal(bag.windSpeed, state.cfg.windUnit), 1)} / ${fmtNum(MeteoAPI.formatSpeedVal(bag.windGust, state.cfg.windUnit), 1)} ${MeteoAPI.windUnitLabel(state.cfg.windUnit)}`;
    $('heroPrecip').textContent = `${fmtNum(bag.precipTotal, 2)} mm`;

    let iconHtml = '';
    let condText = 'Aktuální měření stanice';
    let narrativeText = '';
    if (state.omHourly && state.omHourly.current) {
      const omc = state.omHourly.current;
      iconHtml = MeteoIcons.fromWmoCode(omc.weather_code, omc.is_day === 0);
      condText = MeteoIcons.wmoLabel(omc.weather_code);
    }
    if (state.wuForecast && state.wuForecast.daypart && state.wuForecast.daypart[0]) {
      const dp = state.wuForecast.daypart[0];
      const idx = dp.daypartName.findIndex((n) => n != null);
      if (idx >= 0) {
        if (!iconHtml) {
          iconHtml = MeteoIcons.fromWuCode(dp.iconCode[idx], dp.dayOrNight[idx] === 'N');
          condText = dp.wxPhraseLong[idx] || condText;
        }
        narrativeText = `${dp.daypartName[idx]}: ${dp.narrative[idx] || ''}`;
      }
    }
    $('heroWeatherIcon').innerHTML = iconHtml || MeteoIcons.fromWmoCode(3, false);
    $('heroConditionText').textContent = condText;
    $('heroNarrativeLine').textContent = narrativeText || `Stanice ${c.stationID} (${c.softwareType || 'PWS'})`;

    if (state.todayAll.length) {
      let hi = -Infinity, lo = Infinity, sum = 0, cnt = 0;
      state.todayAll.forEach((o) => {
        const m = MeteoAPI.unitBag(o);
        const h = m.tempHigh ?? m.tempAvg;
        const l = m.tempLow ?? m.tempAvg;
        if (h != null && h > hi) hi = h;
        if (l != null && l < lo) lo = l;
        if (m.tempAvg != null) { sum += m.tempAvg; cnt++; }
      });
      $('todayHigh').textContent = hi > -Infinity ? `${fmtNum(hi, 1)} °C` : '--';
      $('todayLow').textContent = lo < Infinity ? `${fmtNum(lo, 1)} °C` : '--';
      $('todayAvg').textContent = cnt ? `${fmtNum(sum / cnt, 1)} °C` : '--';
    }

    // Slunce & Měsíc
    if (state.wuForecast && state.wuForecast.sunriseTimeUtc && state.wuForecast.sunriseTimeUtc[0]) {
      const f = state.wuForecast;
      const srUtc = f.sunriseTimeUtc[0] * 1000;
      const ssUtc = f.sunsetTimeUtc[0] * 1000;
      const nowMs = Date.now();
      const daylightMin = Math.round((ssUtc - srUtc) / 60000);

      $('daylightBadge').textContent = `${Math.floor(daylightMin / 60)} h ${daylightMin % 60} min`;
      $('sunriseLabel').textContent = formatTimeShort(f.sunriseTimeLocal[0]);
      $('sunsetLabel').textContent = formatTimeShort(f.sunsetTimeLocal[0]);

      const frac = Math.max(0, Math.min(1, (nowMs - srUtc) / Math.max(1, ssUtc - srUtc)));
      const angle = Math.PI * (1 - frac);
      const cx = 130 + 106 * Math.cos(angle);
      const cy = 92 - 84 * Math.sin(angle);

      $('sunMarker').setAttribute('cx', cx.toFixed(1));
      $('sunMarker').setAttribute('cy', cy.toFixed(1));
      $('sunMarkerGlow').setAttribute('cx', cx.toFixed(1));
      $('sunMarkerGlow').setAttribute('cy', cy.toFixed(1));

      const isDaylight = nowMs >= srUtc && nowMs <= ssUtc;
      $('sunMarker').setAttribute('fill', isDaylight ? '#fbbf24' : '#818cf8');
      $('sunMarkerGlow').setAttribute('fill', isDaylight ? 'rgba(251,191,36,0.28)' : 'rgba(129,140,248,0.22)');
      $('sunStatusLabel').textContent = isDaylight ? `${Math.round(frac * 100)} % denního světla` : (nowMs < srUtc ? 'Před východem' : 'Po západu slunce');
      $('sunProgressArc').setAttribute('d', frac <= 0.005 ? 'M 24 92' : `M 24 92 A 106 84 0 0 1 ${cx.toFixed(1)} ${cy.toFixed(1)}`);

      $('moonPhaseName').textContent = f.moonPhase[0] || '--';
      $('moonDayBadge').textContent = `Den ${f.moonPhaseDay[0] ?? '--'}`;
      $('moonTimesLine').textContent = `Východ ${formatTimeShort(f.moonriseTimeLocal[0])} · Západ ${formatTimeShort(f.moonsetTimeLocal[0])}`;
      $('moonIconWrap').innerHTML = MeteoIcons.moonSvg(f.moonPhaseDay[0]);
    }
  }

  function renderBentoKpis() {
    const c = state.current;
    if (!c) return;
    const bag = MeteoAPI.unitBag(c);

    // 1. Vítr
    const spdKmh = bag.windSpeed ?? 0;
    const gstKmh = bag.windGust ?? 0;
    const dir = c.winddir;
    const bf = MeteoAPI.beaufort(spdKmh);
    $('beaufortBadge').textContent = `Bft ${bf.scale} · ${bf.label}`;
    $('kpiWindSpeed').textContent = fmtSpeed(spdKmh);
    $('kpiWindGust').textContent = fmtSpeed(gstKmh);
    $('kpiWindDir').textContent = dir != null ? `${Math.round(dir)}° ${MeteoAPI.cardinalFromDeg(dir)}` : '--';
    $('compassNeedleGroup').setAttribute('transform', `rotate(${Number(dir || 0)} 60 60)`);

    let peakWindKmh = gstKmh;
    state.todayAll.forEach((o) => {
      const m = MeteoAPI.unitBag(o);
      const g = m.windgustHigh ?? m.windspeedHigh ?? 0;
      if (g > peakWindKmh) peakWindKmh = g;
    });
    $('kpiWindPeak').textContent = fmtSpeed(peakWindKmh);

    // 2. Barometr
    const pres = bag.pressure;
    $('kpiPressure').textContent = `${fmtNum(pres, 1)} hPa`;
    const baroPct = Math.max(2, Math.min(98, ((Number(pres) - 980) / (1045 - 980)) * 100));
    $('baroMarker').style.left = `${baroPct.toFixed(1)}%`;

    const pt = MeteoAPI.pressureTendency(state.delta3h, pres);
    const ptBadge = $('pressureTrendBadge');
    ptBadge.textContent = pt.badge;
    ptBadge.className = `badge ${pt.cls}`;
    $('kpiPressureDelta').textContent = state.delta3h != null
      ? `Změna za 3 h: ${state.delta3h >= 0 ? '+' : ''}${fmtNum(state.delta3h, 2)} hPa`
      : 'Změna za 3 h: sbírám data…';
    $('kpiPressureForecast').textContent = pt.note;

    // 3. Vlhkost, rosný bod & mlha
    const hum = c.humidity ?? 0;
    const spread = bag.temp != null && bag.dewpt != null ? bag.temp - bag.dewpt : null;
    $('kpiHumidity').textContent = `${fmtNum(hum, 0)} %`;
    $('humidityBar').style.width = `${Math.max(0, Math.min(100, hum))}%`;
    $('kpiDewpt').textContent = `${fmtNum(bag.dewpt, 1)} °C`;
    $('kpiSpread').textContent = spread != null ? `${fmtNum(spread, 1)} °C` : '--';

    const curVis = state.omHourly && state.omHourly.current ? state.omHourly.current.visibility : null;
    $('kpiVisibility').textContent = fmtVis(curVis);

    const fogText = (curVis != null && curVis < 1000)
      ? 'Hustá mlha'
      : (spread != null && spread <= 1.2 ? 'Vysoké (téměř mlha)' : (spread != null && spread <= 2.5 ? 'Střední' : 'Nízké'));
    $('kpiFogRisk').textContent = fogText;

    const cBadge = $('comfortBadge');
    if (hum >= 85) { cBadge.textContent = 'Vysoká vlhkost'; cBadge.className = 'badge info'; }
    else if (hum >= 65) { cBadge.textContent = 'Vlhko'; cBadge.className = 'badge good'; }
    else if (hum >= 35) { cBadge.textContent = 'Příjemná'; cBadge.className = 'badge good'; }
    else { cBadge.textContent = 'Suchý vzduch'; cBadge.className = 'badge warn'; }

    // 4. Srážky
    const pTot = bag.precipTotal ?? 0;
    const pRate = bag.precipRate ?? 0;
    $('kpiPrecipTotal').textContent = `${fmtNum(pTot, 2)} mm`;
    $('kpiPrecipRate').textContent = `${fmtNum(pRate, 2)} mm/h`;
    const pBadge = $('precipStatusBadge');
    if (pRate > 0) { pBadge.textContent = 'Prší'; pBadge.className = 'badge info'; }
    else if (pTot > 0) { pBadge.textContent = 'Dnes pršelo'; pBadge.className = 'badge info'; }
    else { pBadge.textContent = 'Beze srážek'; pBadge.className = 'badge good'; }

    const sum7d = state.daily7Day.reduce((acc, d) => acc + Number(MeteoAPI.unitBag(d).precipTotal || 0), 0);
    $('kpiPrecip7d').textContent = `${fmtNum(sum7d, 2)} mm`;

    let maxPop24 = null;
    if (state.omHourly && state.omHourly.hourly) {
      const h = state.omHourly.hourly;
      const refTime = localHourPrefix(state.omHourly);
      let sIdx = h.time.findIndex((tm) => tm.slice(0, 13) >= refTime);
      if (sIdx < 0) sIdx = 0;
      const pops = h.precipitation_probability.slice(sIdx, sIdx + 24).filter((v) => v != null);
      if (pops.length) maxPop24 = Math.max(...pops);
    }
    $('kpiNextRainChance').textContent = maxPop24 != null ? `${maxPop24} %` : '--';

    // 5. Slunce & UV
    const solar = c.solarRadiation ?? 0;
    const uv = c.uv ?? 0;
    const uvInfo = MeteoAPI.uvMeta(uv);
    $('kpiSolar').textContent = `${fmtNum(solar, 1)} W/m²`;
    $('kpiUv').textContent = fmtNum(uv, 1);
    const uvBadge = $('uvLevelBadge');
    uvBadge.textContent = uvInfo.label;
    uvBadge.className = `badge ${uvInfo.cls}`;
    $('uvMarker').style.left = `${Math.max(2, Math.min(98, (uv / 11) * 100))}%`;

    let peakSolar = solar, peakUv = uv;
    state.todayAll.forEach((o) => {
      if ((o.solarRadiationHigh ?? 0) > peakSolar) peakSolar = o.solarRadiationHigh;
      if ((o.uvHigh ?? 0) > peakUv) peakUv = o.uvHigh;
    });
    $('kpiSolarPeak').textContent = `${fmtNum(peakSolar, 0)} W/m²`;
    $('kpiSolarNote').textContent = `Dnešní špička UV: ${fmtNum(peakUv, 1)} · ${solar > 5 ? 'Aktivní sluneční osvit' : 'Nízký osvit / noc'}`;

    // 6. Kvalita ovzduší + Bio
    if (state.bio) {
      $('kpiBioQuick').textContent = state.bio.badge;
    }
    if (state.omAqi && state.omAqi.current) {
      const aq = state.omAqi.current;
      const meta = MeteoAPI.aqiMeta(aq.european_aqi);
      $('kpiAqi').textContent = `${aq.european_aqi ?? '--'} EAQI`;
      const aqBadge = $('aqiLevelBadge');
      aqBadge.textContent = meta.label;
      aqBadge.className = `badge ${meta.cls}`;
      $('kpiPm25').textContent = `${fmtNum(aq.pm2_5, 1)} µg/m³`;
      $('kpiPm10').textContent = `${fmtNum(aq.pm10, 1)} µg/m³`;
      $('kpiNo2').textContent = `${fmtNum(aq.nitrogen_dioxide, 1)} µg/m³`;
      $('kpiO3').textContent = `${fmtNum(aq.ozone, 1)} µg/m³`;
    }
  }

  function renderForecastTabDetails() {
    // 1. Biozátěž karta
    if (state.bio) {
      const b = state.bio;
      const card = $('bioCard');
      card.classList.remove('level-1', 'level-2', 'level-3');
      card.classList.add(`level-${b.level}`);
      const ring = $('bioRing');
      ring.classList.remove('level-1', 'level-2', 'level-3');
      ring.classList.add(`level-${b.level}`);

      $('bioLevelNum').textContent = String(b.level);
      $('bioLevelTitle').textContent = b.title;
      $('bioAdviceText').textContent = b.advice;
      const badge = $('bioBadge');
      badge.textContent = b.badge;
      badge.className = `badge ${b.cls}`;

      $('bioFactorPressure').textContent = b.presDelta24 != null
        ? `${b.presDelta24 >= 0 ? '+' : ''}${fmtNum(b.presDelta24, 1)} hPa` : '--';
      $('bioFactorTemp').textContent = b.tempSwing24 != null ? `Δ ${fmtNum(b.tempSwing24, 1)} °C` : '--';
      $('bioFactorWind').textContent = b.maxGust24 != null ? fmtSpeed(b.maxGust24) : '--';
      $('bioFactorHum').textContent = b.humLabel;
    }

    // 2. Slunce, oblačnost & mlha KPI
    if (state.omHourly) {
      const d = state.omHourly.daily;
      const h = state.omHourly.hourly;
      if (d && d.sunshine_duration) {
        $('skySunToday').textContent = fmtDurationSec(d.sunshine_duration[0]);
        $('skySunTomorrow').textContent = fmtDurationSec(d.sunshine_duration[1]);
      }
      if (h) {
        const refTime = localHourPrefix(state.omHourly);
        let sIdx = h.time.findIndex((tm) => tm.slice(0, 13) >= refTime);
        if (sIdx < 0) sIdx = 0;
        const clouds24 = (h.cloud_cover || []).slice(sIdx, sIdx + 24).filter((v) => v != null);
        const vis24 = (h.visibility || []).slice(sIdx, sIdx + 24).filter((v) => v != null);
        if (clouds24.length) {
          const avgC = clouds24.reduce((a, b) => a + b, 0) / clouds24.length;
          $('skyCloudAvg').textContent = `${Math.round(avgC)} %`;
        }
        if (vis24.length) {
          const minV = Math.min(...vis24);
          $('skyFogOutlook').textContent = `${fmtVis(minV)} · ${minV < 1000 ? 'Mlha!' : (minV < 3000 ? 'Kouřmo' : 'Dobrá')}`;
        }
      }
    }

    // 3. Hodinový posuvník (36 hodin)
    const scroller = $('hourlyScroller');
    if (state.omHourly && state.omHourly.hourly) {
      const h = state.omHourly.hourly;
      const refTime = localHourPrefix(state.omHourly);
      let startIdx = h.time.findIndex((tm) => tm.slice(0, 13) >= refTime);
      if (startIdx < 0) startIdx = 0;
      const endIdx = Math.min(startIdx + 36, h.time.length);
      const chips = [];
      for (let i = startIdx; i < endIdx; i++) {
        const isNow = i === startIdx;
        const tm = h.time[i].slice(11, 16);
        const isNight = h.is_day ? h.is_day[i] === 0 : false;
        const temp = h.temperature_2m[i];
        const pop = h.precipitation_probability[i] ?? 0;
        const wVal = MeteoAPI.formatSpeedVal(h.wind_speed_10m[i], state.cfg.windUnit);
        const dir = MeteoAPI.cardinalFromDeg(h.wind_direction_10m[i]);
        chips.push(`<div class="hour-chip ${isNow ? 'now' : ''}">
          <span class="hour-time mono">${isNow ? 'Teď' : tm}</span>
          <span class="hour-icon">${MeteoIcons.fromWmoCode(h.weather_code[i], isNight)}</span>
          <span class="hour-temp mono">${fmtNum(temp, 1)} °C</span>
          <span class="hour-pop mono">💧 ${pop} %</span>
          <span class="hour-wind mono">${fmtNum(wVal, 0)} ${dir}</span>
        </div>`);
      }
      scroller.innerHTML = chips.join('');
    } else {
      scroller.innerHTML = '<div class="empty-cell">Hodinová předpověď nedostupná</div>';
    }

    // 4. WU 5denní přehledový pás
    const strip = $('fiveDayStrip');
    const f = state.wuForecast;
    if (!f || !f.dayOfWeek) {
      strip.innerHTML = '<div class="empty-cell">5denní předpověď nedostupná</div>';
    } else {
      const dp = f.daypart && f.daypart[0];
      strip.innerHTML = f.dayOfWeek.map((dayName, i) => {
        const dpDayIdx = i * 2;
        const dpNightIdx = i * 2 + 1;
        const useIdx = (dp && dp.iconCode[dpDayIdx] != null) ? dpDayIdx : dpNightIdx;
        const iconCode = dp ? dp.iconCode[useIdx] : 26;
        const isNight = dp ? dp.dayOrNight[useIdx] === 'N' : false;
        const phrase = dp ? (dp.wxPhraseShort[useIdx] || dp.wxPhraseLong[useIdx] || '') : '';
        const pop = dp ? Math.max(dp.precipChance[dpDayIdx] || 0, dp.precipChance[dpNightIdx] || 0) : 0;
        const hi = f.calendarDayTemperatureMax[i];
        const lo = f.calendarDayTemperatureMin[i];
        const qpf = f.qpf && f.qpf[i] > 0 ? ` · ${fmtNum(f.qpf[i], 1)} mm` : '';
        return `<div class="f-day-card">
          <div>
            <div class="f-day-name">${i === 0 ? 'Dnes' : escapeHtml(dayName)}</div>
            <div class="f-day-date mono">${MeteoAPI.formatCzDateShort(f.validTimeLocal[i])}</div>
          </div>
          <div class="f-day-icon">${MeteoIcons.fromWuCode(iconCode, isNight)}</div>
          <div class="f-day-temps mono">
            <span class="f-high">${hi != null ? `${hi} °C` : '--'}</span>
            <span class="f-low">${lo != null ? `${lo} °C` : '--'}</span>
          </div>
          <div class="f-day-rain mono">💧 ${pop} %${qpf}</div>
          <div class="f-day-phrase">${escapeHtml(phrase)}</div>
        </div>`;
      }).join('');
    }

    // 5. WU detailní den/noc karty (cs-CZ)
    const dpGrid = $('wuDaypartsGrid');
    if (f && f.daypart && f.daypart[0]) {
      const dp = f.daypart[0];
      const cards = [];
      for (let i = 0; i < dp.daypartName.length; i++) {
        if (!dp.daypartName[i]) continue;
        const isNight = dp.dayOrNight[i] === 'N';
        const wSpd = MeteoAPI.formatSpeedVal(dp.windSpeed[i], state.cfg.windUnit);
        const wDir = MeteoAPI.wuCardinalToCz(dp.windDirectionCardinal[i]);
        cards.push(`<article class="daypart-card ${isNight ? 'night' : 'day'}">
          <div class="dp-head">
            <div class="dp-title-wrap">
              <div class="dp-icon">${MeteoIcons.fromWuCode(dp.iconCode[i], isNight)}</div>
              <div>
                <div class="dp-name">${escapeHtml(dp.daypartName[i])}</div>
                <div class="dp-phrase">${escapeHtml(dp.wxPhraseLong[i] || '')}</div>
              </div>
            </div>
            <div class="dp-temp mono">${dp.temperature[i] ?? '--'} °C</div>
          </div>
          <p class="dp-narrative">${escapeHtml(dp.narrative[i] || '')}</p>
          <div class="dp-meta-row mono">
            <span class="dp-tag">💧 Déšť ${dp.precipChance[i] ?? 0} % (${fmtNum(dp.qpf[i] ?? 0, 1)} mm)</span>
            <span class="dp-tag">💨 ${fmtNum(wSpd, 0)} ${MeteoAPI.windUnitLabel(state.cfg.windUnit)} ${escapeHtml(wDir)}</span>
            <span class="dp-tag">☁️ Oblačnost ${dp.cloudCover[i] ?? '--'} %</span>
            <span class="dp-tag">💦 Vlhkost ${dp.relativeHumidity[i] ?? '--'} %</span>
            <span class="dp-tag">☀️ UV ${dp.uvIndex[i] ?? 0}</span>
          </div>
        </article>`);
      }
      dpGrid.innerHTML = cards.join('');
    } else {
      dpGrid.innerHTML = '<div class="empty-cell">Detailní předpověď Weather Underground nedostupná</div>';
    }
  }

  function renderHistorySummaryAndTables() {
    const ds = getActiveHistoryDataset();
    const wLabel = MeteoAPI.windUnitLabel(state.cfg.windUnit);

    // Souhrnné dlaždice vybraného období (Déšť, Slunce, Vítr, Teplota)
    if (ds.length) {
      let maxRainRate = 0, totalRain = 0, maxSolar = 0, maxUv = 0, sunSamples = 0;
      let sumWind = 0, cntWind = 0, maxGust = 0;
      let tMin = Infinity, tMax = -Infinity, tSum = 0, tCnt = 0;
      let pMin = Infinity, pMax = -Infinity;
      const sectorCounts = Array(16).fill(0);

      // U 7denního denního souhrnu sčítáme denní úhrny, u 1 dne / custom bereme max kumulativní úhrn
      if (state.chartRange === '7day-daily') {
        totalRain = ds.reduce((acc, o) => acc + Number(MeteoAPI.unitBag(o).precipTotal || 0), 0);
      } else if (state.chartRange === '7day-hourly') {
        // sečteme maximum z každého dne
        const byDay = {};
        ds.forEach((o) => {
          const day = (o.obsTimeLocal || '').slice(0, 10);
          const pt = Number(MeteoAPI.unitBag(o).precipTotal || 0);
          if (!byDay[day] || pt > byDay[day]) byDay[day] = pt;
        });
        totalRain = Object.values(byDay).reduce((a, b) => a + b, 0);
      } else {
        totalRain = Math.max(...ds.map((o) => Number(MeteoAPI.unitBag(o).precipTotal || 0)), 0);
      }

      ds.forEach((o) => {
        const m = MeteoAPI.unitBag(o);
        if ((m.precipRate ?? 0) > maxRainRate) maxRainRate = m.precipRate;
        const sol = o.solarRadiationHigh ?? o.solarRadiation ?? 0;
        const uv = o.uvHigh ?? o.uv ?? 0;
        if (sol > maxSolar) maxSolar = sol;
        if (uv > maxUv) maxUv = uv;
        if (sol >= 120) sunSamples++;

        const w = m.windspeedAvg ?? m.windSpeed ?? 0;
        const g = m.windgustHigh ?? m.windGust ?? 0;
        sumWind += w; cntWind++;
        if (g > maxGust) maxGust = g;
        const deg = o.winddirAvg ?? o.winddir;
        if (deg != null && !Number.isNaN(Number(deg))) {
          sectorCounts[Math.round(((Number(deg) % 360) / 22.5)) % 16]++;
        }

        const th = m.tempHigh ?? m.tempAvg ?? m.temp;
        const tl = m.tempLow ?? m.tempAvg ?? m.temp;
        const ta = m.tempAvg ?? m.temp;
        if (th != null && th > tMax) tMax = th;
        if (tl != null && tl < tMin) tMin = tl;
        if (ta != null) { tSum += ta; tCnt++; }

        const pm = m.pressureMax ?? m.pressure;
        const pn = m.pressureMin ?? m.pressure;
        if (pm != null && pm > pMax) pMax = pm;
        if (pn != null && pn < pMin) pMin = pn;
      });

      const dirs = ['S', 'SSV', 'SV', 'VSV', 'V', 'VJV', 'JV', 'JJV', 'J', 'JJZ', 'JZ', 'ZJZ', 'Z', 'ZSZ', 'SZ', 'SSZ'];
      const topSector = sectorCounts.indexOf(Math.max(...sectorCounts));

      $('histSumRain').textContent = `${fmtNum(totalRain, 2)} mm`;
      $('histSumRainSub').textContent = `Max intenzita: ${fmtNum(maxRainRate, 2)} mm/h`;

      $('histSumSun').textContent = `${fmtNum(maxSolar, 0)} W/m²`;
      $('histSumSunSub').textContent = `Max UV: ${fmtNum(maxUv, 1)} · Jasný osvit: ${sunSamples} záznamů`;

      const avgW = cntWind ? sumWind / cntWind : 0;
      $('histSumWind').textContent = `${fmtNum(MeteoAPI.formatSpeedVal(avgW, state.cfg.windUnit), 1)} / ${fmtNum(MeteoAPI.formatSpeedVal(maxGust, state.cfg.windUnit), 1)} ${wLabel}`;
      $('histSumWindSub').textContent = `Převládající směr: ${dirs[topSector] || '--'}`;

      $('histSumTemp').textContent = tCnt ? `${fmtNum(tMin, 1)} / ${fmtNum(tSum / tCnt, 1)} / ${fmtNum(tMax, 1)} °C` : '--';
      $('histSumTempSub').textContent = pMin < Infinity ? `Tlak: ${fmtNum(pMin, 1)} – ${fmtNum(pMax, 1)} hPa` : 'Tlak: --';
    } else {
      $('histSumRain').textContent = '--';
      $('histSumSun').textContent = '--';
      $('histSumWind').textContent = '--';
      $('histSumTemp').textContent = '--';
    }

    // Tabulka 7denních souhrnů
    const dTbody = $('dailySummaryTbody');
    if (!state.daily7Day.length) {
      dTbody.innerHTML = '<tr><td colspan="7" class="empty-cell">Stanice zatím nevrátila 7denní souhrny.</td></tr>';
    } else {
      dTbody.innerHTML = [...state.daily7Day].reverse().map((d) => {
        const m = MeteoAPI.unitBag(d);
        return `<tr class="mono">
          <td><strong>${escapeHtml(MeteoAPI.formatCzDate(d.obsTimeLocal))}</strong></td>
          <td>${fmtNum(m.tempHigh, 1)} / ${fmtNum(m.tempAvg, 1)} / ${fmtNum(m.tempLow, 1)} °C</td>
          <td>${fmtNum(m.precipTotal, 2)} mm</td>
          <td>${fmtNum(d.solarRadiationHigh, 0)} W/m² · UV ${fmtNum(d.uvHigh, 1)}</td>
          <td>${fmtNum(MeteoAPI.formatSpeedVal(m.windspeedAvg, state.cfg.windUnit), 1)} / ${fmtNum(MeteoAPI.formatSpeedVal(m.windgustHigh, state.cfg.windUnit), 1)} ${wLabel}</td>
          <td>${fmtNum(d.humidityAvg, 0)} % (${fmtNum(d.humidityLow, 0)}–${fmtNum(d.humidityHigh, 0)} %)</td>
          <td>${fmtNum(m.pressureMin, 1)}–${fmtNum(m.pressureMax, 1)} hPa</td>
        </tr>`;
      }).join('');
    }

    // Záznamy měření
    const filter = ($('tableSearchInput').value || '').trim().toLowerCase();
    const rows = [...ds].reverse().filter((o) => !filter || (o.obsTimeLocal || '').toLowerCase().includes(filter));
    const oTbody = $('obsTableTbody');
    if (!rows.length) {
      oTbody.innerHTML = '<tr><td colspan="10" class="empty-cell">Žádné odpovídající záznamy.</td></tr>';
    } else {
      oTbody.innerHTML = rows.slice(0, 300).map((o) => {
        const m = MeteoAPI.unitBag(o);
        const dir = o.winddirAvg ?? o.winddir;
        const w = MeteoAPI.formatSpeedVal(m.windspeedAvg ?? m.windSpeed, state.cfg.windUnit);
        const g = MeteoAPI.formatSpeedVal(m.windgustHigh ?? m.windGust, state.cfg.windUnit);
        const tm = o.obsTimeLocal ? `${MeteoAPI.formatCzDateShort(o.obsTimeLocal)} ${o.obsTimeLocal.slice(11, 16)}` : '--';
        return `<tr class="mono">
          <td>${escapeHtml(tm)}</td>
          <td>${fmtNum(m.tempAvg ?? m.temp, 1)} °C</td>
          <td>${fmtNum(m.dewptAvg ?? m.dewpt, 1)} °C</td>
          <td>${fmtNum(o.humidityAvg ?? o.humidity, 0)} %</td>
          <td>${fmtNum(m.pressureMax ?? m.pressure, 1)} hPa</td>
          <td>${fmtNum(w, 1)} / ${fmtNum(g, 1)} ${wLabel}</td>
          <td>${dir != null ? `${Math.round(dir)}° ${MeteoAPI.cardinalFromDeg(dir)}` : '--'}</td>
          <td>${fmtNum(o.solarRadiationHigh ?? o.solarRadiation, 0)} W/m²</td>
          <td>${fmtNum(o.uvHigh ?? o.uv, 1)}</td>
          <td>${fmtNum(m.precipTotal, 2)} mm</td>
        </tr>`;
      }).join('');
    }
  }

  function renderDiagnostics() {
    const grid = $('diagnosticsGrid');
    const c = state.current;
    const items = Object.entries(state.diagnostics).map(([name, info]) => `
      <div class="diag-item">
        <div class="diag-head">
          <span class="diag-name">${escapeHtml(name)}</span>
          <span class="badge ${info.ok ? 'good' : 'danger'}">${info.ok ? 'OK ' + info.status : 'CHYBA ' + info.status}</span>
        </div>
        <div class="diag-detail mono">${escapeHtml(info.detail)}</div>
      </div>
    `);
    if (c) {
      items.push(`
        <div class="diag-item">
          <div class="diag-head">
            <span class="diag-name">Hardware / SW stanice</span>
            <span class="badge ${c.qcStatus === 1 ? 'good' : 'warn'}">QC ${c.qcStatus ?? '--'}</span>
          </div>
          <div class="diag-detail mono">${escapeHtml(c.softwareType || 'Neznámý')} · ${c.stationID}</div>
        </div>
      `);
    }
    grid.innerHTML = items.join('');
  }

  function renderActiveCharts() {
    const wu = state.cfg.windUnit;
    const ds = getActiveHistoryDataset();
    const labels = { '1day': 'Dnes (5 min)', '7day-hourly': '7 dní hodinově', '7day-daily': '7 dní denně', 'custom': state.customDate || 'Vybraný den' };
    $('chartPointsSummary').textContent = `${ds.length} měření · ${labels[state.chartRange] || ''}`;

    if (state.activeTab === 'actual') {
      MeteoCharts.renderOverviewTempChart(state.todayAll, wu);
      MeteoCharts.renderOverviewForecastChart(state.omHourly);
    } else if (state.activeTab === 'forecast') {
      MeteoCharts.renderForecastCharts(state.wuForecast, state.omHourly, state.omAqi, wu);
    } else if (state.activeTab === 'history') {
      MeteoCharts.renderHistoryCharts(ds, wu, state.chartRange);
    }
  }

  function renderAll() {
    state.delta3h = computeDelta3h();
    state.bio = MeteoAPI.computeBioIndex(state.current, state.omHourly, state.delta3h);
    renderHeader();
    renderHeroAndAstro();
    renderBentoKpis();
    renderForecastTabDetails();
    renderHistorySummaryAndTables();
    renderDiagnostics();
    renderActiveCharts();
  }

  // ==================== NAČÍTÁNÍ DAT ====================

  async function loadAllData() {
    const refreshBtn = $('refreshBtn');
    refreshBtn.classList.add('spinning');
    showBanner('');
    state.diagnostics = {};

    try {
      const canQueryWu = MeteoAPI.hasApiOrProxy(state.cfg);
      let current = null;
      let todayAll = [];
      let hourly7Day = [];
      let daily7Day = [];

      if (canQueryWu) {
        [current, todayAll, hourly7Day, daily7Day] = await Promise.all([
          MeteoAPI.fetchCurrent(state.cfg, state.diagnostics).catch(() => null),
          MeteoAPI.fetchTodayAll(state.cfg, state.diagnostics).catch(() => []),
          MeteoAPI.fetchHourly7Day(state.cfg, state.diagnostics).catch(() => []),
          MeteoAPI.fetchDaily7Day(state.cfg, state.diagnostics).catch(() => [])
        ]);
      }

      state.current = current || (todayAll.length ? todayAll[todayAll.length - 1] : null);
      state.todayAll = todayAll;
      state.hourly7Day = hourly7Day;
      state.daily7Day = daily7Day;

      if (!canQueryWu) {
        $('liveBadge').classList.add('error');
        $('liveStatusText').textContent = 'Chybí API klíč';
        showBanner('Chybí Weather Underground API klíč — zadejte ho v Nastavení (ozubené kolečko vpravo nahoře), nebo lokálně v js/local-config.js.');
      } else if (!state.current) {
        $('liveBadge').classList.add('error');
        $('liveStatusText').textContent = 'Stanice offline / chyba';
        showBanner(`Nepodařilo se načíst aktuální data ze stanice "${state.cfg.stationId}". Zkontrolujte připojení, nastavení WU_API_KEY na serveru nebo vlastní klíč v Nastavení.`);
      }

      const lat = state.current ? state.current.lat : 50.27;
      const lon = state.current ? state.current.lon : 15.858;

      const [wuForecast, omHourly, omAqi] = await Promise.all([
        canQueryWu ? MeteoAPI.fetchWuForecast5Day(state.cfg, lat, lon, state.diagnostics).catch(() => null) : Promise.resolve(null),
        MeteoAPI.fetchOpenMeteoHourly(lat, lon, state.diagnostics).catch(() => null),
        MeteoAPI.fetchOpenMeteoAqi(lat, lon, state.diagnostics).catch(() => null)
      ]);

      state.wuForecast = wuForecast;
      state.omHourly = omHourly;
      state.omAqi = omAqi;

      renderAll();
    } catch (err) {
      showBanner(`Chyba při načítání dat: ${err.message}`);
    } finally {
      refreshBtn.classList.remove('spinning');
      resetCountdown();
      if (window.AndroidBridge && typeof window.AndroidBridge.onRefreshFinished === 'function') {
        window.AndroidBridge.onRefreshFinished();
      }
    }
  }

  async function loadCustomDate(dateStr) {
    if (!dateStr) return;
    const yyyymmdd = dateStr.replace(/-/g, '');
    state.customDate = MeteoAPI.formatCzDate(dateStr);
    $('chartPointsSummary').textContent = `Načítám ${state.customDate}…`;
    try {
      state.customHistory = await MeteoAPI.fetchHistoryDay(state.cfg, yyyymmdd, state.diagnostics);
      renderHistorySummaryAndTables();
      renderActiveCharts();
      renderDiagnostics();
    } catch (err) {
      showBanner(`Nepodařilo se načíst historii pro ${state.customDate}: ${err.message}`);
    }
  }

  // ==================== CSV EXPORT ====================

  function downloadCsv(filename, headers, rows) {
    const bom = '\uFEFF';
    const csv = bom + [headers.join(';'), ...rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';'))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function exportObservationsCsv() {
    const ds = getActiveHistoryDataset();
    if (!ds.length) return;
    const headers = ['Cas', 'Teplota_C', 'RosnyBod_C', 'Vlhkost_%', 'Tlak_hPa', 'Vitr_kmh', 'Naraz_kmh', 'Smer_deg', 'Slunce_Wm2', 'UV', 'Srazky_mm'];
    const rows = ds.map((o) => {
      const m = MeteoAPI.unitBag(o);
      return [
        o.obsTimeLocal, m.tempAvg ?? m.temp ?? '', m.dewptAvg ?? m.dewpt ?? '',
        o.humidityAvg ?? o.humidity ?? '', m.pressureMax ?? m.pressure ?? '',
        m.windspeedAvg ?? m.windSpeed ?? '', m.windgustHigh ?? m.windGust ?? '',
        o.winddirAvg ?? o.winddir ?? '', o.solarRadiationHigh ?? o.solarRadiation ?? '',
        o.uvHigh ?? o.uv ?? '', m.precipTotal ?? ''
      ];
    });
    downloadCsv(`${state.cfg.stationId}_${state.chartRange}_${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
  }

  function exportDailyCsv() {
    if (!state.daily7Day.length) return;
    const headers = ['Datum', 'Max_C', 'Prumer_C', 'Min_C', 'Srazky_mm', 'SlunceMax_Wm2', 'UVMax', 'VitrPrum_kmh', 'NarazMax_kmh', 'Vlhkost_%', 'TlakMin_hPa', 'TlakMax_hPa'];
    const rows = state.daily7Day.map((d) => {
      const m = MeteoAPI.unitBag(d);
      return [
        (d.obsTimeLocal || '').slice(0, 10), m.tempHigh ?? '', m.tempAvg ?? '', m.tempLow ?? '',
        m.precipTotal ?? '', d.solarRadiationHigh ?? '', d.uvHigh ?? '',
        m.windspeedAvg ?? '', m.windgustHigh ?? '', d.humidityAvg ?? '',
        m.pressureMin ?? '', m.pressureMax ?? ''
      ];
    });
    downloadCsv(`${state.cfg.stationId}_7dni_${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
  }

  // ==================== OVLÁDÁNÍ A ANDROID HOOKS ====================

  function switchTab(tabName) {
    if (window.MeteoHints) MeteoHints.hide(true);
    state.activeTab = tabName;
    document.querySelectorAll('.nav-tab').forEach((btn) => {
      const active = btn.dataset.tab === tabName;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('.tab-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `tab-${tabName}`);
    });
    window.scrollTo({ top: 0, behavior: 'instant' });
    requestAnimationFrame(() => {
      renderActiveCharts();
      MeteoCharts.resizeAll();
    });
  }

  // Bridge pro Android nativní aplikaci (SwipeRefresh + Back tlačítko)
  window.refreshFromAndroid = function () { loadAllData(); };
  window.handleAndroidBack = function () {
    const hintPop = $('hintPopover');
    if (hintPop && !hintPop.classList.contains('hidden')) {
      if (window.MeteoHints) MeteoHints.hide(true);
      return true;
    }
    const modal = $('settingsModal');
    if (modal && !modal.classList.contains('hidden')) {
      modal.classList.add('hidden');
      return true;
    }
    if (state.activeTab !== 'actual') {
      switchTab('actual');
      return true;
    }
    return false;
  };

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('iskali85_theme', theme);
    $('themeIconDark').classList.toggle('hidden', theme === 'light');
    $('themeIconLight').classList.toggle('hidden', theme !== 'light');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', theme === 'light' ? '#eef3f9' : '#070b14');
    renderActiveCharts();
  }

  function resetCountdown() {
    if (state.timerId) clearInterval(state.timerId);
    const sec = Number(state.cfg.refreshSec || 0);
    if (sec <= 0) {
      $('footerRefreshTimer').textContent = 'Ruční aktualizace';
      return;
    }
    state.countdown = sec;
    $('footerRefreshTimer').textContent = `Obnovení za ${state.countdown} s`;
    state.timerId = setInterval(() => {
      state.countdown--;
      if (state.countdown <= 0) loadAllData();
      else $('footerRefreshTimer').textContent = `Obnovení za ${state.countdown} s`;
    }, 1000);
  }

  function initEvents() {
    document.querySelectorAll('.nav-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });
    document.querySelectorAll('[data-jump-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.jumpTab));
    });

    // Přepínač jednotek větru (km/h vs m/s)
    document.querySelectorAll('[data-wind-unit]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.windUnit === state.cfg.windUnit);
      btn.addEventListener('click', () => {
        const next = btn.dataset.windUnit;
        if (next === state.cfg.windUnit) return;
        state.cfg = MeteoAPI.saveConfig({ windUnit: next });
        document.querySelectorAll('[data-wind-unit]').forEach((b) => b.classList.toggle('active', b.dataset.windUnit === next));
        renderAll();
      });
    });

    $('refreshBtn').addEventListener('click', loadAllData);

    const savedTheme = localStorage.getItem('iskali85_theme') || 'dark';
    applyTheme(savedTheme);
    $('themeToggleBtn').addEventListener('click', () => {
      applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
    });

    // Historie výběr období
    const todayStr = new Date().toISOString().slice(0, 10);
    $('historyDateInput').value = todayStr;
    $('historyDateInput').max = todayStr;

    document.querySelectorAll('#rangeSegmented .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const range = btn.dataset.range;
        state.chartRange = range;
        document.querySelectorAll('#rangeSegmented .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.range === range));
        $('customDateWrap').classList.toggle('hidden', range !== 'custom');
        if (range === 'custom') {
          loadCustomDate($('historyDateInput').value);
        } else {
          renderHistorySummaryAndTables();
          renderActiveCharts();
        }
      });
    });

    $('loadDateBtn').addEventListener('click', () => loadCustomDate($('historyDateInput').value));
    $('tableSearchInput').addEventListener('input', renderHistorySummaryAndTables);
    $('exportObsCsvBtn').addEventListener('click', exportObservationsCsv);
    $('exportDailyCsvBtn').addEventListener('click', exportDailyCsv);

    // Nastavení modal
    $('settingsBtn').addEventListener('click', () => {
      $('cfgStationId').value = state.cfg.stationId;
      $('cfgApiKey').value = state.cfg.apiKey;
      $('cfgRefreshSec').value = String(state.cfg.refreshSec);
      $('settingsModal').classList.remove('hidden');
    });
    const closeSettings = () => $('settingsModal').classList.add('hidden');
    $('closeSettingsBtn').addEventListener('click', closeSettings);
    $('settingsModal').addEventListener('click', (e) => { if (e.target === $('settingsModal')) closeSettings(); });

    $('settingsForm').addEventListener('submit', (e) => {
      e.preventDefault();
      state.cfg = MeteoAPI.saveConfig({
        stationId: $('cfgStationId').value.trim().toUpperCase(),
        apiKey: $('cfgApiKey').value.trim(),
        refreshSec: Number($('cfgRefreshSec').value)
      });
      closeSettings();
      loadAllData();
    });

    $('resetDefaultsBtn').addEventListener('click', () => {
      state.cfg = MeteoAPI.resetConfig();
      closeSettings();
      loadAllData();
    });

    // Registrace PWA Service Workeru (pro instalaci na Android přes Chrome)
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  // Spuštění
  initEvents();
  if (window.MeteoHints) MeteoHints.init();
  loadAllData();
})();
