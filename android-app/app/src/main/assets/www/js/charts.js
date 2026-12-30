/* ============================================================
   Apache ECharts 5 — České grafy (Aktuální, Předpověď, Historie)
   ============================================================ */
window.MeteoCharts = (function () {
  const instances = {};

  function isLight() {
    return document.documentElement.getAttribute('data-theme') === 'light';
  }

  function themePalette() {
    const light = isLight();
    return {
      text: light ? '#334155' : '#94a3b8',
      textStrong: light ? '#0f172a' : '#f1f5f9',
      grid: light ? 'rgba(15, 23, 42, 0.08)' : 'rgba(148, 163, 184, 0.11)',
      axisLine: light ? 'rgba(15, 23, 42, 0.16)' : 'rgba(148, 163, 184, 0.2)',
      tooltipBg: light ? 'rgba(255, 255, 255, 0.96)' : 'rgba(15, 23, 42, 0.96)',
      tooltipBorder: light ? 'rgba(15, 23, 42, 0.12)' : 'rgba(148, 163, 184, 0.24)',
      sliderBg: light ? 'rgba(15, 23, 42, 0.05)' : 'rgba(148, 163, 184, 0.08)',
      sliderFill: 'rgba(56, 189, 248, 0.22)'
    };
  }

  function getChart(id) {
    const el = document.getElementById(id);
    if (!el || typeof echarts === 'undefined') return null;
    if (!instances[id]) {
      instances[id] = echarts.init(el, null, { renderer: 'canvas' });
    }
    return instances[id];
  }

  function resizeAll() {
    Object.values(instances).forEach((ch) => {
      try { ch.resize(); } catch (_) {}
    });
  }

  window.addEventListener('resize', resizeAll);

  function baseTooltip(t) {
    return {
      trigger: 'axis',
      confine: true,
      backgroundColor: t.tooltipBg,
      borderColor: t.tooltipBorder,
      borderWidth: 1,
      textStyle: { color: t.textStrong, fontFamily: 'Inter, sans-serif', fontSize: 12 },
      axisPointer: {
        type: 'cross',
        lineStyle: { color: 'rgba(56,189,248,0.45)', type: 'dashed' },
        crossStyle: { color: 'rgba(56,189,248,0.35)' },
        label: { backgroundColor: '#0284c7', color: '#fff', fontFamily: 'JetBrains Mono, monospace', fontSize: 11 }
      }
    };
  }

  function areaGrad(topColor, bottomColor) {
    return new echarts.graphic.LinearGradient(0, 0, 0, 1, [
      { offset: 0, color: topColor },
      { offset: 1, color: bottomColor }
    ]);
  }

  function localHourPrefix(omData) {
    if (omData && omData.current && omData.current.time) return omData.current.time.slice(0, 13);
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}`;
  }

  function formatObsTime(obs, mode) {
    const raw = obs.obsTimeLocal || '';
    if (!raw) return '';
    if (mode === '7day-daily') return MeteoAPI.formatCzDateShort(raw);
    if (mode === '7day-hourly') return `${MeteoAPI.formatCzDateShort(raw)} ${raw.slice(11, 16)}`;
    return raw.slice(11, 16);
  }

  function extractSeries(observations, windUnit, mode) {
    const times = [];
    const temp = [], tempHigh = [], tempLow = [], dewpt = [], feels = [];
    const pressure = [];
    const humidity = [], spread = [];
    const wind = [], gust = [], windKmh = [], gustKmh = [], windDir = [];
    const precipRate = [], precipTotal = [];
    const solar = [], uv = [];

    (observations || []).forEach((o) => {
      const m = MeteoAPI.unitBag(o);
      times.push(formatObsTime(o, mode));

      const tAvg = m.tempAvg ?? m.temp ?? null;
      const tHi = m.tempHigh ?? tAvg;
      const tLo = m.tempLow ?? tAvg;
      const dp = m.dewptAvg ?? m.dewpt ?? null;
      const wc = m.windchillAvg ?? m.windChill ?? null;
      const hi = m.heatindexAvg ?? m.heatIndex ?? null;
      const fl = (tAvg != null && tAvg <= 10) ? (wc ?? tAvg) : (hi ?? tAvg);

      temp.push(tAvg);
      tempHigh.push(tHi);
      tempLow.push(tLo);
      dewpt.push(dp);
      feels.push(fl);

      pressure.push(m.pressureMax ?? m.pressure ?? null);

      const hum = o.humidityAvg ?? o.humidity ?? null;
      humidity.push(hum);
      spread.push(tAvg != null && dp != null ? +(tAvg - dp).toFixed(1) : null);

      const wKmh = m.windspeedAvg ?? m.windSpeed ?? 0;
      const gKmh = m.windgustHigh ?? m.windGust ?? 0;
      windKmh.push(wKmh);
      gustKmh.push(gKmh);
      wind.push(MeteoAPI.formatSpeedVal(wKmh, windUnit));
      gust.push(MeteoAPI.formatSpeedVal(gKmh, windUnit));
      windDir.push(o.winddirAvg ?? o.winddir ?? null);

      precipRate.push(m.precipRate ?? 0);
      precipTotal.push(m.precipTotal ?? 0);

      solar.push(o.solarRadiationHigh ?? o.solarRadiation ?? 0);
      uv.push(o.uvHigh ?? o.uv ?? 0);
    });

    return {
      times, temp, tempHigh, tempLow, dewpt, feels,
      pressure, humidity, spread,
      wind, gust, windKmh, gustKmh, windDir, precipRate, precipTotal, solar, uv
    };
  }

  function emptyOption(msg) {
    const t = themePalette();
    return {
      title: { text: msg || 'Žádná data k zobrazení', left: 'center', top: 'middle', textStyle: { color: t.text, fontSize: 13, fontWeight: 500 } },
      xAxis: { show: false }, yAxis: { show: false }, series: []
    };
  }

  // ==================== ZÁLOŽKA 1: AKTUÁLNÍ ====================

  function renderOverviewTempChart(observations, windUnit) {
    const ch = getChart('overviewTempChart');
    if (!ch) return;
    if (!observations || !observations.length) { ch.setOption(emptyOption('Dnes zatím bez záznamů'), true); return; }
    const t = themePalette();
    const s = extractSeries(observations, windUnit, '1day');

    ch.setOption({
      animationDuration: 450,
      tooltip: baseTooltip(t),
      legend: { top: 0, right: 6, textStyle: { color: t.text, fontSize: 11 } },
      grid: { left: 46, right: 14, top: 34, bottom: 26 },
      xAxis: {
        type: 'category', data: s.times, boundaryGap: false,
        axisLine: { lineStyle: { color: t.axisLine } },
        axisLabel: { color: t.text, fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }
      },
      yAxis: {
        type: 'value', scale: true,
        axisLabel: { color: t.text, fontSize: 10, formatter: '{value} °C', fontFamily: 'JetBrains Mono, monospace' },
        splitLine: { lineStyle: { color: t.grid } }
      },
      series: [
        {
          name: 'Teplota', type: 'line', smooth: 0.35, showSymbol: false, data: s.temp,
          lineStyle: { width: 2.5, color: '#fb7185' }, itemStyle: { color: '#fb7185' },
          areaStyle: { color: areaGrad('rgba(251,113,133,0.3)', 'rgba(251,113,133,0.01)') },
          markLine: {
            silent: true, symbol: 'none',
            lineStyle: { color: 'rgba(56,189,248,0.45)', type: 'dashed' },
            label: { formatter: '0 °C', color: '#38bdf8', fontSize: 10 },
            data: [{ yAxis: 0 }]
          }
        },
        {
          name: 'Rosný bod', type: 'line', smooth: 0.35, showSymbol: false, data: s.dewpt,
          lineStyle: { width: 2, color: '#38bdf8', type: 'dashed' }, itemStyle: { color: '#38bdf8' }
        }
      ]
    }, true);
  }

  function renderOverviewForecastChart(omData) {
    const ch = getChart('overviewForecastChart');
    if (!ch) return;
    if (!omData || !omData.hourly) { ch.setOption(emptyOption('Hodinová předpověď nedostupná'), true); return; }

    const t = themePalette();
    const h = omData.hourly;
    const refTime = localHourPrefix(omData);
    let startIdx = h.time.findIndex((tm) => tm.slice(0, 13) >= refTime);
    if (startIdx < 0) startIdx = 0;
    const endIdx = Math.min(startIdx + 24, h.time.length);

    const labels = [], temps = [], pops = [];
    for (let i = startIdx; i < endIdx; i++) {
      labels.push(h.time[i].slice(11, 16));
      temps.push(+Number(h.temperature_2m[i]).toFixed(1));
      pops.push(h.precipitation_probability[i] ?? 0);
    }

    ch.setOption({
      animationDuration: 450,
      tooltip: baseTooltip(t),
      legend: { top: 0, right: 6, textStyle: { color: t.text, fontSize: 11 } },
      grid: { left: 46, right: 40, top: 34, bottom: 26 },
      xAxis: {
        type: 'category', data: labels,
        axisLine: { lineStyle: { color: t.axisLine } },
        axisLabel: { color: t.text, fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }
      },
      yAxis: [
        { type: 'value', scale: true, axisLabel: { color: t.text, fontSize: 10, formatter: '{value} °C', fontFamily: 'JetBrains Mono, monospace' }, splitLine: { lineStyle: { color: t.grid } } },
        { type: 'value', min: 0, max: 100, axisLabel: { color: '#38bdf8', fontSize: 10, formatter: '{value} %', fontFamily: 'JetBrains Mono, monospace' }, splitLine: { show: false } }
      ],
      series: [
        { name: 'Šance deště', type: 'bar', yAxisIndex: 1, barMaxWidth: 14, data: pops, itemStyle: { color: 'rgba(56, 189, 248, 0.34)', borderRadius: [4, 4, 0, 0] } },
        {
          name: 'Teplota', type: 'line', smooth: 0.38, showSymbol: false, data: temps,
          lineStyle: { width: 2.5, color: '#a78bfa' }, itemStyle: { color: '#a78bfa' },
          areaStyle: { color: areaGrad('rgba(167,139,250,0.28)', 'rgba(167,139,250,0.01)') }
        }
      ]
    }, true);
  }

  // ==================== ZÁLOŽKA 2: PŘEDPOVĚĎ ====================

  function renderForecastCharts(wuForecast, omHourly, omAqi, windUnit) {
    const t = themePalette();
    const wLabel = MeteoAPI.windUnitLabel(windUnit);

    // 2a. Slunce, Oblačnost & Viditelnost / Mlha (48 h)
    const chSky = getChart('chartSkyFog');
    if (chSky) {
      if (!omHourly || !omHourly.hourly) { chSky.setOption(emptyOption('Data o oblačnosti a mlze nedostupná'), true); }
      else {
        const h = omHourly.hourly;
        const refTime = localHourPrefix(omHourly);
        let startIdx = h.time.findIndex((tm) => tm.slice(0, 13) >= refTime);
        if (startIdx < 0) startIdx = 0;
        const endIdx = Math.min(startIdx + 48, h.time.length);

        const times = [], cloud = [], sunMin = [], visKm = [];
        for (let i = startIdx; i < endIdx; i++) {
          times.push(`${MeteoAPI.formatCzDateShort(h.time[i])} ${h.time[i].slice(11, 16)}`);
          cloud.push(h.cloud_cover[i] ?? 0);
          sunMin.push(Math.round((h.sunshine_duration ? (h.sunshine_duration[i] || 0) : 0) / 60));
          const vKm = h.visibility && h.visibility[i] != null ? +(Math.min(25000, h.visibility[i]) / 1000).toFixed(1) : null;
          visKm.push(vKm);
        }

        chSky.setOption({
          animationDuration: 450,
          tooltip: baseTooltip(t),
          legend: { top: 0, right: 6, textStyle: { color: t.text, fontSize: 11 } },
          grid: { left: 46, right: 48, top: 36, bottom: 26 },
          xAxis: { type: 'category', data: times, axisLine: { lineStyle: { color: t.axisLine } }, axisLabel: { color: t.text, fontSize: 10, fontFamily: 'JetBrains Mono, monospace' } },
          yAxis: [
            { type: 'value', min: 0, max: 100, axisLabel: { color: t.text, fontSize: 10, formatter: '{value} %', fontFamily: 'JetBrains Mono, monospace' }, splitLine: { lineStyle: { color: t.grid } } },
            { type: 'value', min: 0, max: 25, axisLabel: { color: '#34d399', fontSize: 10, formatter: '{value} km', fontFamily: 'JetBrains Mono, monospace' }, splitLine: { show: false } }
          ],
          series: [
            {
              name: 'Oblačnost (%)', type: 'line', smooth: 0.35, showSymbol: false, data: cloud,
              lineStyle: { width: 1.6, color: '#94a3b8' }, itemStyle: { color: '#94a3b8' },
              areaStyle: { color: areaGrad('rgba(148,163,184,0.28)', 'rgba(148,163,184,0.03)') }
            },
            {
              name: 'Slunce (min/h)', type: 'bar', barMaxWidth: 10, data: sunMin,
              itemStyle: { color: 'rgba(251, 191, 36, 0.78)', borderRadius: [3, 3, 0, 0] }
            },
            {
              name: 'Viditelnost (km)', type: 'line', yAxisIndex: 1, smooth: 0.3, showSymbol: false, data: visKm,
              lineStyle: { width: 2.2, color: '#34d399' }, itemStyle: { color: '#34d399' },
              markLine: {
                silent: true, symbol: 'none',
                lineStyle: { color: '#fb7185', type: 'dashed' },
                label: { formatter: 'Mlha (<1 km)', color: '#fb7185', fontSize: 10, position: 'insideEndTop' },
                data: [{ yAxis: 1 }]
              }
            }
          ]
        }, true);
      }
    }

    // 2b. 48h Meteogram (Déšť, pravděpodobnost, teplota)
    const chMeteo = getChart('chartHourlyMeteogram');
    if (chMeteo) {
      if (!omHourly || !omHourly.hourly) { chMeteo.setOption(emptyOption('Hodinový meteogram nedostupný'), true); }
      else {
        const h = omHourly.hourly;
        const refTime = localHourPrefix(omHourly);
        let startIdx = h.time.findIndex((tm) => tm.slice(0, 13) >= refTime);
        if (startIdx < 0) startIdx = 0;
        const endIdx = Math.min(startIdx + 48, h.time.length);

        const times = [], temps = [], feels = [], rain = [], pop = [];
        for (let i = startIdx; i < endIdx; i++) {
          times.push(`${MeteoAPI.formatCzDateShort(h.time[i])} ${h.time[i].slice(11, 16)}`);
          temps.push(+Number(h.temperature_2m[i]).toFixed(1));
          feels.push(+Number(h.apparent_temperature[i]).toFixed(1));
          rain.push(+Number(h.precipitation[i] || 0).toFixed(2));
          pop.push(h.precipitation_probability[i] ?? 0);
        }

        chMeteo.setOption({
          animationDuration: 450,
          tooltip: baseTooltip(t),
          legend: { top: 0, right: 6, textStyle: { color: t.text, fontSize: 11 } },
          grid: { left: 46, right: 44, top: 36, bottom: 52 },
          dataZoom: [
            { type: 'inside' },
            { type: 'slider', height: 20, bottom: 6, backgroundColor: t.sliderBg, fillerColor: t.sliderFill, borderColor: 'transparent', textStyle: { color: t.text, fontSize: 10 } }
          ],
          xAxis: { type: 'category', data: times, axisLine: { lineStyle: { color: t.axisLine } }, axisLabel: { color: t.text, fontSize: 10, fontFamily: 'JetBrains Mono, monospace' } },
          yAxis: [
            { type: 'value', scale: true, axisLabel: { color: t.text, fontSize: 10, formatter: '{value} °C', fontFamily: 'JetBrains Mono, monospace' }, splitLine: { lineStyle: { color: t.grid } } },
            { type: 'value', min: 0, max: 100, axisLabel: { color: '#38bdf8', fontSize: 10, formatter: '{value} %', fontFamily: 'JetBrains Mono, monospace' }, splitLine: { show: false } },
            { type: 'value', min: 0, show: false }
          ],
          series: [
            { name: 'Srážky (mm)', type: 'bar', yAxisIndex: 2, barMaxWidth: 10, data: rain, itemStyle: { color: '#0284c7', borderRadius: [3, 3, 0, 0] } },
            { name: 'Šance deště (%)', type: 'line', yAxisIndex: 1, smooth: 0.3, showSymbol: false, data: pop, lineStyle: { width: 1.7, color: '#38bdf8', type: 'dashed' }, itemStyle: { color: '#38bdf8' } },
            { name: 'Pocitově (°C)', type: 'line', smooth: 0.35, showSymbol: false, data: feels, lineStyle: { width: 1.7, color: '#fbbf24' }, itemStyle: { color: '#fbbf24' } },
            {
              name: 'Teplota (°C)', type: 'line', smooth: 0.35, showSymbol: false, data: temps,
              lineStyle: { width: 2.6, color: '#fb7185' }, itemStyle: { color: '#fb7185' },
              areaStyle: { color: areaGrad('rgba(251,113,133,0.24)', 'rgba(251,113,133,0.01)') }
            }
          ]
        }, true);
      }
    }

    // 2c. Předpokládaný vítr & nárazy (48 h)
    const chWind = getChart('chartForecastWind');
    if (chWind) {
      if (!omHourly || !omHourly.hourly) { chWind.setOption(emptyOption('Předpověď větru nedostupná'), true); }
      else {
        const h = omHourly.hourly;
        const refTime = localHourPrefix(omHourly);
        let startIdx = h.time.findIndex((tm) => tm.slice(0, 13) >= refTime);
        if (startIdx < 0) startIdx = 0;
        const endIdx = Math.min(startIdx + 48, h.time.length);

        const times = [], wind = [], gusts = [], dirs = [];
        for (let i = startIdx; i < endIdx; i++) {
          times.push(h.time[i].slice(11, 16));
          wind.push(MeteoAPI.formatSpeedVal(h.wind_speed_10m[i], windUnit));
          gusts.push(MeteoAPI.formatSpeedVal(h.wind_gusts_10m[i], windUnit));
          dirs.push(MeteoAPI.cardinalFromDeg(h.wind_direction_10m[i]));
        }

        chWind.setOption({
          animationDuration: 450,
          tooltip: {
            ...baseTooltip(t),
            formatter: (params) => {
              if (!params || !params.length) return '';
              const idx = params[0].dataIndex;
              const lines = [`<strong>${params[0].axisValue}</strong> · Směr: <strong>${dirs[idx]}</strong>`];
              params.forEach((p) => lines.push(`${p.marker} ${p.seriesName}: <strong>${p.value} ${wLabel}</strong>`));
              return lines.join('<br/>');
            }
          },
          legend: { top: 0, right: 6, textStyle: { color: t.text, fontSize: 11 } },
          grid: { left: 48, right: 16, top: 34, bottom: 26 },
          xAxis: { type: 'category', data: times, boundaryGap: false, axisLine: { lineStyle: { color: t.axisLine } }, axisLabel: { color: t.text, fontSize: 10, fontFamily: 'JetBrains Mono, monospace' } },
          yAxis: { type: 'value', min: 0, axisLabel: { color: t.text, fontSize: 10, formatter: `{value} ${wLabel}`, fontFamily: 'JetBrains Mono, monospace' }, splitLine: { lineStyle: { color: t.grid } } },
          series: [
            {
              name: 'Nárazy', type: 'line', smooth: 0.3, showSymbol: false, data: gusts,
              lineStyle: { width: 1.8, color: '#f59e0b', type: 'dashed' }, itemStyle: { color: '#f59e0b' },
              areaStyle: { color: areaGrad('rgba(245,158,11,0.16)', 'rgba(245,158,11,0.01)') }
            },
            {
              name: 'Vítr', type: 'line', smooth: 0.3, showSymbol: false, data: wind,
              lineStyle: { width: 2.5, color: '#38bdf8' }, itemStyle: { color: '#38bdf8' },
              areaStyle: { color: areaGrad('rgba(56,189,248,0.25)', 'rgba(56,189,248,0.01)') }
            }
          ]
        }, true);
      }
    }

    // 2d. Vývoj tlaku vzduchu 48 h (Bio tlak)
    const chFpres = getChart('chartForecastPressure');
    if (chFpres) {
      if (!omHourly || !omHourly.hourly || !omHourly.hourly.surface_pressure) { chFpres.setOption(emptyOption('Předpověď tlaku nedostupná'), true); }
      else {
        const h = omHourly.hourly;
        const refTime = localHourPrefix(omHourly);
        let startIdx = h.time.findIndex((tm) => tm.slice(0, 13) >= refTime);
        if (startIdx < 0) startIdx = 0;
        const endIdx = Math.min(startIdx + 48, h.time.length);

        const times = [], pres = [];
        for (let i = startIdx; i < endIdx; i++) {
          times.push(h.time[i].slice(11, 16));
          pres.push(+Number(h.surface_pressure[i]).toFixed(1));
        }

        chFpres.setOption({
          animationDuration: 450,
          tooltip: baseTooltip(t),
          legend: { top: 0, right: 6, textStyle: { color: t.text, fontSize: 11 } },
          grid: { left: 56, right: 16, top: 34, bottom: 26 },
          xAxis: { type: 'category', data: times, boundaryGap: false, axisLine: { lineStyle: { color: t.axisLine } }, axisLabel: { color: t.text, fontSize: 10, fontFamily: 'JetBrains Mono, monospace' } },
          yAxis: {
            type: 'value', scale: true,
            min: (v) => Math.floor(v.min - 2),
            max: (v) => Math.ceil(v.max + 2),
            axisLabel: { color: t.text, fontSize: 10, formatter: '{value} hPa', fontFamily: 'JetBrains Mono, monospace' },
            splitLine: { lineStyle: { color: t.grid } }
          },
          series: [{
            name: 'Tlak vzduchu (hPa)', type: 'line', smooth: 0.35, showSymbol: false, data: pres,
            lineStyle: { width: 2.5, color: '#34d399' }, itemStyle: { color: '#34d399' },
            areaStyle: { color: areaGrad('rgba(52,211,153,0.24)', 'rgba(52,211,153,0.01)') },
            markLine: {
              silent: true, symbol: 'none',
              lineStyle: { color: 'rgba(148,163,184,0.45)', type: 'dashed' },
              label: { formatter: '1013 hPa', color: t.text, fontSize: 10 },
              data: [{ yAxis: 1013.25 }]
            }
          }]
        }, true);
      }
    }

    // 2e. WU 5denní graf
    const chWu5 = getChart('chartWuFiveDay');
    if (chWu5) {
      if (!wuForecast || !wuForecast.dayOfWeek) { chWu5.setOption(emptyOption('WU 5denní předpověď nedostupná'), true); }
      else {
        const days = wuForecast.dayOfWeek.map((d) => d.slice(0, 3));
        chWu5.setOption({
          animationDuration: 450,
          tooltip: baseTooltip(t),
          legend: { top: 0, right: 6, textStyle: { color: t.text, fontSize: 11 } },
          grid: { left: 46, right: 44, top: 34, bottom: 26 },
          xAxis: { type: 'category', data: days, axisLine: { lineStyle: { color: t.axisLine } }, axisLabel: { color: t.text, fontSize: 11, fontWeight: 600 } },
          yAxis: [
            { type: 'value', scale: true, axisLabel: { color: t.text, fontSize: 10, formatter: '{value} °C', fontFamily: 'JetBrains Mono, monospace' }, splitLine: { lineStyle: { color: t.grid } } },
            { type: 'value', min: 0, axisLabel: { color: '#38bdf8', fontSize: 10, formatter: '{value} mm', fontFamily: 'JetBrains Mono, monospace' }, splitLine: { show: false } }
          ],
          series: [
            { name: 'Srážky (mm)', type: 'bar', yAxisIndex: 1, barMaxWidth: 24, data: wuForecast.qpf || [], itemStyle: { color: 'rgba(56,189,248,0.38)', borderRadius: [5, 5, 0, 0] } },
            { name: 'Denní maximum', type: 'line', smooth: 0.35, symbolSize: 8, data: wuForecast.calendarDayTemperatureMax, lineStyle: { width: 2.5, color: '#fb7185' }, itemStyle: { color: '#fb7185' } },
            { name: 'Noční minimum', type: 'line', smooth: 0.35, symbolSize: 8, data: wuForecast.calendarDayTemperatureMin, lineStyle: { width: 2.5, color: '#38bdf8' }, itemStyle: { color: '#38bdf8' } }
          ]
        }, true);
      }
    }

    // 2f. Kvalita ovzduší (48 h)
    const chAqi = getChart('chartAqiForecast');
    if (chAqi) {
      if (!omAqi || !omAqi.hourly) { chAqi.setOption(emptyOption('Předpověď kvality ovzduší nedostupná'), true); }
      else {
        const h = omAqi.hourly;
        const times = h.time.map((tm) => `${MeteoAPI.formatCzDateShort(tm)} ${tm.slice(11, 16)}`);
        chAqi.setOption({
          animationDuration: 450,
          tooltip: baseTooltip(t),
          legend: { top: 0, right: 6, textStyle: { color: t.text, fontSize: 11 } },
          grid: { left: 44, right: 44, top: 34, bottom: 26 },
          xAxis: { type: 'category', data: times, boundaryGap: false, axisLine: { lineStyle: { color: t.axisLine } }, axisLabel: { color: t.text, fontSize: 10, fontFamily: 'JetBrains Mono, monospace' } },
          yAxis: [
            { type: 'value', min: 0, axisLabel: { color: t.text, fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }, splitLine: { lineStyle: { color: t.grid } } },
            { type: 'value', min: 0, axisLabel: { color: '#a78bfa', fontSize: 10, formatter: '{value} µg', fontFamily: 'JetBrains Mono, monospace' }, splitLine: { show: false } }
          ],
          series: [
            { name: 'Evropský AQI', type: 'line', smooth: 0.35, showSymbol: false, data: h.european_aqi, lineStyle: { width: 2.5, color: '#34d399' }, itemStyle: { color: '#34d399' }, areaStyle: { color: areaGrad('rgba(52,211,153,0.24)', 'rgba(52,211,153,0.01)') } },
            { name: 'PM2.5 (µg/m³)', type: 'line', yAxisIndex: 1, smooth: 0.35, showSymbol: false, data: h.pm2_5, lineStyle: { width: 2, color: '#a78bfa' }, itemStyle: { color: '#a78bfa' } },
            { name: 'PM10 (µg/m³)', type: 'line', yAxisIndex: 1, smooth: 0.35, showSymbol: false, data: h.pm10, lineStyle: { width: 1.8, color: '#fbbf24', type: 'dashed' }, itemStyle: { color: '#fbbf24' } }
          ]
        }, true);
      }
    }
  }

  // ==================== ZÁLOŽKA 3: HISTORIE ====================

  function renderHistoryCharts(observations, windUnit, mode) {
    const t = themePalette();
    const wLabel = MeteoAPI.windUnitLabel(windUnit);
    const hasData = observations && observations.length > 0;
    const s = hasData ? extractSeries(observations, windUnit, mode) : null;

    // 3a. Srážky
    const chPrecip = getChart('chartPrecipFull');
    if (chPrecip) {
      if (!hasData) { chPrecip.setOption(emptyOption('Žádné záznamy o srážkách'), true); }
      else {
        chPrecip.setOption({
          animationDuration: 450,
          tooltip: baseTooltip(t),
          legend: { top: 0, right: 6, textStyle: { color: t.text, fontSize: 11 } },
          grid: { left: 48, right: 48, top: 34, bottom: 26 },
          xAxis: { type: 'category', data: s.times, axisLine: { lineStyle: { color: t.axisLine } }, axisLabel: { color: t.text, fontSize: 10, fontFamily: 'JetBrains Mono, monospace' } },
          yAxis: [
            { type: 'value', min: 0, minInterval: 0.5, axisLabel: { color: t.text, fontSize: 10, formatter: '{value} mm', fontFamily: 'JetBrains Mono, monospace' }, splitLine: { lineStyle: { color: t.grid } } },
            { type: 'value', min: 0, minInterval: 0.5, axisLabel: { color: '#38bdf8', fontSize: 10, formatter: '{value} mm/h', fontFamily: 'JetBrains Mono, monospace' }, splitLine: { show: false } }
          ],
          series: [
            { name: 'Úhrn (mm)', type: 'line', step: 'end', showSymbol: false, data: s.precipTotal, lineStyle: { width: 2.3, color: '#60a5fa' }, itemStyle: { color: '#60a5fa' }, areaStyle: { color: areaGrad('rgba(96,165,250,0.28)', 'rgba(96,165,250,0.02)') } },
            { name: 'Intenzita (mm/h)', type: 'bar', yAxisIndex: 1, barMaxWidth: 12, data: s.precipRate, itemStyle: { color: '#38bdf8', borderRadius: [3, 3, 0, 0] } }
          ]
        }, true);
      }
    }

    // 3b. Slunce & UV
    const chSolar = getChart('chartSolarFull');
    if (chSolar) {
      if (!hasData) { chSolar.setOption(emptyOption('Žádné záznamy ze solárního čidla'), true); }
      else {
        chSolar.setOption({
          animationDuration: 450,
          tooltip: baseTooltip(t),
          legend: { top: 0, right: 6, textStyle: { color: t.text, fontSize: 11 } },
          grid: { left: 54, right: 42, top: 34, bottom: 26 },
          xAxis: { type: 'category', data: s.times, boundaryGap: false, axisLine: { lineStyle: { color: t.axisLine } }, axisLabel: { color: t.text, fontSize: 10, fontFamily: 'JetBrains Mono, monospace' } },
          yAxis: [
            { type: 'value', min: 0, axisLabel: { color: t.text, fontSize: 10, formatter: '{value} W/m²', fontFamily: 'JetBrains Mono, monospace' }, splitLine: { lineStyle: { color: t.grid } } },
            { type: 'value', min: 0, max: (v) => Math.max(3, Math.ceil(v.max + 1)), axisLabel: { color: '#c084fc', fontSize: 10, formatter: 'UV {value}', fontFamily: 'JetBrains Mono, monospace' }, splitLine: { show: false } }
          ],
          series: [
            { name: 'Osvit (W/m²)', type: 'line', smooth: 0.35, showSymbol: false, data: s.solar, lineStyle: { width: 2.5, color: '#fbbf24' }, itemStyle: { color: '#fbbf24' }, areaStyle: { color: areaGrad('rgba(251,191,36,0.3)', 'rgba(251,191,36,0.01)') } },
            { name: 'UV index', type: 'line', yAxisIndex: 1, smooth: 0.35, showSymbol: false, data: s.uv, lineStyle: { width: 2, color: '#c084fc' }, itemStyle: { color: '#c084fc' } }
          ]
        }, true);
      }
    }

    // 3c. Vítr & Nárazy
    const chWind = getChart('chartWindFull');
    if (chWind) {
      if (!hasData) { chWind.setOption(emptyOption('Žádné záznamy o větru'), true); }
      else {
        chWind.setOption({
          animationDuration: 450,
          tooltip: baseTooltip(t),
          legend: { top: 0, right: 6, textStyle: { color: t.text, fontSize: 11 } },
          grid: { left: 48, right: 14, top: 34, bottom: 26 },
          xAxis: { type: 'category', data: s.times, boundaryGap: false, axisLine: { lineStyle: { color: t.axisLine } }, axisLabel: { color: t.text, fontSize: 10, fontFamily: 'JetBrains Mono, monospace' } },
          yAxis: { type: 'value', min: 0, axisLabel: { color: t.text, fontSize: 10, formatter: `{value} ${wLabel}`, fontFamily: 'JetBrains Mono, monospace' }, splitLine: { lineStyle: { color: t.grid } } },
          series: [
            { name: `Nárazy (${wLabel})`, type: 'line', smooth: 0.25, showSymbol: false, data: s.gust, lineStyle: { width: 1.8, color: '#f59e0b' }, itemStyle: { color: '#f59e0b' }, areaStyle: { color: areaGrad('rgba(245,158,11,0.18)', 'rgba(245,158,11,0.01)') } },
            { name: `Rychlost (${wLabel})`, type: 'line', smooth: 0.3, showSymbol: false, data: s.wind, lineStyle: { width: 2.5, color: '#38bdf8' }, itemStyle: { color: '#38bdf8' }, areaStyle: { color: areaGrad('rgba(56,189,248,0.28)', 'rgba(56,189,248,0.01)') } }
          ]
        }, true);
      }
    }

    // 3d. Větrná růžice (české směry S/SV/V/JV/J/JZ/Z/SZ)
    const chRose = getChart('chartWindRose');
    if (chRose) {
      if (!hasData) { chRose.setOption(emptyOption('Žádná data pro větrnou růžici'), true); }
      else {
        const sectors = ['S', 'SSV', 'SV', 'VSV', 'V', 'VJV', 'JV', 'JJV', 'J', 'JJZ', 'JZ', 'ZJZ', 'Z', 'ZSZ', 'SZ', 'SSZ'];
        const b1 = Array(16).fill(0), b2 = Array(16).fill(0), b3 = Array(16).fill(0), b4 = Array(16).fill(0);
        const l1 = windUnit === 'ms' ? '< 2 m/s' : '< 8 km/h';
        const l2 = windUnit === 'ms' ? '2–5,5' : '8–20';
        const l3 = windUnit === 'ms' ? '5,5–9' : '20–32';
        const l4 = windUnit === 'ms' ? '> 9 m/s' : '> 32 km/h';

        s.windDir.forEach((deg, idx) => {
          if (deg == null || Number.isNaN(Number(deg))) return;
          const sector = Math.round(((Number(deg) % 360) / 22.5)) % 16;
          const spd = Number(s.gustKmh[idx] || s.windKmh[idx] || 0);
          if (spd < 8) b1[sector]++;
          else if (spd < 20) b2[sector]++;
          else if (spd < 32) b3[sector]++;
          else b4[sector]++;
        });

        chRose.setOption({
          animationDuration: 500,
          tooltip: {
            trigger: 'item', confine: true,
            backgroundColor: t.tooltipBg, borderColor: t.tooltipBorder,
            textStyle: { color: t.textStrong, fontSize: 12 },
            formatter: (p) => `Směr <strong>${p.name}</strong><br/>${p.seriesName}: <strong>${p.value}×</strong>`
          },
          legend: { bottom: 0, textStyle: { color: t.text, fontSize: 10 }, itemWidth: 10, itemHeight: 10 },
          polar: { radius: ['12%', '74%'], center: ['50%', '46%'] },
          angleAxis: {
            type: 'category', data: sectors, startAngle: 90, clockwise: true,
            axisLine: { lineStyle: { color: t.axisLine } },
            axisLabel: { color: t.text, fontSize: 10, fontFamily: 'JetBrains Mono, monospace' },
            splitLine: { show: true, lineStyle: { color: t.grid } }
          },
          radiusAxis: { axisLine: { show: false }, axisLabel: { show: false }, splitLine: { lineStyle: { color: t.grid } } },
          series: [
            { type: 'bar', data: b1, coordinateSystem: 'polar', name: l1, stack: 'w', itemStyle: { color: '#38bdf8' } },
            { type: 'bar', data: b2, coordinateSystem: 'polar', name: l2, stack: 'w', itemStyle: { color: '#34d399' } },
            { type: 'bar', data: b3, coordinateSystem: 'polar', name: l3, stack: 'w', itemStyle: { color: '#fbbf24' } },
            { type: 'bar', data: b4, coordinateSystem: 'polar', name: l4, stack: 'w', itemStyle: { color: '#fb7185' } }
          ]
        }, true);
      }
    }

    // 3e. Teplota Full
    const chTemp = getChart('chartTempFull');
    if (chTemp) {
      if (!hasData) { chTemp.setOption(emptyOption('Žádné záznamy teploty'), true); }
      else {
        const series = [
          {
            name: 'Teplota', type: 'line', smooth: 0.32, showSymbol: mode === '7day-daily', symbolSize: 6, data: s.temp,
            lineStyle: { width: 2.5, color: '#fb7185' }, itemStyle: { color: '#fb7185' },
            areaStyle: { color: areaGrad('rgba(251,113,133,0.26)', 'rgba(251,113,133,0.01)') },
            markLine: {
              silent: true, symbol: 'none',
              lineStyle: { color: 'rgba(56,189,248,0.45)', type: 'dashed' },
              label: { formatter: 'Bod mrazu (0 °C)', color: '#38bdf8', fontSize: 10, position: 'insideEndTop' },
              data: [{ yAxis: 0 }]
            }
          },
          { name: 'Pocitová', type: 'line', smooth: 0.32, showSymbol: false, data: s.feels, lineStyle: { width: 1.8, color: '#fbbf24' }, itemStyle: { color: '#fbbf24' } },
          { name: 'Rosný bod', type: 'line', smooth: 0.32, showSymbol: false, data: s.dewpt, lineStyle: { width: 2, color: '#38bdf8', type: 'dashed' }, itemStyle: { color: '#38bdf8' } }
        ];
        if (mode !== '1day' && mode !== 'custom') {
          series.push(
            { name: 'Max', type: 'line', smooth: 0.3, showSymbol: false, data: s.tempHigh, lineStyle: { width: 1.2, color: '#f43f5e', opacity: 0.6 }, itemStyle: { color: '#f43f5e' } },
            { name: 'Min', type: 'line', smooth: 0.3, showSymbol: false, data: s.tempLow, lineStyle: { width: 1.2, color: '#60a5fa', opacity: 0.6 }, itemStyle: { color: '#60a5fa' } }
          );
        }
        chTemp.setOption({
          animationDuration: 450,
          tooltip: baseTooltip(t),
          legend: { top: 0, right: 6, textStyle: { color: t.text, fontSize: 11 } },
          grid: { left: 48, right: 16, top: 36, bottom: 54 },
          dataZoom: [
            { type: 'inside' },
            { type: 'slider', height: 20, bottom: 8, backgroundColor: t.sliderBg, fillerColor: t.sliderFill, borderColor: 'transparent', textStyle: { color: t.text, fontSize: 10 } }
          ],
          xAxis: { type: 'category', data: s.times, boundaryGap: false, axisLine: { lineStyle: { color: t.axisLine } }, axisLabel: { color: t.text, fontSize: 10, fontFamily: 'JetBrains Mono, monospace' } },
          yAxis: { type: 'value', scale: true, axisLabel: { color: t.text, fontSize: 10, formatter: '{value} °C', fontFamily: 'JetBrains Mono, monospace' }, splitLine: { lineStyle: { color: t.grid } } },
          series
        }, true);
      }
    }

    // 3f. Tlak Full
    const chPres = getChart('chartPressureFull');
    if (chPres) {
      if (!hasData) { chPres.setOption(emptyOption('Žádné záznamy tlaku'), true); }
      else {
        chPres.setOption({
          animationDuration: 450,
          tooltip: baseTooltip(t),
          legend: { top: 0, right: 6, textStyle: { color: t.text, fontSize: 11 } },
          grid: { left: 58, right: 14, top: 34, bottom: 26 },
          xAxis: { type: 'category', data: s.times, boundaryGap: false, axisLine: { lineStyle: { color: t.axisLine } }, axisLabel: { color: t.text, fontSize: 10, fontFamily: 'JetBrains Mono, monospace' } },
          yAxis: {
            type: 'value', scale: true,
            min: (v) => +(v.min - 1.5).toFixed(1),
            max: (v) => +(v.max + 1.5).toFixed(1),
            axisLabel: { color: t.text, fontSize: 10, fontFamily: 'JetBrains Mono, monospace' },
            splitLine: { lineStyle: { color: t.grid } }
          },
          series: [{
            name: 'Tlak (hPa)', type: 'line', smooth: 0.3, showSymbol: false, data: s.pressure,
            lineStyle: { width: 2.5, color: '#34d399' }, itemStyle: { color: '#34d399' },
            areaStyle: { color: areaGrad('rgba(52,211,153,0.25)', 'rgba(52,211,153,0.01)') },
            markLine: {
              silent: true, symbol: 'none',
              lineStyle: { color: 'rgba(148,163,184,0.45)', type: 'dashed' },
              label: { formatter: '1013,25 hPa', color: t.text, fontSize: 10 },
              data: [{ yAxis: 1013.25 }]
            }
          }]
        }, true);
      }
    }

    // 3g. Vlhkost & rozdíl rosného bodu
    const chHum = getChart('chartHumidityFull');
    if (chHum) {
      if (!hasData) { chHum.setOption(emptyOption('Žádné záznamy vlhkosti'), true); }
      else {
        chHum.setOption({
          animationDuration: 450,
          tooltip: baseTooltip(t),
          legend: { top: 0, right: 6, textStyle: { color: t.text, fontSize: 11 } },
          grid: { left: 44, right: 44, top: 34, bottom: 26 },
          xAxis: { type: 'category', data: s.times, boundaryGap: false, axisLine: { lineStyle: { color: t.axisLine } }, axisLabel: { color: t.text, fontSize: 10, fontFamily: 'JetBrains Mono, monospace' } },
          yAxis: [
            { type: 'value', min: 0, max: 100, axisLabel: { color: t.text, fontSize: 10, formatter: '{value} %', fontFamily: 'JetBrains Mono, monospace' }, splitLine: { lineStyle: { color: t.grid } } },
            { type: 'value', scale: true, axisLabel: { color: '#a78bfa', fontSize: 10, formatter: 'Δ{value}°C', fontFamily: 'JetBrains Mono, monospace' }, splitLine: { show: false } }
          ],
          series: [
            { name: 'Vlhkost (%)', type: 'line', smooth: 0.35, showSymbol: false, data: s.humidity, lineStyle: { width: 2.5, color: '#38bdf8' }, itemStyle: { color: '#38bdf8' }, areaStyle: { color: areaGrad('rgba(56,189,248,0.26)', 'rgba(56,189,248,0.01)') } },
            { name: 'Rozdíl T−Td (°C)', type: 'line', yAxisIndex: 1, smooth: 0.35, showSymbol: false, data: s.spread, lineStyle: { width: 1.8, color: '#a78bfa', type: 'dashed' }, itemStyle: { color: '#a78bfa' } }
          ]
        }, true);
      }
    }
  }

  return {
    renderOverviewTempChart,
    renderOverviewForecastChart,
    renderForecastCharts,
    renderHistoryCharts,
    resizeAll
  };
})();
