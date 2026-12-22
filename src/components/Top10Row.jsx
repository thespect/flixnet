import React, { useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Play, Plus, Check, ChevronDown } from 'lucide-react';

export default function Top10Row({ 
  title = "Top 10 Hoy",
  movies = [], 
  onPlay, 
  onOpenDetails, 
  onToggleMyList, 
  isInMyList 
}) {
  const rowRef = useRef(null);
  const [showLeftArrow, setShowLeftArrow] = useState(false);

  const top10List = movies.slice(0, 10);
  if (top10List.length === 0) return null;

  const handleScroll = (direction) => {
    if (rowRef.current) {
      const { scrollLeft, clientWidth } = rowRef.current;
      const scrollAmount = clientWidth * 0.75;
      const targetScroll = direction === 'left' ? scrollLeft - scrollAmount : scrollLeft + scrollAmount;
      rowRef.current.scrollTo({ left: targetScroll, behavior: 'smooth' });
    }
  };

  const checkScroll = () => {
    if (rowRef.current) {
      const shouldShow = rowRef.current.scrollLeft > 20;
      if (shouldShow !== showLeftArrow) {
        setShowLeftArrow(shouldShow);
      }
    }
  };

  return (
    <div 
      className="relative py-4 sm:py-5 space-y-2 select-none group/top10"
    >
      {/* Editorial Header */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
        <div className="flex items-center space-x-2.5 sm:space-x-3 min-w-0">
          <span className="px-2.5 py-0.5 rounded-md bg-gradient-to-r from-netflix-red to-rose-600 text-white text-[10px] font-black tracking-widest uppercase shrink-0 shadow-[0_0_16px_rgba(229,9,20,0.45)]">
            TOP 10
          </span>
          <h3 className="text-base sm:text-xl md:text-[22px] font-bold text-white/95 tracking-tight truncate">
            {title}
          </h3>
          <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full bg-white/[0.07] ring-1 ring-white/10 text-[10px] font-semibold text-white/70 shrink-0">
            Tendencia Global
          </span>
        </div>
      </div>

      <div className="relative">
        {/* Left Arrow */}
        {showLeftArrow && (
          <button 
            onClick={() => handleScroll('left')}
            className="row-arrow row-arrow-left hidden sm:flex absolute left-0 top-0 bottom-0 z-30 w-16 items-center justify-start pl-3 text-white opacity-0 group-hover/top10:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
            aria-label="Anterior"
          >
            <span className="row-arrow-btn"><ChevronLeft className="w-5 h-5" /></span>
          </button>
        )}

        {/* Carousel with Sculptural Rank Numbers (sin scroll-smooth para inercia táctil nativa en iOS/Android) */}
        <div 
          ref={rowRef}
          onScroll={checkScroll}
          className="flex items-center gap-3 sm:gap-5 overflow-x-auto no-scrollbar px-4 sm:px-6 lg:px-8 py-3 snap-x snap-proximity scroll-px-4 sm:scroll-px-6 lg:scroll-px-8 [&>*]:snap-start"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {top10List.map((movie, index) => {
            const rank = index + 1;
            return (
              <div 
                key={movie.id}
                className="relative shrink-0 flex items-baseline group/card cursor-pointer transition-transform duration-200 sm:hover:-translate-y-1.5 active:scale-[0.97]"
                onClick={() => onOpenDetails(movie)}
              >
                {/* Sculptural Rank Number */}
                <div className="relative -mr-4 sm:-mr-6 z-0 pointer-events-none select-none">
                  <span 
                    className="top10-rank text-7xl sm:text-8xl md:text-[136px] font-black tracking-tighter leading-none inline-block transition-colors duration-300"
                  >
                    {rank}
                  </span>
                </div>

                {/* Clean Poster Card */}
                <div className="relative w-32 sm:w-40 md:w-48 aspect-[2/3] rounded-xl overflow-hidden bg-[#0b0b12] ring-1 ring-white/10 z-10 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.9)] transition-shadow duration-300 sm:group-hover/card:ring-white/35">
                  <img 
                    src={movie.poster_path} 
                    alt={movie.title}
                    loading="lazy"
                    decoding="async"
                    width="192"
                    height="288"
                    className="w-full h-full object-cover transition-transform duration-300 sm:group-hover/card:scale-105"
                  />
                  <div className="absolute top-2 inset-x-2 z-10 flex items-center justify-between pointer-events-none">
                    <span className="bg-black/55 backdrop-blur-md text-emerald-300 ring-1 ring-white/10 text-[9px] font-bold tracking-wide px-1.5 py-0.5 rounded-md">
                      LATINO
                    </span>
                    <span className="bg-black/55 backdrop-blur-md text-white ring-1 ring-white/10 text-[10px] font-semibold px-1.5 py-0.5 rounded-md tabular-nums">
                      ★ {Number(movie.vote_average || 8.4).toFixed(1)}
                    </span>
                  </div>

                  {/* Hover Quick Action Overlay (Desktop only) */}
                  <div className="hidden sm:flex absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-transparent opacity-0 group-hover/card:opacity-100 transition-opacity duration-200 flex-col justify-end p-3">
                    <div className="flex items-center space-x-1.5 mb-2">
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          onPlay(movie, 1, 1);
                        }}
                        className="w-8 h-8 rounded-full bg-white text-black hover:bg-white/85 flex items-center justify-center cursor-pointer active:scale-95 transition-colors"
                        title="Reproducir ahora"
                      >
                        <Play className="w-3.5 h-3.5 fill-black ml-0.5" />
                      </button>

                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleMyList(movie);
                        }}
                        className="w-8 h-8 rounded-full bg-white/[0.12] hover:bg-white/25 backdrop-blur-md text-white flex items-center justify-center ring-1 ring-white/20 cursor-pointer active:scale-95"
                        title="Mi Lista"
                      >
                        {isInMyList(movie.id) ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Plus className="w-3.5 h-3.5" />}
                      </button>

                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenDetails(movie);
                        }}
                        className="w-8 h-8 rounded-full bg-white/[0.12] hover:bg-white/25 backdrop-blur-md text-white flex items-center justify-center ring-1 ring-white/20 ml-auto cursor-pointer active:scale-95"
                        title="Más información"
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <h4 className="text-white text-xs font-semibold truncate">
                      {movie.title}
                    </h4>
                  </div>

                </div>

              </div>
            );
          })}
        </div>

        {/* Right Arrow */}
        <button 
          onClick={() => handleScroll('right')}
          className="row-arrow row-arrow-right hidden sm:flex absolute right-0 top-0 bottom-0 z-30 w-16 items-center justify-end pr-3 text-white opacity-0 group-hover/top10:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
          aria-label="Siguiente"
        >
          <span className="row-arrow-btn"><ChevronRight className="w-5 h-5" /></span>
        </button>
      </div>
    </div>
  );
}
