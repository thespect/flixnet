import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Play, Info, Plus, Check, Cast, Youtube, ChevronRight, Star } from 'lucide-react';
import { MovieAPI } from '../services/movieService';

export default function HeroBanner({ 
  movie, 
  featuredPool = [],
  featuredIndex = 0,
  onSelectFeaturedIndex,
  onPlay, 
  onOpenDetails, 
  onToggleMyList, 
  isInMyList,
  onRandomizeFeatured,
  onOpenCast
}) {
  const [trailerKey, setTrailerKey] = useState(movie?.trailer_id || null);

  useEffect(() => {
    setTrailerKey(movie?.trailer_id || null);
    if (!movie || movie.trailer_id) return;
    let cancelled = false;
    MovieAPI.getTrailer(movie.id, movie.isTv).then((key) => {
      if (!cancelled) setTrailerKey(key);
    });
    return () => { cancelled = true; };
  }, [movie]);

  // Rotación automática suave estilo Apple TV+ (Optimizada para bajo consumo de CPU/GPU)
  useEffect(() => {
    if (!onRandomizeFeatured || featuredPool.length <= 1) return;
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        onRandomizeFeatured();
      }
    }, 18000);
    return () => clearInterval(timer);
  }, [onRandomizeFeatured, featuredPool.length, movie?.id]);

  if (!movie) return null;

  const topCarouselItems = featuredPool.slice(0, 5);

  return (
    <div className="catalog-cover relative h-[82dvh] sm:h-[88dvh] min-h-[500px] sm:min-h-[620px] max-h-[920px] w-full select-none overflow-hidden bg-[#040407]">
      
      <div className="absolute inset-0 w-full h-full overflow-hidden">
        <AnimatePresence mode="wait">
          <motion.img
            key={movie.id}
            initial={{ scale: 1.03, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{
              opacity: { duration: 0.5, ease: [0.16, 1, 0.3, 1] },
              scale: { duration: 0.65, ease: [0.16, 1, 0.3, 1] }
            }}
            src={movie.backdrop_path || movie.poster_path}
            alt={movie.title}
            fetchPriority="high"
            className="w-full h-full object-cover object-center brightness-[0.86] contrast-[1.06]"
          />
        </AnimatePresence>

        {/* Cinematic Multi-Layer Vignette Gradients (Apple TV+ / HBO Max Depth) */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#040407] via-[#040407]/70 to-transparent w-full md:w-3/4 z-10" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#040407] via-[#040407]/25 to-transparent z-10" />
        <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-[#040407]/85 via-[#040407]/30 to-transparent z-10" />
      </div>

      {/* Main Content Container */}
      <div className="relative max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex flex-col justify-end pb-24 sm:pb-28 md:pb-32 z-20">
        
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          {/* Columna Izquierda: Información Principal de la Película/Serie */}
          <motion.div 
            key={movie.id}
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-2xl space-y-3.5 sm:space-y-4"
          >
            <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-white/70">
              <span className="w-1.5 h-1.5 rounded-full bg-netflix-red" />
              {movie.isTv ? 'Serie destacada' : 'Película destacada'}
            </p>
            <h1 className="cover-title text-balance text-4xl font-bold leading-[0.95] tracking-tight text-white sm:text-6xl lg:text-7xl">
              {movie.title}
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-white/85">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.12] backdrop-blur-xl ring-1 ring-white/20 text-[11px] font-bold tracking-wide text-white">
                4K DOLBY VISION
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/20 ring-1 ring-emerald-400/35 text-[11px] font-bold text-emerald-300">
                ESPAÑOL LATINO
              </span>
              {movie.vote_average > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-xl ring-1 ring-white/15 font-bold text-white tabular-nums">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  {Number(movie.vote_average).toFixed(1)}
                </span>
              )}
              {(movie.release_date || movie.first_air_date)?.slice(0, 4) && (
                <span className="px-2 py-0.5 rounded-md bg-white/[0.08] text-white/85 font-semibold text-xs tabular-nums">
                  {(movie.release_date || movie.first_air_date)?.slice(0, 4)}
                </span>
              )}
              {movie.genres?.slice(0, 2).map((genre, idx) => (
                <span key={idx} className="hidden sm:inline text-white/70 font-medium">
                  · {genre}
                </span>
              ))}
            </div>

            {/* Overview */}
            <p className="text-[13px] sm:text-sm md:text-[15px] text-white/75 line-clamp-2 sm:line-clamp-3 leading-relaxed max-w-xl text-pretty">
              {movie.overview}
            </p>

            {/* Botones de Acción Estilo Apple TV+ / HBO Max */}
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1.5">
              
              {/* Botón Principal Reproducir con Brillo Dinámico Shimmer */}
              <motion.button 
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onPlay(movie, 1, 1)}
                className="bg-white hover:bg-white/90 flex items-center justify-center gap-2.5 px-6 sm:px-8 h-11 sm:h-12 rounded-full text-black font-bold text-sm sm:text-[15px] shadow-[0_12px_36px_rgba(255,255,255,0.28)] transition-all cursor-pointer"
              >
                <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-black shrink-0" />
                <span>Reproducir</span>
              </motion.button>

              {/* Botón Secundario: Más Información / Temporadas en Liquid Glass */}
              <motion.button 
                whileTap={{ scale: 0.97 }}
                onClick={() => onOpenDetails(movie)}
                className="bg-white/[0.14] hover:bg-white/[0.22] backdrop-blur-xl ring-1 ring-white/15 flex items-center justify-center gap-2 px-5 sm:px-7 h-11 sm:h-12 rounded-full text-white font-semibold text-sm sm:text-[15px] transition-colors cursor-pointer"
              >
                <Info className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                <span className="hidden sm:inline">{movie.isTv ? 'Temporadas y Detalles' : 'Más información'}</span>
                <span className="sm:hidden">Detalles</span>
              </motion.button>

              {/* Mi Lista */}
              <motion.button 
                whileTap={{ scale: 0.94 }}
                onClick={() => onToggleMyList(movie)}
                className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-white/[0.1] hover:bg-white/[0.2] backdrop-blur-xl text-white ring-1 ring-white/15 flex items-center justify-center transition-colors cursor-pointer"
                title={isInMyList ? "Quitar de Mi Lista" : "Añadir a Mi Lista"}
              >
                {isInMyList ? <Check className="w-5 h-5 text-emerald-400" /> : <Plus className="w-5 h-5" />}
              </motion.button>

              {/* Transmitir a Smart TV */}
              {onOpenCast && (
                <motion.button 
                  whileTap={{ scale: 0.94 }}
                  onClick={() => onOpenCast(movie)}
                  className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-white/[0.1] hover:bg-white/[0.2] backdrop-blur-xl text-white ring-1 ring-white/15 flex items-center justify-center transition-colors cursor-pointer"
                  title="Transmitir a Smart TV (AirPlay / Chromecast)"
                >
                  <Cast className="w-4 h-4 text-white/90" />
                </motion.button>
              )}

              {trailerKey && (
                <a
                  href={`https://www.youtube.com/watch?v=${encodeURIComponent(trailerKey)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 h-11 sm:h-12 rounded-full bg-white/[0.1] hover:bg-white/[0.2] text-white/90 ring-1 ring-white/15 backdrop-blur-xl text-xs sm:text-[13px] font-semibold flex items-center gap-1.5 transition-colors"
                  aria-label="Ver tráiler en YouTube"
                >
                  <Youtube className="w-4 h-4 text-netflix-red" />
                  <span className="hidden sm:inline">Tráiler en YouTube</span>
                </a>
              )}
            </div>

            {/* Indicadores Móvil / Tablet */}
            {topCarouselItems.length > 1 && onSelectFeaturedIndex && (
              <div className="pt-2 flex lg:hidden items-center space-x-2">
                {topCarouselItems.map((item, idx) => {
                  const isCurr = idx === featuredIndex % topCarouselItems.length;
                  return (
                    <button
                      key={item.id}
                      onClick={() => onSelectFeaturedIndex(idx)}
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        isCurr
                          ? 'w-7 bg-white'
                          : 'w-2 bg-white/25 hover:bg-white/50'
                      }`}
                      title={item.title}
                    />
                  );
                })}
              </div>
            )}
          </motion.div>

          {/* Columna Derecha (Desktop): Dock Interactivo de Miniaturas Panorámicas (Estilo Apple TV+ / Disney+) */}
          {topCarouselItems.length > 1 && onSelectFeaturedIndex && (
            <div className="hidden lg:flex items-center gap-2 bg-black/40 backdrop-blur-2xl p-2 rounded-2xl ring-1 ring-white/10 shrink-0">
              {topCarouselItems.map((item, idx) => {
                const isCurr = idx === featuredIndex % topCarouselItems.length;
                return (
                  <button
                    key={item.id}
                    onClick={() => onSelectFeaturedIndex(idx)}
                    className={`group relative w-16 xl:w-24 aspect-video rounded-lg overflow-hidden transition-opacity duration-300 cursor-pointer border ${
                      isCurr
                        ? 'ring-2 ring-white border-transparent'
                        : 'border-white/10 opacity-55 hover:opacity-100'
                    }`}
                    title={item.title}
                  >
                    <img
                      src={item.backdrop_path || item.poster_path}
                      alt={item.title}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                    <span className="absolute bottom-1.5 inset-x-2 text-[10px] font-bold text-white truncate text-left drop-shadow">
                      {item.title}
                    </span>
                    {isCurr && (
                      <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20 overflow-hidden">
                        <motion.div
                          key={`progress_${movie.id}`}
                          initial={{ width: '0%' }}
                          animate={{ width: '100%' }}
                          transition={{ duration: 18, ease: 'linear' }}
                          className="h-full bg-white"
                        />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

      </div>

    </div>
  );
}
