// Servicio de Búsqueda, Reproducción y Descarga Múltiple de Música (Audius Full MP3 + iTunes/Apple Music)

const AUDIUS_API = 'https://discoveryprovider.audius.co/v1';

export function formatMusicDuration(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const mins = Math.floor(total / 60);
  const secs = String(total % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

function sanitizeFilename(name) {
  return String(name || 'track')
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
}

export const MusicService = {
  async searchTracks(query) {
    const trimmed = String(query || '').trim();
    if (!trimmed) return [];

    const encoded = encodeURIComponent(trimmed);

    const deezerEndpoint = import.meta.env?.DEV
      ? `/api/music-search?q=${encoded}`
      : `./api.php?action=music_search&q=${encoded}`;

    const deezerTask = fetch(deezerEndpoint, {
      signal: AbortSignal.timeout(7000)
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data || !Array.isArray(data.data)) return [];
        return data.data
          .filter((item) => item.preview && item.title)
          .map((item) => ({
            id: `deezer_${item.id}`,
            title: item.title,
            artist: item.artist?.name || 'Artista desconocido',
            album: item.album?.title || 'Sencillo',
            artwork: item.album?.cover_big || item.album?.cover_medium || item.artist?.picture_big || '',
            audioUrl: item.preview,
            durationSec: Number(item.duration || 30),
            durationText: formatMusicDuration(item.duration || 30),
            ext: 'mp3',
            sourceLabel: 'MP3',
            isFullTrack: false
          }));
      })
      .catch(() => []);

    const audiusTask = fetch(`${AUDIUS_API}/tracks/search?query=${encoded}&app_name=cineflex&limit=15`, {
      signal: AbortSignal.timeout(7000)
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data || !Array.isArray(data.data)) return [];
        return data.data
          .filter((item) => item.id && item.title)
          .map((item) => ({
            id: `audius_${item.id}`,
            title: item.title,
            artist: item.user?.name || 'Artista Independiente',
            album: item.genre || 'Audius Hi-Fi',
            artwork: item.artwork?.['480x480'] || item.artwork?.['150x150'] || '',
            audioUrl: `${AUDIUS_API}/tracks/${item.id}/stream?app_name=cineflex`,
            durationSec: Number(item.duration || 0),
            durationText: formatMusicDuration(item.duration || 0),
            ext: 'mp3',
            sourceLabel: 'MP3 Completo',
            isFullTrack: true
          }));
      })
      .catch(() => []);

    const [deezerTracks, audiusTracks] = await Promise.all([deezerTask, audiusTask]);

    return [...deezerTracks, ...audiusTracks];
  },

  async downloadTrack(track) {
    if (!track?.audioUrl) return false;
    const filename = `${sanitizeFilename(track.artist)} - ${sanitizeFilename(track.title)}.mp3`;
    const fullQuery = `${track.artist} ${track.title}`.trim();

    // 1. Si no es pista completa (ej. Deezer), intenta extraer MP3 completo vía yt-dlp (local/servidor)
    if (!track.isFullTrack) {
      const fullEndpoint = import.meta.env?.DEV
        ? `/api/music-full-mp3?q=${encodeURIComponent(fullQuery)}&filename=${encodeURIComponent(filename)}&mode=download`
        : `./api.php?action=music_full_mp3&q=${encodeURIComponent(fullQuery)}&filename=${encodeURIComponent(filename)}`;
      try {
        const fullRes = await fetch(fullEndpoint, { signal: AbortSignal.timeout(45000) });
        const ct = fullRes.headers.get('content-type') || '';
        if (fullRes.ok && ct.includes('audio')) {
          const blob = await fullRes.blob();
          if (blob.size > 100000) {
            const blobUrl = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = blobUrl;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(blobUrl), 8000);
            return true;
          }
        }
      } catch {
        // Continúa al respaldo directo si no hay extractor completo disponible
      }
    }

    try {
      const res = await fetch(track.audioUrl, { signal: AbortSignal.timeout(25000) });
      if (res.ok) {
        const blob = await res.blob();
        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 8000);
        return true;
      }
    } catch {
      // Fallback al proxy PHP cuando CORS bloquee el fetch directo
    }

    const proxyUrl = `./api.php?action=music_download&url=${encodeURIComponent(track.audioUrl)}&filename=${encodeURIComponent(filename)}`;
    const link = document.createElement('a');
    link.href = proxyUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    return true;
  },

  async downloadMultiple(tracks, onProgress) {
    if (!Array.isArray(tracks) || tracks.length === 0) return;
    for (let i = 0; i < tracks.length; i += 1) {
      if (typeof onProgress === 'function') {
        onProgress(i + 1, tracks.length, tracks[i]);
      }
      await this.downloadTrack(tracks[i]);
      if (i < tracks.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 450));
      }
    }
  }
};
