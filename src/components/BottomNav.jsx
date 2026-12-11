import React from 'react';
import { Home, MapPin, User } from 'lucide-react';

/** Barra de navegación flotante estilo WhatsApp con efecto glassmorfismo. */
const BottomNav = ({ activeView, onNavigate, userPhoto, userName, language = 'es' }) => {
  const isEn = language === 'en';
  const navItems = [
    { id: 'profile', label: isEn ? 'Home' : 'Inicio', icon: Home },
    { id: 'map', label: isEn ? 'Map' : 'Mapa', icon: MapPin },
    { id: 'account', label: isEn ? 'Profile' : 'Perfil', icon: User, isProfile: true },
  ];

  return (
    <nav
      aria-label="Navegación principal"
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-md"
    >
      <div className="flex items-center justify-around px-2 py-2 rounded-full bg-slate-900/75 backdrop-blur-xl border border-white/20 shadow-[0_12px_35px_rgba(15,23,42,0.28)]">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`flex-1 flex flex-col items-center justify-center gap-1 py-2 px-3 rounded-full transition-all duration-200 ${
                isActive
                  ? 'bg-white/15 text-white shadow-inner scale-[1.02]'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              {item.isProfile ? (
                <div
                  className={`w-6 h-6 rounded-full overflow-hidden flex items-center justify-center border ${
                    isActive ? 'border-indigo-400 ring-2 ring-indigo-400/40' : 'border-white/40'
                  } bg-indigo-500/30`}
                >
                  {userPhoto ? (
                    <img
                      src={userPhoto}
                      alt={userName || 'Perfil'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User size={15} className="text-white" />
                  )}
                </div>
              ) : (
                <Icon size={22} strokeWidth={isActive ? 2.4 : 2} />
              )}
              <span className={`text-[11px] leading-none tracking-wide ${isActive ? 'font-bold' : 'font-medium'}`}>
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default BottomNav;
