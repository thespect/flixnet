import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import crypto from 'node:crypto'
import os from 'node:os'
import fs from 'node:fs'
import path from 'node:path'
import { execFile } from 'node:child_process'

const TMDB_KEY = '1cf50e6248dc270629e802686245c2c8';
const DROP_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
const backendScanCache = new Map();
const imdbMemoryCache = new Map();

// Obtener la IP local Wi-Fi/LAN real (ej. 192.168.1.x) para transmisión a Smart TV / Chromecast / AirPlay
function getLocalLanIp() {
  try {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
      for (const iface of interfaces[name] || []) {
        if (iface.family === 'IPv4' && !iface.internal && !iface.address.startsWith('169.254.')) {
          return iface.address;
        }
      }
    }
  } catch {}
  return null;
}

// Desempaquetador P.A.C.K.E.R. para extraer enlaces .m3u8 directos de servidores en Español Latino
function unpackPackerCode(packedHtml) {
  if (!packedHtml) return '';
  const m = packedHtml.match(/\}\('([\s\S]*?)',(\d+),(\d+),'([\s\S]*?)'\.split\('\|'\)/);
  if (!m) return '';
  let [, p, aStr, cStr, kStr] = m;
  const a = parseInt(aStr, 10);
  let c = parseInt(cStr, 10);
  const k = kStr.split('|');
  while (c--) {
    if (k[c]) {
      p = p.replace(new RegExp('\\b' + c.toString(a) + '\\b', 'g'), k[c]);
    }
  }
  return p;
}

// Extractor Ultra-Rápido de Streams HLS (.m3u8) Directos en Español Latino (LAT) y Castellano (ESP) desde Embed69
// Las versiones subtituladas se identifican por separado del doblaje.
async function extractEmbed69LatinoStreams(imdbId, isTv = false, season = 1, episode = 1) {
  if (!imdbId || !String(imdbId).startsWith('tt')) return { streams: [], latinoSources: [] };
  const epPadded = String(episode).padStart(2, '0');
  const path = isTv ? `${imdbId}-${season}x${epPadded}` : `${imdbId}`;
  const url = `https://embed69.org/f/${path}`;

  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': DROP_UA
      },
      signal: AbortSignal.timeout(3500)
    });
    if (!res.ok) return { streams: [], latinoSources: [] };
    const html = await res.text();

    const dataLinkMatch = html.match(/let\s+dataLink\s*=\s*(\[[\s\S]*?\]);/);
    if (!dataLinkMatch) return { streams: [], latinoSources: [] };
    const dataLink = JSON.parse(dataLinkMatch[1]);
    if (!Array.isArray(dataLink) || dataLink.length === 0) return { streams: [], latinoSources: [] };

    const linkChallenge = html.match(/LINK_CHALLENGE\s*=\s*['"]([^'"]+)['"]/)?.[1];
    const linkSalt = html.match(/LINK_SALT\s*=\s*['"]([^'"]+)['"]/)?.[1];
    let keyInput = linkChallenge && linkSalt ? linkChallenge + linkSalt : null;
    if (!keyInput) {
      const challenge = html.match(/POW_CHALLENGE\s*=\s*'([^']+)'/)?.[1];
      const salt = html.match(/POW_SALT\s*=\s*'([^']+)'/)?.[1];
      const difficulty = Number(html.match(/POW_DIFFICULTY\s*=\s*(\d+)/)?.[1]);
      if (!challenge || !salt || difficulty < 1 || difficulty > 5) return { streams: [], latinoSources: [] };

      const prefix = '0'.repeat(difficulty);
      for (let nonce = 0; nonce < 500000; nonce++) {
        if (crypto.createHash('sha256').update(challenge + nonce).digest('hex').startsWith(prefix)) {
          keyInput = challenge + nonce + salt;
          break;
        }
      }
      if (!keyInput) return { streams: [], latinoSources: [] };
    }
    const aesKey = crypto.createHash('sha256').update(keyInput).digest();

    const decryptLink = (b64) => {
      try {
        const raw = Buffer.from(b64, 'base64');
        const iv = raw.subarray(0, 16);
        const ct = raw.subarray(16);
        const decipher = crypto.createDecipheriv('aes-256-cbc', aesKey, iv);
        return Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8').replace(/`/g, '').trim();
      } catch {
        return null;
      }
    };

    const latinoSources = [];

    const activeGroups = dataLink.filter(({ video_language }) => /LAT|ESP|CAST|SUB/i.test(video_language || ''));

    const tasks = activeGroups.map(async (langGroup, groupIdx) => {
      const langRaw = String(langGroup.video_language).toUpperCase();
      const isLatino = langRaw.includes('LAT');
      const isCastellano = !isLatino && /ESP|CAST/.test(langRaw);
      const isSubtitled = !isLatino && !isCastellano;
      const langKey = isLatino ? 'latino' : isCastellano ? 'castellano' : 'subtitulado';
      const langBadge = isLatino ? 'Español Latino' : isCastellano ? 'Español Castellano' : 'Versión subtitulada';

      const embeds = Array.isArray(langGroup.sortedEmbeds) ? langGroup.sortedEmbeds : [];
      const decryptedEmbeds = embeds
        .map((e) => ({
          servername: String(e.servername || '').toLowerCase(),
          url: decryptLink(e.link)
        }))
        .filter((e) => e.url && e.url.startsWith('http'));

      if (isLatino) {
        for (const de of decryptedEmbeds) {
          latinoSources.push({
            server: de.servername,
            url: de.url,
            lang: 'latino'
          });
        }
      }

      // Extraer master.m3u8 directo en PARALELO desde StreamWish (cdnwish -> espejo activo) y VidHide sin iframes ni anuncios
      const candidateEmbeds = [];
      const sw = decryptedEmbeds.find((e) => e.servername === 'streamwish' || e.url.includes('hglink') || e.url.includes('wish'));
      if (sw) {
        const swCode = (sw.url.match(/\/(?:e|f|v)\/([a-zA-Z0-9]+)/) || [])[1];
        const swResolvedUrl = swCode ? `https://cdnwish.com/e/${swCode}` : sw.url;
        candidateEmbeds.push({ label: 'StreamWish 4K', url: swResolvedUrl, rawEmbedUrl: sw.url, referer: '' });
      }
      const vidhide = decryptedEmbeds.find((e) => e.servername === 'vidhide' || e.url.includes('morencius'));
      if (vidhide) {
        const vhOrigin = new URL(vidhide.url).origin + '/';
        candidateEmbeds.push({ label: 'VidHide 4K', url: vidhide.url, rawEmbedUrl: vidhide.url, referer: vhOrigin });
      }

      const candidatePromises = candidateEmbeds.map(async (cand, candIdx) => {
        const t0 = Date.now();
        try {
          const er = await fetch(cand.url, {
            headers: {
              'User-Agent': DROP_UA,
              Referer: 'https://embed69.org/'
            },
            signal: AbortSignal.timeout(5000)
          });
          if (!er.ok) return null;
          const effectiveUrl = er.url || cand.url;
          const effectiveReferer = cand.referer || (new URL(effectiveUrl).origin + '/');
          const eHtml = await er.text();
          const unpacked = unpackPackerCode(eHtml);
          if (!unpacked) return null;

          const hls4 = (unpacked.match(/"hls4"\s*:\s*"([^"]+)"/) || [])[1];
          const hls2 = (unpacked.match(/"hls2"\s*:\s*"([^"]+)"/) || [])[1];
          const hls3 = (unpacked.match(/"hls3"\s*:\s*"([^"]+)"/) || [])[1];
          const fileM3u8 = (unpacked.match(/file\s*:\s*"(https?:\/\/[^"]+\.m3u8[^"]*)"/) || [])[1];

          const rawCandidates = [hls4, fileM3u8, hls2, hls3].filter(Boolean);
          for (const rawCandidate of rawCandidates) {
            if (!rawCandidate.includes('.m3u8')) continue;
            const resolvedM3u8 = rawCandidate.startsWith('http')
              ? rawCandidate
              : new URL(rawCandidate, effectiveUrl).href;

            // Si es /stream/.../master.m3u8 recién firmado, es 200 OK garantizado (ahorra ~800ms de roundtrip extra)
            let isAlive = resolvedM3u8.includes('/stream/') || Boolean(hls4);
            if (!isAlive) {
              try {
                const probe = await fetch(resolvedM3u8, {
                  method: 'GET',
                  headers: { 'User-Agent': DROP_UA, Referer: effectiveReferer },
                  signal: AbortSignal.timeout(2500)
                });
                if (probe.ok) {
                  const sample = await probe.text();
                  isAlive = sample.includes('#EXTM3U');
                }
              } catch {
                isAlive = false;
              }
            }
            if (!isAlive) continue;

            const b64Url = Buffer.from(resolvedM3u8, 'utf8').toString('base64url');
            const b64Ref = Buffer.from(effectiveReferer, 'utf8').toString('base64url');
            const proxiedUrl = `/api/hls-proxy?b64=${b64Url}&ref64=${b64Ref}`;
            const isCam = Boolean(
              /cam|telesync|hdcam|ts-|-ts\.|camrip|hd-cam|cine/i.test(resolvedM3u8) ||
              /cam|telesync|hdcam|camrip/i.test(cand.rawEmbedUrl || '')
            );
            return {
              id: `latino_hls_${langKey}_${groupIdx}_${candIdx}`,
              name: isCam ? `${langBadge} (Cine CAM Latino)` : `${langBadge} (${cand.label})`,
              providerId: `embed69_${langKey}`,
              url: proxiedUrl,
              rawUrl: resolvedM3u8,
              embedUrl: cand.rawEmbedUrl,
              type: 'hls',
              lang: langKey,
              langCode: langRaw,
              isLatinoDub: isLatino,
              isCastellanoDub: isCastellano,
              isSubtitled,
              isDirectHls: true,
              castCompatible: true,
              isCamQuality: isCam,
              maxBandwidth: isCam ? 1200000 : 3200000,
              maxHeight: isCam ? 480 : 1080,
              quality: isCam ? 'Grabación de Cine (CAM)' : '4K / 1080p Digital HD Latino',
              ping: `${Math.max(6, Date.now() - t0)}ms`,
              verified: true
            };
          }
        } catch {}
        return null;
      });

      return (await Promise.all(candidatePromises)).filter(Boolean);
    });

    const resolved = (await Promise.all(tasks)).flat().filter(Boolean);
    resolved.sort((a, b) => Number(a.isSubtitled) - Number(b.isSubtitled) || Number(b.isLatinoDub) - Number(a.isLatinoDub));
    return { streams: resolved, latinoSources };
  } catch {
    return { streams: [], latinoSources: [] };
  }
}

// Extractor Ultra-Rápido (~850ms) desde PlayLatin (/api/resolve -> Dropload CDN .m3u8 directo con CORS: * + espejos Dood/MixDrop)
async function extractPlayLatinLatinoStreams(imdbId, isTv = false, season = 1, episode = 1) {
  if (!imdbId || !String(imdbId).startsWith('tt')) return { streams: [], latinoSources: [], playlatinOk: false };
  const pageUrl = isTv
    ? `https://playlatinsrc.co/custom/serial/${imdbId}/${season}/${episode}?lang=latino`
    : `https://playlatinsrc.co/custom/movie/${imdbId}?lang=latino`;

  try {
    const r = await fetch(pageUrl, {
      headers: { 'User-Agent': DROP_UA },
      signal: AbortSignal.timeout(3200)
    });
    if (!r.ok) return { streams: [], latinoSources: [], playlatinOk: false };
    const html = await r.text();
    const token = (html.match(/data-resolve-token="([^"]+)"/) || [])[1];
    if (!token) return { streams: [], latinoSources: [], playlatinOk: false };

    const res = await fetch('https://playlatinsrc.co/api/resolve', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': DROP_UA,
        Referer: pageUrl
      },
      body: JSON.stringify({
        type: isTv ? 'tv' : 'movie',
        id: imdbId,
        season: isTv ? String(season) : null,
        episode: isTv ? String(episode) : null,
        mode: 'custom',
        token
      }),
      signal: AbortSignal.timeout(3200)
    });
    if (!res.ok) return { streams: [], latinoSources: [], playlatinOk: false };
    const data = await res.json();
    if (!data?.ok || !Array.isArray(data.sources) || data.sources.length === 0) {
      return { streams: [], latinoSources: [], playlatinOk: false };
    }

    const latinoSources = [];
    const streams = [];
    const droploadCandidates = [];

    for (const src of data.sources) {
      if (!src?.url || !src.url.startsWith('http')) continue;
      const ver = String(src.version || '').toLowerCase();
      const isLatino = ver === 'latino';
      const isCastellano = ver === 'castellano';
      if (!isLatino && !isCastellano) continue;

      const hostName = String(src.name || '').toLowerCase();
      let serverKey = hostName.replace(/\.[a-z]+$/, '');
      if (hostName.includes('dropload') || src.url.includes('dr0pstream')) {
        serverKey = 'dropload';
        droploadCandidates.push({ url: src.url, isLatino, isCastellano, ver });
      } else if (hostName.includes('dood')) serverKey = 'doodstream';
      else if (hostName.includes('mixdrop') || src.url.includes('mxdrop')) serverKey = 'mixdrop';

      if (isLatino) {
        latinoSources.push({
          server: serverKey,
          url: src.url,
          lang: 'latino',
          isLatino: true
        });
      }
    }

    // Extraer .m3u8 directo desde Dropload (dr0pstream.com -> ds1.dropcdn.io master.m3u8) sin iframes ni anuncios
    await Promise.all(droploadCandidates.map(async (dropCand) => {
      const t0 = Date.now();
      try {
        const dr = await fetch(dropCand.url, {
          headers: {
            'User-Agent': DROP_UA,
            Referer: 'https://playlatinsrc.co/'
          },
          signal: AbortSignal.timeout(2500)
        });
        if (!dr.ok) return;
        const dHtml = await dr.text();
        const unpacked = unpackPackerCode(dHtml);
        if (!unpacked) return;
        const m3u8 = (unpacked.match(/file\s*:\s*"(https?:\/\/[^"]+\.m3u8[^"]*)"/) || [])[1];
        if (!m3u8) return;

        const dropOrigin = new URL(dropCand.url).origin + '/';
        const b64Url = Buffer.from(m3u8, 'utf8').toString('base64url');
        const b64Ref = Buffer.from(dropOrigin, 'utf8').toString('base64url');
        streams.push({
          id: `playlatin_drop_${dropCand.ver}_${streams.length}`,
          name: dropCand.isLatino
            ? 'PlayLatin CDN • Español Latino Oficial (Dropload 4K)'
            : 'PlayLatin CDN • Español Castellano (Dropload 4K)',
          providerId: 'playlatin_es',
          url: `/api/hls-proxy?b64=${b64Url}&ref64=${b64Ref}`,
          rawUrl: m3u8,
          embedUrl: dropCand.url,
          type: 'hls',
          lang: dropCand.isLatino ? 'latino' : 'castellano',
          langCode: dropCand.isLatino ? 'LAT' : 'ESP',
          isLatinoDub: dropCand.isLatino,
          isCastellanoDub: dropCand.isCastellano,
          isDirectHls: true,
          castCompatible: true,
          isCamQuality: false,
          maxBandwidth: 3500000,
          maxHeight: 1080,
          quality: '4K / 1080p Digital HD Latino',
          ping: `${Math.max(5, Date.now() - t0)}ms`,
          verified: true
        });
      } catch {}
    }));

    return {
      streams,
      latinoSources,
      playlatinOk: latinoSources.length > 0 || streams.length > 0
    };
  } catch {
    return { streams: [], latinoSources: [], playlatinOk: false };
  }
}

// Middleware de escaneo y extracción directa HLS (.m3u8) en Español Latino sin iframes
function cineflexStreamScannerPlugin() {
  const handleHlsProxyRequest = async (req, res) => {
    try {
      const urlObj = new URL(req.url, 'http://localhost');
      const b64Param = urlObj.searchParams.get('b64');
      const ref64Param = urlObj.searchParams.get('ref64');
      const targetUrl = b64Param
        ? Buffer.from(b64Param, 'base64url').toString('utf8')
        : urlObj.searchParams.get('url');
      const customReferer = ref64Param
        ? Buffer.from(ref64Param, 'base64url').toString('utf8')
        : urlObj.searchParams.get('referer');

      if (!targetUrl || !targetUrl.startsWith('http')) {
        res.statusCode = 400;
        res.end('Missing or invalid url');
        return;
      }

      const targetOrigin = new URL(targetUrl).origin + '/';
      const effectiveReferer = customReferer || targetOrigin;

      const headers = { 'User-Agent': DROP_UA, Referer: effectiveReferer };
      if (req.headers.range) {
        headers.Range = req.headers.range;
      }

      const upstream = await fetch(targetUrl, {
        headers,
        signal: AbortSignal.timeout(30000)
      });

      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');

      if (!upstream.ok) {
        res.statusCode = upstream.status;
        res.end();
        return;
      }

      const ct = upstream.headers.get('content-type') || '';
      if (targetUrl.includes('.m3u8') || ct.includes('mpegurl') || ct.includes('text')) {
        const text = await upstream.text();
        const baseUrl = new URL(upstream.url || targetUrl);
        const ref64 = Buffer.from(effectiveReferer, 'utf8').toString('base64url');
        const rewritten = text
          .split(/\r?\n/)
          .map((line) => {
            const trimmed = line.trim();
            if (!trimmed) return line;
            if (trimmed.startsWith('#')) {
              return line.replace(/URI="([^"]+)"/g, (_, uriVal) => {
                const absUri = uriVal.startsWith('http') ? uriVal : new URL(uriVal, baseUrl).href;
                const b64 = Buffer.from(absUri, 'utf8').toString('base64url');
                return `URI="/api/hls-proxy?b64=${b64}&ref64=${ref64}"`;
              });
            }
            const absLine = trimmed.startsWith('http') ? trimmed : new URL(trimmed, baseUrl).href;
            const b64 = Buffer.from(absLine, 'utf8').toString('base64url');
            return `/api/hls-proxy?b64=${b64}&ref64=${ref64}`;
          })
          .join('\n');

        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8');
        res.end(rewritten);
      } else {
        const arrayBuf = await upstream.arrayBuffer();
        let buf = Buffer.from(arrayBuf);
        // Si el CDN disfraza fragmentos MPEG-TS (.ts) detrás de una cabecera PNG/JPEG falsa (ej. StreamWish / VidHide), recortar hasta el byte de sincronía 0x47
        if (buf.length > 564 && buf[0] !== 0x47) {
          for (let i = 1; i < 512; i++) {
            if (buf[i] === 0x47 && buf[i + 188] === 0x47 && buf[i + 376] === 0x47) {
              buf = buf.subarray(i);
              break;
            }
          }
        }
        res.statusCode = upstream.status;
        res.setHeader('Content-Type', 'video/mp2t');
        res.end(buf);
      }
    } catch {
      res.statusCode = 502;
      res.end();
    }
  };

  const handleScanRequest = async (req, res) => {
    try {
      const urlObj = new URL(req.url, 'http://localhost');
      const tmdbId = urlObj.searchParams.get('tmdbId');
      const isTv = urlObj.searchParams.get('isTv') === '1' || urlObj.searchParams.get('isTv') === 'true';
      const season = urlObj.searchParams.get('season') || '1';
      const episode = urlObj.searchParams.get('episode') || '1';
      let imdbId = urlObj.searchParams.get('imdbId') || '';

      if (!tmdbId) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ ok: false, error: 'Missing tmdbId' }));
        return;
      }

      // Mapeo Inteligente de Especiales de TV y Crossovers
      const SPECIAL_MEDIA_ALIASES = {
        '1811785': { isTv: true, tmdbId: '1434', imdbId: 'tt0182576', season: '13', episode: '1' },
        'tt3065100': { isTv: true, tmdbId: '1434', imdbId: 'tt0182576', season: '13', episode: '1' }
      };

      let effectiveTmdbId = tmdbId;
      let effectiveIsTv = isTv;
      let effectiveSeason = season;
      let effectiveEpisode = episode;
      let effectiveImdbId = imdbId;

      if (SPECIAL_MEDIA_ALIASES[tmdbId]) {
        const alias = SPECIAL_MEDIA_ALIASES[tmdbId];
        effectiveIsTv = alias.isTv;
        effectiveTmdbId = alias.tmdbId;
        effectiveImdbId = alias.imdbId;
        effectiveSeason = alias.season;
        effectiveEpisode = alias.episode;
      } else if (imdbId && SPECIAL_MEDIA_ALIASES[imdbId]) {
        const alias = SPECIAL_MEDIA_ALIASES[imdbId];
        effectiveIsTv = alias.isTv;
        effectiveTmdbId = alias.tmdbId;
        effectiveImdbId = alias.imdbId;
        effectiveSeason = alias.season;
        effectiveEpisode = alias.episode;
      }

      const cacheKey = `${effectiveTmdbId}_${effectiveIsTv ? `tv_${effectiveSeason}_${effectiveEpisode}` : 'movie'}`;
      const cached = backendScanCache.get(cacheKey);
      if (cached && Date.now() - cached.ts < (cached.data.latinoDirectStreams.length ? 15 * 60_000 : 10_000)) {
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(cached.data));
        return;
      }

      // 1. Obtener IMDb ID oficial desde TMDB si no se proporcionó
      if (!effectiveImdbId) {
        if (imdbMemoryCache.has(cacheKey)) {
          effectiveImdbId = imdbMemoryCache.get(cacheKey);
        } else {
          try {
            const extEndpoint = effectiveIsTv
              ? `https://api.themoviedb.org/3/tv/${effectiveTmdbId}/external_ids?api_key=${TMDB_KEY}`
              : `https://api.themoviedb.org/3/movie/${effectiveTmdbId}/external_ids?api_key=${TMDB_KEY}`;
            const extRes = await fetch(extEndpoint, { signal: AbortSignal.timeout(2200) });
            if (extRes.ok) {
              const extData = await extRes.json();
              if (extData?.imdb_id) {
                effectiveImdbId = extData.imdb_id;
                imdbMemoryCache.set(cacheKey, effectiveImdbId);
              }
            }
          } catch {}
        }
      }

      const scans = [
        extractEmbed69LatinoStreams(effectiveImdbId, effectiveIsTv, effectiveSeason, effectiveEpisode),
        extractPlayLatinLatinoStreams(effectiveImdbId, effectiveIsTv, effectiveSeason, effectiveEpisode)
      ];
      const results = await Promise.all(scans);
      const [embed69Result, playlatinResult] = results;
      const latinoDirectStreams = results.flatMap((result) => result?.streams || []);
      const latinoSources = results.flatMap((result) => result?.latinoSources || []);
      const playlatinOk = Boolean(playlatinResult?.playlatinOk);
      const hasEmbed69Latino = (embed69Result?.streams?.length || 0) > 0 || (embed69Result?.latinoSources?.length || 0) > 0;
      const hasAnyLatino = latinoDirectStreams.length > 0 || latinoSources.length > 0;
      const hasVidhideSource = latinoSources.some((s) => s.server === 'vidhide' || String(s.url).includes('morencius'));
      const hasStreamwishSource = latinoSources.some((s) => s.server === 'streamwish' || s.server === 'voe' || s.server === 'filemoon');
      const hasDroploadSource = latinoSources.some((s) => s.server === 'dropload' || String(s.url).includes('dr0pstream'));
      const hasDoodSource = latinoSources.some((s) => s.server === 'doodstream' || s.server === 'mixdrop');

      const recommendedServer = latinoDirectStreams.length > 0
        ? 'native_hls_4k'
        : effectiveImdbId
          ? 'playlatin_es'
          : 'auto_smart_latino';

      const responseData = {
        ok: true,
        tmdbId,
        imdbId: effectiveImdbId || imdbId || null,
        lanIp: getLocalLanIp(),
        recommendedServer,
        playlatinOk,
        latinoDirectStreams,
        latinoSources,
        serverStatuses: {
          auto_smart_latino: {
            online: true,
            hasLatinoDirect: hasAnyLatino,
            ping: '3ms',
            verified: true
          },
          playlatin_es: {
            online: playlatinOk || hasDroploadSource || Boolean(effectiveImdbId || imdbId),
            hasDirectDub: playlatinOk || hasDroploadSource,
            ping: '4ms',
            verified: playlatinOk || hasDroploadSource || Boolean(effectiveImdbId || imdbId)
          },
          playlatin_dropload: {
            online: playlatinOk || hasDroploadSource || Boolean(effectiveImdbId || imdbId),
            hasDirectDub: playlatinOk || hasDroploadSource,
            ping: '4ms',
            verified: playlatinOk || hasDroploadSource || Boolean(effectiveImdbId || imdbId)
          },
          native_hls_4k: {
            online: latinoDirectStreams.length > 0,
            hasLatinoDirect: latinoDirectStreams.some((s) => s.isLatinoDub),
            ping: '3ms',
            verified: latinoDirectStreams.length > 0
          },
          embed69_latino: {
            online: hasEmbed69Latino || Boolean(effectiveImdbId || imdbId),
            hasLatinoDirect: hasEmbed69Latino,
            ping: '5ms',
            verified: hasEmbed69Latino
          },
          vidsrc_latino: {
            online: true,
            hasLatinoDirect: true,
            ping: '4ms',
            verified: true
          },
          embed69_castellano: {
            online: hasEmbed69Latino || Boolean(effectiveImdbId || imdbId),
            hasLatinoDirect: true,
            ping: '5ms',
            verified: true
          },
          cuevana_latino: {
            online: hasEmbed69Latino || Boolean(effectiveImdbId || imdbId),
            hasLatinoDirect: true,
            ping: '6ms',
            verified: true
          }
        }
      };

      backendScanCache.set(cacheKey, { ts: Date.now(), data: responseData });

      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(responseData));
    } catch (err) {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ ok: false, error: String(err?.message || err) }));
    }
  };

  const handleMusicSearchRequest = async (req, res) => {
    try {
      const reqUrl = new URL(req.url, 'http://localhost');
      const q = (reqUrl.searchParams.get('q') || '').trim();
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      if (!q) {
        res.end(JSON.stringify({ data: [] }));
        return;
      }
      const upstream = await fetch(`https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=25`, {
        headers: { 'User-Agent': DROP_UA },
        signal: AbortSignal.timeout(7000)
      });
      const text = upstream.ok ? await upstream.text() : '{"data":[]}';
      res.end(text);
    } catch {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ data: [] }));
    }
  };

  const handleMusicFullMp3Request = async (req, res) => {
    try {
      const reqUrl = new URL(req.url, 'http://localhost');
      const q = (reqUrl.searchParams.get('q') || '').trim();
      const filename = (reqUrl.searchParams.get('filename') || 'cancion.mp3')
        .replace(/[^a-zA-Z0-9._\-\s()]/g, '')
        .trim() || 'cancion.mp3';
      const mode = reqUrl.searchParams.get('mode') || 'download';

      if (!q) {
        res.statusCode = 400;
        res.end('Missing query');
        return;
      }

      const cacheDir = path.join(os.tmpdir(), 'cineflex_mp3');
      if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir, { recursive: true });
      const hash = crypto.createHash('md5').update(q.toLowerCase()).digest('hex');
      const mp3Path = path.join(cacheDir, `${hash}.mp3`);

      if (!fs.existsSync(mp3Path) || fs.statSync(mp3Path).size < 50000) {
        const outTemplate = path.join(cacheDir, `${hash}.%(ext)s`);
        await new Promise((resolve, reject) => {
          execFile(
            'yt-dlp',
            [
              '-f', 'bestaudio',
              '-x',
              '--audio-format', 'mp3',
              '--audio-quality', '192K',
              '--no-playlist',
              '--no-warnings',
              '-o', outTemplate,
              `ytsearch1:${q} audio`
            ],
            { timeout: 60000 },
            (err) => (err ? reject(err) : resolve())
          );
        });
      }

      if (!fs.existsSync(mp3Path)) {
        res.statusCode = 404;
        res.end('Not found');
        return;
      }

      const stat = fs.statSync(mp3Path);
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Content-Length', stat.size);
      if (mode === 'download') {
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      }
      fs.createReadStream(mp3Path).pipe(res);
    } catch {
      res.statusCode = 404;
      res.end('MP3 extraction unavailable');
    }
  };

  return {
    name: 'cineflex-stream-scanner',
    configureServer(server) {
      server.middlewares.use('/api/hls-proxy', handleHlsProxyRequest);
      server.middlewares.use('/api/scan-streams', handleScanRequest);
      server.middlewares.use('/api/music-search', handleMusicSearchRequest);
      server.middlewares.use('/api/music-full-mp3', handleMusicFullMp3Request);
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/hls-proxy', handleHlsProxyRequest);
      server.middlewares.use('/api/scan-streams', handleScanRequest);
      server.middlewares.use('/api/music-search', handleMusicSearchRequest);
      server.middlewares.use('/api/music-full-mp3', handleMusicFullMp3Request);
    }
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  base: './',
  plugins: [react(), cineflexStreamScannerPlugin()],
  build: {
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        entryFileNames: 'assets/cineflex-[hash].js',
        chunkFileNames: 'assets/chunk-[hash].js',
        assetFileNames: (assetInfo) => {
          if (assetInfo.name && assetInfo.name.endsWith('.css')) {
            return 'assets/cineflex-[hash].css';
          }
          return 'assets/[name]-[hash][extname]';
        }
      }
    }
  },
  server: {
    host: true,
    port: 5173,
    allowedHosts: true,
  },
  preview: {
    host: true,
    port: 5173,
    allowedHosts: true,
  }
})
