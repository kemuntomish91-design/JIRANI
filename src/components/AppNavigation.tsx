import React from 'react';
import { Home, ShoppingBag, MapPin, Wallet, User } from 'lucide-react';
import { ScreenId } from '../types';

interface AppNavigationProps {
  activeScreen: ScreenId;
  cartCount: number;
  userName?: string | null;
  onNavigate: (screen: ScreenId) => void;
}

const DESKTOP_LINKS: { id: ScreenId; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'soko', label: 'Soko' },
  { id: 'map', label: 'Map' },
  { id: 'mpesa', label: 'Wallet' },
];

const MOBILE_TABS: { id: ScreenId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'soko', label: 'Soko', icon: ShoppingBag },
  { id: 'map', label: 'Map', icon: MapPin },
  { id: 'mpesa', label: 'M-PESA', icon: Wallet },
  { id: 'signup', label: 'Account', icon: User },
];

export const AppNavigation: React.FC<AppNavigationProps> = ({
  activeScreen,
  cartCount,
  userName,
  onNavigate,
}) => {
  const isActive = (id: ScreenId) => {
    if (id === 'soko' && (activeScreen === 'soko' || activeScreen === 'cart' || activeScreen === 'track')) return true;
    if (id === 'signup' && (activeScreen === 'signup' || activeScreen === 'admin')) return true;
    return activeScreen === id;
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 lg:h-16 flex items-center justify-between gap-8">
          <button
            onClick={() => onNavigate('home')}
            className="text-xl font-extrabold tracking-tight text-[#0B1E2D] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Jirani
          </button>

          <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
            {DESKTOP_LINKS.map((link) => {
              const active = isActive(link.id);
              return (
                <button
                  key={link.id}
                  onClick={() => onNavigate(link.id)}
                  className={`min-h-[44px] text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer ${
                    active
                      ? 'text-[#0B1E2D] border-[#16A34A]'
                      : 'text-slate-600 border-transparent hover:text-[#0B1E2D]'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => onNavigate(cartCount > 0 ? 'cart' : 'signup')}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0B1E2D] hover:bg-slate-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {cartCount > 0 ? `Cart (${cartCount})` : userName ? userName.split(' ')[0] : 'Sign Up'}
            </button>
          </div>
        </div>
      </header>

      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-5 h-14">
          {MOBILE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = isActive(tab.id);
            return (
              <button
                key={tab.id}
                onClick={() => onNavigate(tab.id)}
                className={`flex flex-col items-center justify-center min-h-[44px] transition-colors whitespace-nowrap cursor-pointer ${
                  active ? 'text-[#16A34A] font-semibold' : 'text-slate-500 hover:text-[#0B1E2D]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] leading-tight mt-0.5">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
