import React from 'react';
import { motion } from 'motion/react';
import { Sparkles, Flame, Tv, Film, Star, Zap, Skull, Compass, Rocket } from 'lucide-react';

export const CATEGORY_FILTERS = [
  { id: 'all', label: 'Explorar Todo', icon: Film },
  { id: 'movies', label: 'Películas 4K', icon: Zap },
  { id: 'series', label: 'Series', icon: Tv },
  { id: 'anime', label: 'Anime 4K', icon: Sparkles },
  { id: 'top10', label: 'Top 10 Hoy', icon: Flame },
  { id: 'action', label: 'Acción', icon: Rocket },
  { id: 'scifi', label: 'Ciencia Ficción', icon: Compass },
  { id: 'horror', label: 'Terror & Suspenso', icon: Skull },
  { id: 'animation', label: 'Animación', icon: Sparkles },
  { id: 'topRated', label: 'Aclamadas', icon: Star },
];

export default function CategoryPills({ activeCategory, onSelectCategory }) {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 select-none">
      <div 
        className="flex items-center space-x-2 overflow-x-auto no-scrollbar scroll-smooth py-1"
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        {CATEGORY_FILTERS.map((cat) => {
          const isActive = activeCategory === cat.id;
          const Icon = cat.icon;

          return (
            <motion.button
              key={cat.id}
              whileTap={{ scale: 0.96 }}
              onClick={() => onSelectCategory(cat.id)}
              className={`relative h-9 px-4 rounded-full text-[13px] font-medium whitespace-nowrap transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer ${
                isActive 
                  ? 'text-black font-semibold' 
                  : 'text-white/75 hover:text-white bg-white/[0.06] hover:bg-white/[0.12] ring-1 ring-inset ring-white/10'
              }`}
            >
              {isActive && (
                <motion.div 
                  layoutId="activeCategoryPill"
                  className="absolute inset-0 bg-white rounded-full"
                  transition={{ type: "spring", stiffness: 450, damping: 32 }}
                />
              )}

              {Icon && <Icon className={`w-3.5 h-3.5 relative z-10 ${isActive ? 'text-black' : 'text-white/50'}`} />}
              <span className="relative z-10">{cat.label}</span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
