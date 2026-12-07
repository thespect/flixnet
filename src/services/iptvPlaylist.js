const WEB_PROTOCOLS = new Set(['https:', 'http:']);

export function getPlaylistUrl(value, baseUrl) {
  try {
    const url = new URL(value, baseUrl);
    return WEB_PROTOCOLS.has(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export function parseIptvPlaylist(text, baseUrl) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  if (!/^#EXTM3U(?:\s|$)/i.test(lines[0]?.trim()) || lines.some((line) => /^#EXT-X-(?:STREAM-INF|TARGETDURATION|MEDIA-SEQUENCE):/i.test(line.trim()))) {
    throw new Error('El enlace debe apuntar a una lista M3U de canales.');
  }

  const channels = new Map();
  let entry = null;
  for (const raw of lines.slice(1)) {
    const line = raw.trim();
    if (!line) continue;

    if (line.startsWith('#EXTINF:')) {
      const metadata = line.slice(8).match(/^((?:[^",]|"[^"]*")*),(.*)$/);
      const [, attributes = '', title = ''] = metadata || [];
      const name = title.trim() || attributes.match(/\btvg-name="([^"]*)"/i)?.[1]?.trim();
      const group = attributes.match(/\bgroup-title="([^"]*)"/i)?.[1]?.trim();
      entry = { name, group };
      continue;
    }

    if (line.startsWith('#EXTGRP:')) {
      if (entry && !entry.group) entry.group = line.slice(8).trim();
      continue;
    }

    if (line.startsWith('#')) continue;

    const stream = getPlaylistUrl(line, baseUrl);
    if (stream && !channels.has(stream)) {
      const name = entry?.name || new URL(stream).hostname;
      channels.set(stream, { name, group: entry?.group || 'Otros', stream });
    }
    entry = null;
  }

  if (!channels.size) throw new Error('La lista no contiene enlaces HTTP o HTTPS para reproducir.');
  return [...channels.values()];
}

export async function fetchIptvPlaylist(url, signal) {
  const response = await fetch(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!response.ok) throw new Error(`La lista respondió con un error HTTP ${response.status}.`);
  return parseIptvPlaylist(await response.text(), response.url || url);
}
