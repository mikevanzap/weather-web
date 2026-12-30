/**
 * Cloudflare Pages Function: /api/weather
 * Bezpečná serverová proxy pro Weather Underground PWS API s edge kešováním.
 *
 * Nastavení v Cloudflare Pages -> Settings -> Environment variables (Secret):
 *   WU_API_KEY     = tvůj Weather Underground API klíč (povinné)
 *   WU_STATION_ID  = výchozí ID stanice (volitelné, výchozí: ISKALI85)
 */

const CACHE_TTL_SEC = {
  current: 60,
  today: 120,
  hourly7day: 300,
  daily7day: 600,
  history: 3600,
  forecast: 1800,
};

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const apiKey = (env.WU_API_KEY || '').trim();
  if (!apiKey) {
    return jsonResponse(
      { error: 'Server nemá nastavenou proměnnou WU_API_KEY v Cloudflare Pages.' },
      503
    );
  }

  const url = new URL(request.url);
  const type = (url.searchParams.get('type') || '').trim();
  const defaultStation = (env.WU_STATION_ID || 'ISKALI85').trim().toUpperCase();
  const stationId = (url.searchParams.get('stationId') || defaultStation).trim().toUpperCase();

  if (!/^[A-Z0-9_-]{3,24}$/.test(stationId)) {
    return jsonResponse({ error: 'Neplatné stationId.' }, 400);
  }

  let upstreamUrl = '';
  const encStation = encodeURIComponent(stationId);
  const encKey = encodeURIComponent(apiKey);

  switch (type) {
    case 'current':
      upstreamUrl = `https://api.weather.com/v2/pws/observations/current?stationId=${encStation}&format=json&units=m&numericPrecision=decimal&apiKey=${encKey}`;
      break;
    case 'today':
      upstreamUrl = `https://api.weather.com/v2/pws/observations/all/1day?stationId=${encStation}&format=json&units=m&numericPrecision=decimal&apiKey=${encKey}`;
      break;
    case 'hourly7day':
      upstreamUrl = `https://api.weather.com/v2/pws/observations/hourly/7day?stationId=${encStation}&format=json&units=m&numericPrecision=decimal&apiKey=${encKey}`;
      break;
    case 'daily7day':
      upstreamUrl = `https://api.weather.com/v2/pws/dailysummary/7day?stationId=${encStation}&format=json&units=m&numericPrecision=decimal&apiKey=${encKey}`;
      break;
    case 'history': {
      const date = (url.searchParams.get('date') || '').trim();
      if (!/^\d{8}$/.test(date)) {
        return jsonResponse({ error: 'Neplatný parametr date (očekáváno YYYYMMDD).' }, 400);
      }
      upstreamUrl = `https://api.weather.com/v2/pws/history/all?stationId=${encStation}&format=json&units=m&date=${date}&numericPrecision=decimal&apiKey=${encKey}`;
      break;
    }
    case 'forecast': {
      const lat = Number(url.searchParams.get('lat'));
      const lon = Number(url.searchParams.get('lon'));
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
        return jsonResponse({ error: 'Neplatné souřadnice lat/lon.' }, 400);
      }
      upstreamUrl = `https://api.weather.com/v3/wx/forecast/daily/5day?geocode=${lat.toFixed(4)},${lon.toFixed(4)}&format=json&units=m&language=cs-CZ&apiKey=${encKey}`;
      break;
    }
    default:
      return jsonResponse({ error: 'Nepodporovaný parametr type.' }, 400);
  }

  const ttl = CACHE_TTL_SEC[type] || 60;
  const cache = caches.default;
  const cacheKey = new Request(url.toString(), { method: 'GET' });

  const cached = await cache.match(cacheKey);
  if (cached) {
    return cached;
  }

  try {
    const upstreamRes = await fetch(upstreamUrl, {
      headers: { Accept: 'application/json' },
    });

    if (upstreamRes.status === 204) {
      return jsonResponse({ observations: [], summaries: [] }, 200, {
        'Cache-Control': `public, max-age=${ttl}`,
      });
    }

    const bodyText = await upstreamRes.text();
    if (!upstreamRes.ok) {
      return jsonResponse(
        { error: `Weather Underground vrátil HTTP ${upstreamRes.status}.` },
        upstreamRes.status === 401 || upstreamRes.status === 403 ? 502 : upstreamRes.status
      );
    }

    const response = new Response(bodyText, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': `public, max-age=${ttl}`,
        ...CORS_HEADERS,
      },
    });

    context.waitUntil(cache.put(cacheKey, response.clone()));
    return response;
  } catch (err) {
    return jsonResponse({ error: `Chyba připojení k Weather Underground: ${err.message}` }, 502);
  }
}
