import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FileUp, ListVideo, Play, Radio, Search } from 'lucide-react';
import { fetchIptvPlaylist, getPlaylistUrl, parseIptvPlaylist } from '../services/iptvPlaylist';

const DIRECT_CHANNELS = [
  {
    name: 'Canal Once Digital',
    group: 'Educación',
    stream: 'https://vivo.canaloncelive.tv/secureoncedos/oncedigital/playlist.m3u8'
  },
  {
    name: 'Canal 22',
    group: 'Cultura',
    stream: 'https://5fc584f3f19c9.streamlock.net/canal22/videocanal22/playlist.m3u8'
  }
];
const PLAYLISTS = [
  { id: 'mx', name: 'México', url: 'https://iptv-org.github.io/iptv/countries/mx.m3u' },
  { id: 'es', name: 'En español', url: 'https://iptv-org.github.io/iptv/languages/spa.m3u' }
];
const PAGE_SIZE = 50;
const IMPORT_KEY = 'cineflex_iptv_imports';

function getImports() {
  try {
    const value = JSON.parse(sessionStorage.getItem(IMPORT_KEY));
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

export default function LiveChannels() {
  const [imports, setImports] = useState(getImports);
  const [playlistId, setPlaylistId] = useState(PLAYLISTS[0].id);
  const [remoteLists, setRemoteLists] = useState({});
  const [listError, setListError] = useState('');
  const [importError, setImportError] = useState('');
  const [importing, setImporting] = useState(false);
  const [playlistUrl, setPlaylistUrl] = useState('');
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [channel, setChannel] = useState(null);
  const [status, setStatus] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [listAttempt, setListAttempt] = useState(0);
  const videoRef = useRef(null);
  const importRequest = useRef(null);

  const playlist = PLAYLISTS.find(({ id }) => id === playlistId);
  const remoteChannels = remoteLists[playlistId];
  const importedChannels = imports.find(({ id }) => id === playlistId)?.channels;
  const sourceChannels = remoteChannels || importedChannels;
  const isLoadingList = Boolean(playlist && !remoteChannels && !listError);
  const channels = useMemo(() => {
    if (!playlist) return importedChannels || [];
    return [...new Map([...DIRECT_CHANNELS, ...(sourceChannels || [])].map((item) => [item.stream, item])).values()];
  }, [playlist, sourceChannels, importedChannels]);
  const groups = useMemo(() =>
    [...new Set(channels.map((item) => item.group))].sort((a, b) => a.localeCompare(b, 'es')),
  [channels]);

  const filter = query.trim().toLocaleLowerCase('es');
  const matches = channels.filter((item) => (!group || item.group === group) && item.name.toLocaleLowerCase('es').includes(filter));

  useEffect(() => {
    if (!playlist || remoteChannels) return;
    let cancelled = false;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    fetchIptvPlaylist(playlist.url, controller.signal)
      .then((items) => {
        if (!cancelled) setRemoteLists((lists) => ({ ...lists, [playlist.id]: items }));
      })
      .catch(() => {
        if (!cancelled) setListError('No se pudo cargar la lista de IPTV.');
      })
      .finally(() => clearTimeout(timeout));

    return () => {
      cancelled = true;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [playlist, remoteChannels, listAttempt]);

  useEffect(() => () => importRequest.current?.abort(), []);

  useEffect(() => {
    if (!channel) return;
    const video = videoRef.current;
    if (!video) return;

    const Hls = window.Hls;
    const directFile = new URL(channel.stream).pathname.match(/\.(?:mp4|webm|m4v)$/i);
    if (!directFile && Hls?.isSupported()) {
      const hls = new Hls({ liveSyncDurationCount: 3 });
      hls.on(Hls.Events.ERROR, (_, error) => {
        if (error.fatal) setStatus('La señal no está disponible en este navegador.');
      });
      hls.loadSource(channel.stream);
      hls.attachMedia(video);
      return () => hls.destroy();
    }

    if (!directFile && !video.canPlayType('application/vnd.apple.mpegurl')) {
      setStatus('Este navegador no admite la señal en vivo.');
      return;
    }
    video.src = channel.stream;
    return () => {
      video.removeAttribute('src');
      video.load();
    };
  }, [channel, attempt]);

  const changePlaylist = (id) => {
    setPlaylistId(id);
    setListError('');
    setGroup('');
    setQuery('');
    setLimit(PAGE_SIZE);
  };

  const addPlaylist = (name, items) => {
    const id = `import-${Date.now()}-${imports.length}`;
    const updated = [...imports, { id, name, channels: items }];
    setImports(updated);
    try {
      sessionStorage.setItem(IMPORT_KEY, JSON.stringify(updated));
    } catch {}
    changePlaylist(id);
  };

  const importUrl = async (event) => {
    event.preventDefault();
    const url = getPlaylistUrl(playlistUrl.trim());
    if (!url) {
      setImportError('Escribe una URL HTTP o HTTPS de una lista M3U.');
      return;
    }

    const controller = new AbortController();
    importRequest.current = controller;
    const timeout = setTimeout(() => controller.abort(), 10000);
    setImporting(true);
    setImportError('');
    try {
      const items = await fetchIptvPlaylist(url, controller.signal);
      addPlaylist(new URL(url).hostname, items);
      setPlaylistUrl('');
    } catch (error) {
      setImportError(error.name === 'AbortError' || error instanceof TypeError
        ? 'El servidor no respondió o bloquea la carga desde el navegador. También puedes importar el archivo M3U.'
        : error.message);
    } finally {
      clearTimeout(timeout);
      importRequest.current = null;
      setImporting(false);
    }
  };

  const importFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setImportError('');
    try {
      addPlaylist(file.name, parseIptvPlaylist(await file.text()));
    } catch (error) {
      setImportError(error.message);
    }
  };

  const startChannel = (selected) => {
    setStatus('Conectando a la señal…');
    setChannel(selected);
    setAttempt((value) => value + 1);
  };

  return (
    <section className="cable-guide mx-auto max-w-7xl px-4 pb-10 pt-24 sm:px-6 lg:px-8">
      <h1 className="mb-6 flex items-center gap-3 text-2xl font-black sm:text-4xl">
        <Radio className="h-7 w-7 text-netflix-red" />
        TV de cable
      </h1>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 lg:sticky lg:top-20">
          <div className="flex aspect-video flex-col items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-black">
            {channel ? (
              <video
                key={attempt}
                ref={videoRef}
                className="h-full w-full"
                aria-label={channel.name}
                controls
                autoPlay
                playsInline
                onCanPlay={() => setStatus('')}
                onError={() => setStatus('La señal no está disponible en este navegador.')}
              />
            ) : (
              <p className="px-4 text-center text-sm text-white/70">Elige un canal de la guía para verlo en vivo.</p>
            )}
          </div>
          {channel && <h2 className="mt-3 font-semibold">{channel.name}</h2>}
          {status && <p role="status" className="mt-2 text-sm text-white/70">{status}</p>}
        </div>
        <div className="guide-directory grid gap-3">
          <label className="grid gap-1 text-sm font-semibold">
            Lista de canales
            <select
              value={playlistId}
              onChange={(event) => changePlaylist(event.target.value)}
              className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 text-sm"
            >
              {PLAYLISTS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              {imports.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <details className="rounded-xl border border-white/10 p-3">
            <summary className="cursor-pointer text-sm font-semibold">Agregar lista IPTV</summary>
            <form onSubmit={importUrl} className="mt-3 grid gap-2">
              <label className="grid gap-1 text-sm">
                Enlace M3U
                <input
                  type="url"
                  required
                  value={playlistUrl}
                  onChange={(event) => setPlaylistUrl(event.target.value)}
                  placeholder="https://…"
                  className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2"
                />
              </label>
              <button type="submit" disabled={importing} className="flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-sm disabled:opacity-60">
                <ListVideo className="h-4 w-4" aria-hidden="true" />
                {importing ? 'Importando…' : 'Importar enlace'}
              </button>
            </form>
            <label className="mt-2 flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-white/10 focus-within:outline focus-within:outline-white">
              <FileUp className="h-4 w-4" aria-hidden="true" />
              Importar archivo M3U
              <input type="file" accept=".m3u,.m3u8" onChange={importFile} className="sr-only" disabled={importing} />
            </label>
            {importError && <p role="status" className="mt-2 text-sm text-red-300">{importError}</p>}
          </details>
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)] gap-2">
            <label className="relative">
              <span className="sr-only">Buscar canal</span>
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-white/60" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(event) => { setQuery(event.target.value); setLimit(PAGE_SIZE); }}
                placeholder="Buscar canal"
                className="w-full rounded-lg border border-white/15 bg-zinc-900 py-2 pl-8 pr-2 text-sm"
              />
            </label>
            <select
              aria-label="Género del canal"
              value={group}
              onChange={(event) => { setGroup(event.target.value); setLimit(PAGE_SIZE); }}
              className="w-full rounded-lg border border-white/15 bg-zinc-900 px-2 py-2 text-sm"
            >
              <option value="">Todos los géneros</option>
              {groups.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </div>
          <div aria-live="polite" className="flex items-center justify-between gap-2 text-sm text-white/70">
            <span>{listError || (isLoadingList ? 'Cargando lista…' : `${matches.length} canales`)}</span>
            {listError && (
              <button type="button" className="underline" onClick={() => { setListError(''); setListAttempt((value) => value + 1); }}>
                Reintentar
              </button>
            )}
          </div>
          <ul className="grid gap-1.5" aria-label="Canales disponibles">
            {matches.slice(0, limit).map((item) => (
              <li key={item.stream}>
                <button
                  type="button"
                  aria-pressed={item.stream === channel?.stream}
                  onClick={() => startChannel(item)}
                  className={`flex min-h-12 w-full items-center gap-3 rounded-xl border px-3 py-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-white ${item.stream === channel?.stream
                    ? 'border-white/40 bg-white text-black'
                    : 'border-white/10 bg-white/5 text-white hover:bg-white/10'
                  }`}
                >
                  <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block break-words text-sm font-semibold">{item.name}</span>
                    <span className="block text-xs opacity-75">{item.group}</span>
                  </span>
                </button>
              </li>
            ))}
            {matches.length > limit && (
              <li>
                <button type="button" className="w-full rounded-lg bg-white/10 p-2 text-sm" onClick={() => setLimit(limit + PAGE_SIZE)}>
                  Mostrar más
                </button>
              </li>
            )}
          </ul>
        </div>
      </div>
    </section>
  );
}
