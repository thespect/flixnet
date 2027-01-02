import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Search, 
  Key, 
  X, 
  Film, 
  Cast, 
  ChevronDown, 
  Volume2, 
  Zap, 
  ShieldCheck,
  Download,
  Smartphone,
  Share,
  PlusSquare,
  Monitor,
  CheckCircle2,
  Sparkles
} from 'lucide-react';

export default function Navbar({ 
  onSearch, 
  activeTab, 
  setActiveTab, 
  onOpenApiKeyModal, 
  onOpenCastModal,
  onOpenAdBlockModal,
  isApiKeySet,
  myListCount,
  blockedAdsCount = 38
}) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [currentProfile, setCurrentProfile] = useState('Víctor');
  const [deferredPrompt, setDeferredPrompt] = useState(
    typeof window !== 'undefined' ? window.__CINEFLEX_DEFERRED_PROMPT__ : null
  );
  const [isStandalonePwa, setIsStandalonePwa] = useState(false);
  const [showPwaGuideModal, setShowPwaGuideModal] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      const scrolled = window.scrollY > 20;
      setIsScrolled((prev) => (prev === scrolled ? prev : scrolled));
    };
    window.addEventListener('scroll', handleScroll, { passive: true });

    const checkStandalone = () => {
      const standalone =
        window.matchMedia('(display-mode: standalone)').matches ||
        window.navigator.standalone === true;
      setIsStandalonePwa(Boolean(standalone));
    };
    checkStandalone();

    const onPwaReady = () => {
      setDeferredPrompt(window.__CINEFLEX_DEFERRED_PROMPT__);
    };
    const onPwaInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalonePwa(true);
      setShowPwaGuideModal(false);
    };

    window.addEventListener('cineflex:pwa-ready', onPwaReady);
    window.addEventListener('cineflex:pwa-installed', onPwaInstalled);

    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('cineflex:pwa-ready', onPwaReady);
      window.removeEventListener('cineflex:pwa-installed', onPwaInstalled);
    };
  }, []);

  const handleInstallPwaClick = async () => {
    const promptEvent = deferredPrompt || window.__CINEFLEX_DEFERRED_PROMPT__;
    if (promptEvent) {
      try {
        promptEvent.prompt();
        const { outcome } = await promptEvent.userChoice;
        if (outcome === 'accepted') {
          window.__CINEFLEX_DEFERRED_PROMPT__ = null;
          setDeferredPrompt(null);
          setIsStandalonePwa(true);
        }
        return;
      } catch {}
    }
    setShowPwaGuideModal(true);
  };

  const handleSearchChange = (e) => {
    const query = e.target.value;
    setSearchQuery(query);
    onSearch(query);
  };

  const clearSearch = () => {
    setSearchQuery('');
    onSearch('');
    setSearchOpen(false);
  };

  const navItems = [
    { id: 'home', label: 'Inicio' },
    { id: 'movies', label: 'Películas' },
    { id: 'series', label: 'Series' },
    { id: 'channels', label: 'TV de cable' },
    { id: 'music', label: 'Música' },
    { id: 'brands', label: 'Estudios' },
    { id: 'trending', label: 'Tendencias' },
    { id: 'mylist', label: 'Mi Lista', count: myListCount },
  ];

  const profiles = [
    { name: 'Víctor', badge: '4K Master Digital', color: 'from-netflix-red to-rose-600' },
    { name: 'Familia', badge: 'Audio Latino', color: 'from-blue-600 to-indigo-700' },
    { name: 'Kids', badge: 'Animación 4K', color: 'from-amber-500 to-emerald-600' },
  ];

  return (
    <>
      <motion.nav 
        initial={{ y: -60 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        style={{
          top: isScrolled ? 'calc(env(safe-area-inset-top, 0px) + 0.5rem)' : '0px'
        }}
        className={`fixed z-40 transition-all duration-300 ${
          isScrolled 
            ? 'inset-x-2 sm:inset-x-5 lg:inset-x-8 max-w-7xl mx-auto rounded-2xl floating-nav-capsule py-2 sm:py-2.5' 
            : 'left-0 right-0 bg-gradient-to-b from-[#040407]/95 via-[#040407]/75 to-transparent pt-safe pb-2.5 sm:py-4'
        }`}
      >
        <div className="max-w-7xl mx-auto px-2.5 sm:px-5 lg:px-6 flex items-center justify-between gap-2">
          
          {/* Left: Brand Identity & Desktop Navigation */}
          <div className="flex items-center space-x-4 lg:space-x-7 min-w-0">
            <div 
              onClick={() => { setActiveTab('home'); clearSearch(); }}
              className="flex items-center space-x-2 sm:space-x-2.5 cursor-pointer select-none group shrink-0 active:scale-95 transition-transform"
            >
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#95FF50] flex items-center justify-center ring-1 ring-white/20 shrink-0 shadow-[0_0_20px_rgba(149,255,80,0.35)]">
                <Film className="w-4 h-4 sm:w-5 sm:h-5 text-black" />
              </div>
              <div className={`${searchOpen || searchQuery ? 'hidden sm:flex' : 'flex'} items-center space-x-2`}>
                <span className="logo-font text-[22px] sm:text-[28px] text-white tracking-[0.08em] leading-none">
                  CINE<span className="text-[#95FF50]">FLEX</span>
                </span>
              </div>
            </div>

            {/* Desktop Navigation Links — Apple TV+ Liquid Glass Pill Dock */}
            <div className="hidden lg:flex items-center gap-0.5 bg-white/[0.06] backdrop-blur-2xl ring-1 ring-white/10 rounded-full p-1 text-[13px] font-medium">
              {navItems.map((item) => {
                const isActive = activeTab === item.id && !searchQuery;
                return (
                  <button
                    key={item.id}
                    onClick={() => { setActiveTab(item.id); clearSearch(); }}
                    className={`relative px-3.5 xl:px-4 py-1.5 rounded-full transition-colors flex items-center gap-1.5 cursor-pointer ${
                      isActive ? 'text-black font-semibold' : 'text-white/70 hover:text-white hover:bg-white/[0.06]'
                    }`}
                  >
                    {isActive && (
                      <motion.div 
                        layoutId="activeNavIndicator"
                        className="absolute inset-0 bg-white rounded-full"
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      />
                    )}
                    <span className="relative z-10">{item.label}</span>
                    {item.count > 0 && (
                      <span className={`relative z-10 min-w-[18px] text-center text-[10px] font-bold px-1.5 py-px rounded-full tabular-nums ${
                        isActive ? 'bg-black text-white' : 'bg-netflix-red text-white'
                      }`}>
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Search, Install PWA, Smart TV Cast, Profile */}
          <div className="flex items-center space-x-1.5 sm:space-x-2.5 min-w-0">
            
            {/* Adaptive Search Bar (16px en móvil para evitar auto-zoom de iOS Safari/PWA) */}
            <div 
              className={`relative flex items-center transition-all duration-200 ${
                searchOpen || searchQuery 
                  ? 'w-48 sm:w-64 md:w-72 h-9 bg-white/[0.1] backdrop-blur-2xl ring-1 ring-white/25 rounded-full px-3 shadow-2xl' 
                  : 'w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] ring-1 ring-white/10 justify-center cursor-pointer shrink-0 active:scale-95'
              }`}
              onClick={() => {
                if (!searchOpen) setSearchOpen(true);
              }}
            >
              <Search 
                className="w-4 h-4 text-white/85 shrink-0" 
              />
              
              {(searchOpen || searchQuery) && (
                <div className="flex items-center w-full min-w-0">
                  <input 
                    type="text" 
                    value={searchQuery}
                    onChange={handleSearchChange}
                    placeholder="Buscar películas o series..." 
                    className="bg-transparent text-base sm:text-sm text-white px-2 focus:outline-none w-full placeholder-white/45 font-medium"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      clearSearch();
                    }}
                    className="p-1 text-white/60 hover:text-white cursor-pointer shrink-0"
                    aria-label="Limpiar búsqueda"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Botón Instalar App PWA (Visible en Android, iOS y Desktop) */}
            {!isStandalonePwa && !(searchOpen || searchQuery) && (
              <button
                onClick={handleInstallPwaClick}
                className="flex items-center gap-1.5 px-3 sm:px-3.5 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-white text-[11px] sm:text-xs font-semibold ring-1 ring-white/10 transition-colors shrink-0 cursor-pointer active:scale-95"
                title="Instalar aplicación Cineflex 4K (PWA Android / iOS)"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>App</span>
              </button>
            )}

            {/* Cast Smart TV Button */}
            {onOpenCastModal && (
              <button 
                onClick={onOpenCastModal}
                className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-white/85 hover:text-white ring-1 ring-white/10 transition-colors flex items-center justify-center shrink-0 cursor-pointer active:scale-95"
                title="Transmitir a Smart TV (AirPlay / Chromecast)"
              >
                <Cast className="w-4 h-4" />
              </button>
            )}

            {/* Profile Switcher Menu */}
            <div className="relative shrink-0">
              <motion.div 
                whileTap={{ scale: 0.96 }}
                onClick={() => setShowProfileMenu(!showProfileMenu)}
                className="flex items-center gap-1.5 cursor-pointer bg-white/[0.06] hover:bg-white/[0.12] p-1 pr-2.5 rounded-full ring-1 ring-white/10 transition-colors"
              >
                <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-netflix-red to-rose-600 flex items-center justify-center font-bold text-xs text-white">
                  {currentProfile[0]}
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-white/60" />
              </motion.div>

              <AnimatePresence>
                {showProfileMenu && (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.96, y: -6 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: -6 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    style={{ transformOrigin: 'top right' }}
                    className="absolute right-0 top-12 w-64 bg-[#121219]/95 backdrop-blur-2xl ring-1 ring-white/10 rounded-2xl p-2 shadow-[0_24px_60px_-12px_rgba(0,0,0,0.9)] z-50 space-y-1.5"
                  >
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-white/45 px-2 pt-1.5 pb-2 border-b border-white/[0.08] flex items-center justify-between">
                      <span>Cambiar Perfil</span>
                      <span className="text-[9px] text-emerald-400">0% Ads</span>
                    </div>

                    <div className="space-y-1">
                      {profiles.map((p) => (
                        <button
                          key={p.name}
                          onClick={() => {
                            setCurrentProfile(p.name);
                            setShowProfileMenu(false);
                          }}
                          className={`w-full flex items-center justify-between p-2 rounded-xl transition-colors ${
                            currentProfile === p.name ? 'bg-white/[0.1] text-white' : 'hover:bg-white/[0.05] text-white/75'
                          }`}
                        >
                          <div className="flex items-center space-x-2.5">
                            <div className={`w-8 h-8 rounded-lg bg-gradient-to-tr ${p.color} flex items-center justify-center font-bold text-xs text-white`}>
                              {p.name[0]}
                            </div>
                            <span className="font-semibold text-[13px]">{p.name}</span>
                          </div>
                          <span className="text-[10px] text-white/40">{p.badge}</span>
                        </button>
                      ))}
                    </div>

                    <div className="border-t border-white/[0.08] pt-1.5 space-y-1 text-xs">
                      <div className="px-2 py-1 text-[11px] text-white/60 font-medium flex items-center gap-1.5">
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Audio: Español Latino Directo</span>
                      </div>
                      <div className="px-2 py-1 text-[11px] text-white/60 font-medium flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5" />
                        <span>Anti-CAM: Master 4K Digital</span>
                      </div>
                      <button
                        onClick={() => {
                          setShowProfileMenu(false);
                          onOpenAdBlockModal?.();
                        }}
                        className="w-full px-2.5 py-2 rounded-xl hover:bg-white/[0.06] text-white/90 font-medium text-xs flex items-center justify-between transition-colors"
                      >
                        <span className="flex items-center space-x-1.5">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                          <span>CineShield™ AdBlock</span>
                        </span>
                        <span className="bg-emerald-500/15 text-emerald-300 px-1.5 py-0.5 rounded-md tabular-nums text-[10px] font-semibold">
                          {blockedAdsCount}
                        </span>
                      </button>
                      <button
                        onClick={() => {
                          setShowProfileMenu(false);
                          handleInstallPwaClick();
                        }}
                        className="w-full mt-1 px-2.5 py-2 rounded-xl bg-white text-black hover:bg-white/85 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Instalar app</span>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

          </div>

        </div>

        {/* Mobile / Tablet Scrollable Navigation Pills */}
        <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto no-scrollbar px-3 pt-2 pb-0.5">
          {navItems.map((item) => {
            const isActive = activeTab === item.id && !searchQuery;
            return (
              <button
                key={item.id}
                onClick={() => { setActiveTab(item.id); clearSearch(); }}
                className={`px-3 py-1 rounded-full text-xs font-semibold shrink-0 transition-colors flex items-center gap-1 cursor-pointer ${
                  isActive
                    ? 'bg-[#95FF50] text-black font-bold'
                    : 'bg-white/[0.07] text-white/75 hover:text-white'
                }`}
              >
                <span>{item.label}</span>
                {item.count > 0 && (
                  <span className={`text-[10px] font-bold px-1 rounded-full ${isActive ? 'bg-black text-[#95FF50]' : 'bg-white/15 text-white'}`}>
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </motion.nav>

      {/* Modal Guía de Instalación PWA para iOS, Android, Mac y Windows */}
      <AnimatePresence>
        {showPwaGuideModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xl flex items-center justify-center p-4"
            onClick={() => setShowPwaGuideModal(false)}
          >
            <motion.div
              initial={{ scale: 0.92, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.92, y: 20, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-[#0d0d15] border border-white/15 rounded-3xl p-6 shadow-[0_25px_70px_rgba(0,0,0,0.95)] space-y-5 relative overflow-hidden"
            >
              <div className="absolute -top-24 -right-24 w-56 h-56 bg-netflix-red/20 rounded-full blur-3xl pointer-events-none" />

              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center space-x-3">
                  <img
                    src="./icons/icon-192.png"
                    alt="Cineflex 4K"
                    className="w-14 h-14 rounded-2xl border border-white/15 shadow-lg"
                  />
                  <div>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 mb-1">
                      <Sparkles className="w-3 h-3 mr-1" /> PWA OFICIAL 100% ADAPTATIVA
                    </span>
                    <h3 className="text-lg sm:text-xl font-black text-white">
                      Instalar Cineflex Max 4K
                    </h3>
                    <p className="text-xs text-gray-400">
                      Acceso directo a pantalla completa en tu Celular, Tablet o PC
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowPwaGuideModal(false)}
                  className="p-2 rounded-full bg-white/5 hover:bg-white/15 text-gray-400 hover:text-white transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-1.5">
                  <div className="font-black text-white flex items-center space-x-2">
                    <Smartphone className="w-4 h-4 text-netflix-red" />
                    <span>En iPhone / iPad (Safari):</span>
                  </div>
                  <p className="text-gray-300 leading-relaxed flex flex-wrap items-center gap-1">
                    1. Toca el botón <span className="inline-flex items-center px-2 py-0.5 rounded bg-white/10 text-white font-bold"><Share className="w-3 h-3 mr-1 text-sky-400" /> Compartir</span> en la barra de Safari y selecciona <span className="inline-flex items-center px-2 py-0.5 rounded bg-white/10 text-white font-bold"><PlusSquare className="w-3 h-3 mr-1 text-emerald-400" /> Agregar a inicio</span>.
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-1.5">
                  <div className="font-black text-white flex items-center space-x-2">
                    <Smartphone className="w-4 h-4 text-emerald-400" />
                    <span>En Android (Chrome / Edge):</span>
                  </div>
                  <p className="text-gray-300 leading-relaxed">
                    Abre el menú de los tres puntos <span className="text-white font-bold">⋮</span> arriba a la derecha y elige <span className="text-emerald-300 font-bold">"Instalar aplicación"</span> o <span className="text-emerald-300 font-bold">"Agregar a la pantalla principal"</span>.
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-1.5">
                  <div className="font-black text-white flex items-center space-x-2">
                    <Monitor className="w-4 h-4 text-amber-400" />
                    <span>En Mac / Windows (Chrome, Edge o Safari):</span>
                  </div>
                  <p className="text-gray-300 leading-relaxed">
                    Haz clic en el icono de instalación <span className="text-white font-bold inline-flex items-center space-x-1"><Download className="w-3 h-3 text-netflix-red inline" /> [Instalar]</span> a la derecha de la barra de direcciones (o en Safari: <span className="text-white font-bold">Archivo → Agregar al Dock</span>).
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-white/10">
                <span className="text-[11px] text-emerald-400 font-bold flex items-center">
                  <ShieldCheck className="w-4 h-4 mr-1" /> Sin anuncios • Pantalla completa nativa
                </span>
                <button
                  onClick={() => setShowPwaGuideModal(false)}
                  className="px-5 py-2 rounded-full bg-white hover:bg-white/85 text-black font-semibold text-xs transition-colors"
                >
                  Entendido
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
