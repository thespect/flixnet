import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search,
  Music,
  Play,
  Pause,
  Download,
  CheckSquare,
  Square,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
  Loader2,
  Disc3,
  CheckCircle2
} from 'lucide-react';
import { MusicService, formatMusicDuration } from '../services/musicService';

const QUICK_ARTISTS = [
  'Bad Bunny',
  'Peso Pluma',
  'Feid',
  'Karol G',
  'Taylor Swift',
  'The Weeknd',
  'Linkin Park',
  'Daft Punk'
];

export default function MusicHub() {
  const [query, setQuery] = useState('Bad Bunny');
  const [tracks, setTracks] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [currentTrack, setCurrentTrack] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.9);
  const [isMuted, setIsMuted] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState(null); // { current, total, title }

  const audioRef = useRef(null);

  const runSearch = useCallback(async (term) => {
    const clean = String(term || '').trim();
    if (!clean) return;
    setIsLoading(true);
    setSelectedIds(new Set());
    try {
      const results = await MusicService.searchTracks(clean);
      setTracks(results);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    runSearch('Bad Bunny');
  }, [runSearch]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = isMuted ? 0 : volume;
  }, [volume, isMuted]);

  const handlePlayTrack = async (track) => {
    const audio = audioRef.current;
    if (!audio || !track?.audioUrl) return;

    if (currentTrack?.id === track.id) {
      if (isPlaying) {
        audio.pause();
        setIsPlaying(false);
      } else {
        try {
          await audio.play();
          setIsPlaying(true);
        } catch {}
      }
      return;
    }

    setCurrentTrack(track);
    setCurrentTime(0);
    setDuration(0);
    audio.src = track.audioUrl;
    audio.load();
    try {
      await audio.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
    }
  };

  const handleNextPrev = (dir) => {
    if (!currentTrack || tracks.length === 0) return;
    const idx = tracks.findIndex((t) => t.id === currentTrack.id);
    if (idx === -1) return;
    const nextIdx = (idx + dir + tracks.length) % tracks.length;
    handlePlayTrack(tracks[nextIdx]);
  };

  const toggleSelectTrack = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allSelected = tracks.length > 0 && selectedIds.size === tracks.length;
  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(tracks.map((t) => t.id)));
    }
  };

  const handleDownloadSelected = async () => {
    const chosen = tracks.filter((t) => selectedIds.has(t.id));
    if (chosen.length === 0 || downloadStatus) return;

    try {
      await MusicService.downloadMultiple(chosen, (current, total, item) => {
        setDownloadStatus({ current, total, title: item.title });
      });
    } finally {
      setTimeout(() => setDownloadStatus(null), 1500);
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    runSearch(query);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 sm:pt-28 pb-36 space-y-6">
      <audio
        ref={audioRef}
        onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)}
        onLoadedMetadata={() => setDuration(audioRef.current?.duration || 0)}
        onEnded={() => handleNextPrev(1)}
        onPause={() => setIsPlaying(false)}
        onPlay={() => setIsPlaying(true)}
      />

      {/* Header Editorial */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 ring-1 ring-emerald-400/30 text-emerald-300 text-xs font-bold tracking-wide">
            <Music className="w-3.5 h-3.5" />
            <span>DESCARGADOR Y REPRODUCTOR DE MÚSICA</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-black text-white tracking-tight">
            Busca tu artista favorito
          </h1>
          <p className="text-xs sm:text-sm text-white/60">
            Reproduce al instante, selecciona varias canciones y descárgalas directo a tu dispositivo.
          </p>
        </div>

        {/* Buscador de Artista / Canción */}
        <form onSubmit={handleFormSubmit} className="flex items-center gap-2 w-full md:w-[420px]">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-white/50 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar artista, canción o álbum..."
              className="w-full h-11 pl-10 pr-4 rounded-full bg-white/[0.08] hover:bg-white/[0.11] focus:bg-white/[0.14] ring-1 ring-white/15 focus:ring-white/40 text-sm text-white placeholder-white/45 focus:outline-none transition-all"
            />
          </div>
          <button
            type="submit"
            className="h-11 px-5 rounded-full bg-white text-black hover:bg-white/90 font-bold text-sm shrink-0 cursor-pointer active:scale-95 transition-all"
          >
            Buscar
          </button>
        </form>
      </div>

      {/* Chips rápidos de artistas */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {QUICK_ARTISTS.map((artist) => {
          const isCurrent = query.toLowerCase() === artist.toLowerCase();
          return (
            <button
              key={artist}
              type="button"
              onClick={() => {
                setQuery(artist);
                runSearch(artist);
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold shrink-0 transition-all cursor-pointer ${
                isCurrent
                  ? 'bg-white text-black font-bold shadow-lg'
                  : 'bg-white/[0.07] hover:bg-white/[0.14] text-white/80 ring-1 ring-white/10'
              }`}
            >
              {artist}
            </button>
          );
        })}
      </div>

      {/* Barra de Selección Múltiple y Descarga en Lote */}
      {tracks.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 sm:p-4 rounded-2xl bg-white/[0.05] backdrop-blur-xl ring-1 ring-white/10">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleSelectAll}
              className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-white hover:text-emerald-300 transition-colors cursor-pointer"
            >
              {allSelected ? (
                <CheckSquare className="w-5 h-5 text-emerald-400" />
              ) : (
                <Square className="w-5 h-5 text-white/50" />
              )}
              <span>{allSelected ? 'Deseleccionar todas' : 'Seleccionar todas'}</span>
            </button>
            <span className="text-xs text-white/50 tabular-nums">
              {selectedIds.size} de {tracks.length} seleccionadas
            </span>
          </div>

          <button
            type="button"
            disabled={selectedIds.size === 0 || Boolean(downloadStatus)}
            onClick={handleDownloadSelected}
            className={`px-4 sm:px-5 h-10 rounded-full font-bold text-xs sm:text-sm flex items-center gap-2 transition-all cursor-pointer ${
              selectedIds.size > 0 && !downloadStatus
                ? 'bg-emerald-500 hover:bg-emerald-400 text-black shadow-[0_0_24px_rgba(16,185,129,0.4)] active:scale-95'
                : 'bg-white/10 text-white/40 cursor-not-allowed'
            }`}
          >
            {downloadStatus ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>
                  Descargando {downloadStatus.current}/{downloadStatus.total}…
                </span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Descargar seleccionadas ({selectedIds.size})</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Lista de Canciones */}
      {isLoading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3 text-white/70">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-400" />
          <p className="text-sm font-semibold">Buscando canciones de {query}…</p>
        </div>
      ) : tracks.length === 0 ? (
        <div className="py-20 text-center space-y-2">
          <Disc3 className="w-10 h-10 text-white/30 mx-auto" />
          <p className="text-white/80 font-bold">No se encontraron canciones para "{query}"</p>
          <p className="text-xs text-white/50">Intenta con otro artista o nombre de canción.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {tracks.map((track) => {
            const isSelected = selectedIds.has(track.id);
            const isCurrent = currentTrack?.id === track.id;

            return (
              <div
                key={track.id}
                className={`group flex items-center gap-3 sm:gap-4 p-2.5 sm:p-3 rounded-2xl transition-all border ${
                  isCurrent
                    ? 'bg-white/[0.11] border-emerald-400/40 shadow-[0_8px_30px_rgba(0,0,0,0.5)]'
                    : isSelected
                      ? 'bg-emerald-500/[0.08] border-emerald-400/25'
                      : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/[0.06]'
                }`}
              >
                {/* Checkbox de selección múltiple */}
                <button
                  type="button"
                  onClick={() => toggleSelectTrack(track.id)}
                  className="p-1 text-white/70 hover:text-emerald-400 shrink-0 cursor-pointer"
                  aria-label={`Seleccionar ${track.title}`}
                >
                  {isSelected ? (
                    <CheckSquare className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <Square className="w-5 h-5 text-white/40 group-hover:text-white/70" />
                  )}
                </button>

                {/* Carátula + Botón Play/Pause */}
                <button
                  type="button"
                  onClick={() => handlePlayTrack(track)}
                  className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-xl overflow-hidden bg-zinc-900 shrink-0 cursor-pointer group/art"
                >
                  {track.artwork ? (
                    <img
                      src={track.artwork}
                      alt={track.title}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Music className="w-5 h-5 text-white/40" />
                    </div>
                  )}
                  <div
                    className={`absolute inset-0 flex items-center justify-center transition-opacity ${
                      isCurrent ? 'bg-black/55 opacity-100' : 'bg-black/55 opacity-0 group-hover/art:opacity-100'
                    }`}
                  >
                    {isCurrent && isPlaying ? (
                      <Pause className="w-5 h-5 text-white fill-white" />
                    ) : (
                      <Play className="w-5 h-5 text-white fill-white ml-0.5" />
                    )}
                  </div>
                </button>

                {/* Info de Canción */}
                <div
                  onClick={() => handlePlayTrack(track)}
                  className="flex-1 min-w-0 cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <h4 className={`text-sm sm:text-[15px] font-bold truncate ${isCurrent ? 'text-emerald-300' : 'text-white'}`}>
                      {track.title}
                    </h4>
                    <span
                      className={`hidden sm:inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                        track.isFullTrack
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-white/[0.08] text-white/65'
                      }`}
                    >
                      {track.sourceLabel}
                    </span>
                  </div>
                  <p className="text-xs text-white/60 truncate mt-0.5">
                    {track.artist} · <span className="text-white/40">{track.album}</span>
                  </p>
                </div>

                {/* Duración */}
                <span className="hidden sm:inline text-xs font-mono text-white/50 tabular-nums shrink-0">
                  {track.durationText}
                </span>

                {/* Botón Descarga Individual */}
                <button
                  type="button"
                  onClick={() => MusicService.downloadTrack(track)}
                  className="h-9 px-3 sm:px-3.5 rounded-full bg-white/[0.09] hover:bg-white text-white hover:text-black text-xs font-bold flex items-center gap-1.5 shrink-0 transition-all cursor-pointer active:scale-95"
                  title={`Descargar ${track.title}`}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Descargar</span>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Reproductor Flotante Inferior */}
      <AnimatePresence>
        {currentTrack && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            className="fixed bottom-3 inset-x-3 sm:inset-x-6 max-w-5xl mx-auto z-40 rounded-2xl bg-[#0b0b12]/95 backdrop-blur-2xl ring-1 ring-white/15 p-3 sm:p-4 shadow-[0_20px_60px_rgba(0,0,0,0.9)]"
          >
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              {/* Track Info */}
              <div className="flex items-center gap-3 min-w-0 sm:w-64">
                {currentTrack.artwork ? (
                  <img
                    src={currentTrack.artwork}
                    alt={currentTrack.title}
                    className="w-11 h-11 rounded-xl object-cover shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                    <Music className="w-5 h-5 text-white/60" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-white truncate">{currentTrack.title}</p>
                  <p className="text-xs text-white/60 truncate">{currentTrack.artist}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    audioRef.current?.pause();
                    setCurrentTrack(null);
                    setIsPlaying(false);
                  }}
                  className="sm:hidden p-1.5 text-white/60 hover:text-white"
                  aria-label="Cerrar reproductor"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Controls + Scrubber */}
              <div className="flex-1 flex flex-col gap-1.5">
                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleNextPrev(-1)}
                    className="p-1.5 text-white/75 hover:text-white cursor-pointer"
                    aria-label="Anterior"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePlayTrack(currentTrack)}
                    className="w-9 h-9 rounded-full bg-white text-black flex items-center justify-center hover:scale-105 active:scale-95 transition-transform cursor-pointer"
                    aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
                  >
                    {isPlaying ? (
                      <Pause className="w-4 h-4 fill-black" />
                    ) : (
                      <Play className="w-4 h-4 fill-black ml-0.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNextPrev(1)}
                    className="p-1.5 text-white/75 hover:text-white cursor-pointer"
                    aria-label="Siguiente"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2 text-[11px] font-mono text-white/60">
                  <span className="tabular-nums">{formatMusicDuration(currentTime)}</span>
                  <input
                    type="range"
                    min="0"
                    max={duration || 30}
                    step="0.1"
                    value={currentTime}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (audioRef.current) audioRef.current.currentTime = val;
                      setCurrentTime(val);
                    }}
                    className="touch-scrubber flex-1 h-1.5 rounded-lg cursor-pointer accent-emerald-400"
                  />
                  <span className="tabular-nums">{formatMusicDuration(duration || currentTrack.durationSec)}</span>
                </div>
              </div>

              {/* Volume + Download + Close */}
              <div className="hidden sm:flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsMuted((prev) => !prev)}
                  className="p-1.5 text-white/70 hover:text-white cursor-pointer"
                >
                  {isMuted || volume === 0 ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={isMuted ? 0 : volume}
                  onChange={(e) => {
                    setVolume(Number(e.target.value));
                    if (isMuted) setIsMuted(false);
                  }}
                  className="w-16 h-1 bg-white/25 rounded accent-white cursor-pointer"
                />
                <button
                  type="button"
                  onClick={() => MusicService.downloadTrack(currentTrack)}
                  className="p-2 rounded-full bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-black transition-colors cursor-pointer"
                  title="Descargar canción actual"
                >
                  <Download className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioRef.current?.pause();
                    setCurrentTrack(null);
                    setIsPlaying(false);
                  }}
                  className="p-1.5 text-white/60 hover:text-white cursor-pointer"
                  aria-label="Cerrar reproductor"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
