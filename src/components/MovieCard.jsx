import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Play, Plus, Check, ChevronDown, Star, Sparkles, Volume2 } from 'lucide-react';

export default function MovieCard({ 
  movie, 
  onPlay, 
  onOpenDetails, 
  onToggleMyList, 
  isInMyList,
  isGrid = false 
}) {
  const [isHovered, setIsHovered] = useState(false);

  const handleMouseEnter = () => {
    if (typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches) {
      setIsHovered(true);
    }
  };

  const isCam = Boolean(movie?.isCamQuality);
  const releaseYear = movie.release_date?.slice(0, 4) || movie.first_air_date?.slice(0, 4) || '2026';
  const ratingScore = Number(movie.vote_average || 8.4).toFixed(1);

  return (
    <motion.div 
      whileHover={{ y: -4 }}
      whileTap={{ scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 400, damping: 25 }}
      className={`relative select-none cursor-pointer group ${
        isGrid ? 'w-full' : 'shrink-0 w-36 sm:w-44 md:w-52 lg:w-56'
      }`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Poster Container with Specular Ambient Glow */}
      <div 
        onClick={() => onOpenDetails(movie)}
        className="relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-[#0f1219] ring-1 ring-white/10 transition-[box-shadow,transform] duration-300 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.9)] group-hover:ring-[#95FF50]/60 group-hover:shadow-[0_18px_40px_-12px_rgba(149,255,80,0.18)]"
      >
        <img 
          src={movie.poster_path} 
          alt={movie.title}
          loading="lazy"
          decoding="async"
          width="224"
          height="336"
          className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          onError={(e) => {
            e.target.src = 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?q=80&w=500&auto=format&fit=crop';
          }}
        />

        {/* Ambient Gradient Overlay on Poster */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/25 opacity-90 transition-opacity" />

        {/* Top Badges: Audio Dub + Quality + Rating */}
        <div className="absolute top-2.5 inset-x-2.5 z-10 flex items-center justify-between pointer-events-none gap-1">
          {/* Audio Tag: Latino Oficial */}
          <div className="flex items-center gap-1 bg-black/55 backdrop-blur-md text-emerald-300 ring-1 ring-white/10 text-[9px] font-bold tracking-wide px-1.5 py-0.5 rounded-md">
            <Volume2 className="w-2.5 h-2.5" />
            <span>LATINO</span>
          </div>

          <div className="flex items-center space-x-1">
            {isCam ? (
              <span className="bg-amber-400/90 text-black text-[9px] font-bold px-1.5 py-0.5 rounded-md">
                CAM CINE
              </span>
            ) : (
              <span className="bg-[#09090f]/90 text-white/95 border border-white/20 text-[9px] font-black tracking-wider px-1.5 py-0.5 rounded-md">
                4K HDR
              </span>
            )}
            <span className="bg-black/55 backdrop-blur-md text-white ring-1 ring-white/10 text-[10px] font-semibold px-1.5 py-0.5 rounded-md flex items-center tabular-nums">
              <Star className="w-2.5 h-2.5 text-amber-400 fill-amber-400 inline mr-0.5" />
              {ratingScore}
            </span>
          </div>
        </div>

        {/* Progress bar if playback was recorded */}
        {movie.progressPercent > 0 && (
          <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20 z-10 overflow-hidden">
            <div 
              className="h-full bg-netflix-red transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(4, movie.progressPercent))}%` }}
            />
          </div>
        )}

        {/* Desktop Quick Action Overlay */}
        {isHovered && (
          <div 
            className="hidden sm:flex absolute inset-0 bg-gradient-to-t from-black/95 via-black/60 to-transparent flex-col justify-end p-3 z-20 animate-fade-in"
          >
            <div className="flex items-center space-x-2 mb-2.5">
              <button 
                onClick={(e) => {
                  e.stopPropagation();
                  onPlay(movie, 1, 1);
                }}
                className="flex-1 h-9 px-3 rounded-full bg-white text-black hover:bg-white/85 flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer active:scale-95 transition-colors"
                title="Reproducir ahora en 4K con Audio en Español Latino"
              >
                <Play className="w-3.5 h-3.5 fill-black shrink-0" />
                <span className="truncate">Ver</span>
              </button>

              <button 
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleMyList(movie);
                }}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center border border-white/20 transition-all shrink-0 cursor-pointer active:scale-95"
                title={isInMyList ? "Quitar de Mi Lista" : "Añadir a Mi Lista"}
              >
                {isInMyList ? <Check className="w-4 h-4 text-emerald-400" /> : <Plus className="w-4 h-4" />}
              </button>

              <button 
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenDetails(movie);
                }}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center border border-white/20 transition-all shrink-0 cursor-pointer active:scale-95"
                title="Ver detalles, temporadas y servidores"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center space-x-2 text-[10px] text-white/80 font-semibold truncate">
              <span className="text-emerald-400 font-bold">{movie.match || 98}% Match</span>
              <span>•</span>
              <span>{releaseYear}</span>
            </div>
          </div>
        )}
      </div>

      {/* Card Info Box: Clear Typography & Metadata */}
      <div className="mt-2.5 px-0.5 space-y-1" onClick={() => onOpenDetails(movie)}>
        <h4 className="text-white/90 group-hover:text-white text-xs sm:text-[13px] font-semibold truncate transition-colors">
          {movie.title}
        </h4>
        <div className="flex items-center space-x-1.5 text-[10px] text-gray-400 group-hover:text-gray-300 transition-colors font-medium truncate">
          {movie.savedMinuteText ? (
            <span className="text-netflix-red font-bold truncate">
              {movie.isTv && movie.lastEpisode ? `T${movie.lastSeason || 1}:E${movie.lastEpisode} · ` : ''}
              {movie.savedMinuteText}
            </span>
          ) : (
            <>
              <span className="font-semibold text-white/70">{releaseYear}</span>
              <span>•</span>
              <span className="truncate text-gray-300">{movie.genres?.[0] || 'Español Latino'}</span>
              <span>•</span>
              <span className="text-gray-500">{movie.isTv ? 'Serie' : 'Película'}</span>
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}
