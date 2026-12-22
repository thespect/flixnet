import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import MovieCard from './MovieCard';

export default function MovieRow({ 
  title, 
  icon: IconComponent,
  badgeText,
  movies = [], 
  onPlay, 
  onOpenDetails, 
  onToggleMyList, 
  isInMyList,
  onExplore
}) {
  const rowRef = useRef(null);
  const [showLeftArrow, setShowLeftArrow] = useState(false);

  if (!movies || movies.length === 0) return null;

  const handleScroll = (direction) => {
    if (rowRef.current) {
      const { scrollLeft, clientWidth } = rowRef.current;
      const scrollAmount = clientWidth * 0.75;
      const targetScroll = direction === 'left' ? scrollLeft - scrollAmount : scrollLeft + scrollAmount;
      
      rowRef.current.scrollTo({
        left: targetScroll,
        behavior: 'smooth'
      });
    }
  };

  const checkScrollPosition = () => {
    if (rowRef.current) {
      const shouldShow = rowRef.current.scrollLeft > 20;
      if (shouldShow !== showLeftArrow) {
        setShowLeftArrow(shouldShow);
      }
    }
  };

  return (
    <div 
      className="relative py-3 sm:py-4 space-y-2.5 select-none group/row"
    >
      {/* Row Header — Editorial Typography con Barra Luminosa y Badge Animado */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
        <div 
          onClick={onExplore}
          className={`flex items-center space-x-2.5 sm:space-x-3 min-w-0 ${onExplore ? 'cursor-pointer group/title' : ''}`}
        >
          <span className="w-1 h-5 sm:h-6 rounded-full bg-gradient-to-b from-netflix-red to-rose-500 shrink-0 shadow-[0_0_12px_rgba(229,9,20,0.65)]" />
          {IconComponent && (
            <span className="w-7 h-7 rounded-lg bg-white/[0.07] ring-1 ring-white/10 flex items-center justify-center shrink-0">
              <IconComponent className="w-3.5 h-3.5 text-white/90" />
            </span>
          )}
          <h3 className="text-base sm:text-xl md:text-[22px] font-bold text-white/95 tracking-tight truncate">
            {title}
          </h3>
          {badgeText && (
            <span className="hidden xs:inline-flex px-2 py-0.5 rounded-full bg-white/[0.08] ring-1 ring-white/12 text-[10px] font-bold tracking-wider uppercase text-white/80 shrink-0">
              {badgeText}
            </span>
          )}
          {onExplore && (
            <span className="hidden sm:flex text-xs text-white/65 group-hover/title:text-white font-semibold items-center gap-0.5 px-2.5 py-1 rounded-full bg-white/[0.05] group-hover/title:bg-white/[0.12] opacity-0 group-hover/row:opacity-100 transition-all duration-300 group-hover/row:translate-x-1 shrink-0">
              <span>Explorar todo</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </span>
          )}
        </div>
      </div>

      {/* Row Carousel */}
      <div className="relative">
        
        {/* Left Arrow (Desktop / Tablet) */}
        {showLeftArrow && (
          <button 
            onClick={() => handleScroll('left')}
            className="row-arrow row-arrow-left hidden sm:flex absolute left-0 top-0 bottom-12 z-30 w-16 items-center justify-start pl-3 text-white opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
            aria-label="Desplazar a la izquierda"
          >
            <span className="row-arrow-btn"><ChevronLeft className="w-5 h-5" /></span>
          </button>
        )}

        {/* Horizontal Slider with Native Touch Momentum (sin scroll-smooth para no frenar el swipe en iOS/Android) */}
        <div 
          ref={rowRef}
          onScroll={checkScrollPosition}
          className="flex items-start gap-3 sm:gap-4 overflow-x-auto no-scrollbar px-4 sm:px-6 lg:px-8 py-2 row-content-optimized snap-x snap-proximity scroll-px-4 sm:scroll-px-6 lg:scroll-px-8 [&>*]:snap-start"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {movies.map((movie) => (
            <MovieCard 
              key={movie.id}
              movie={movie}
              onPlay={onPlay}
              onOpenDetails={onOpenDetails}
              onToggleMyList={onToggleMyList}
              isInMyList={isInMyList(movie.id)}
            />
          ))}
        </div>

        {/* Right Arrow (Desktop / Tablet) */}
        <button 
          onClick={() => handleScroll('right')}
          className="row-arrow row-arrow-right hidden sm:flex absolute right-0 top-0 bottom-12 z-30 w-16 items-center justify-end pr-3 text-white opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
          aria-label="Desplazar a la derecha"
        >
          <span className="row-arrow-btn"><ChevronRight className="w-5 h-5" /></span>
        </button>

      </div>
    </div>
  );
}
