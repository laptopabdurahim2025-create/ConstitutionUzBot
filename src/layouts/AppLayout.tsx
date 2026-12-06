import React, { useEffect } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { BrandLogo } from '@/components/BrandLogo';
import { AppIcon, IconButton, ToastContainer, type IconName } from '@/components/ui';
import { useAppStore } from '@/stores/appStore';
import { getTranslations } from '@/locales';
import { getWebApp, hapticSelection, isTelegramWebViewWithoutInitData } from '@/services/telegram';

export const NavigationBar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { preferences, resolvedTheme, unreadNotifications, updatePreferences, isTelegram } = useAppStore();
  const t = getTranslations(preferences.uiLanguage);

  const isRoot = location.pathname === '/';

  const cycleLanguage = () => {
    hapticSelection();
    const order = ['uz', 'ru', 'en'] as const;
    const next = order[(order.indexOf(preferences.uiLanguage) + 1) % order.length];
    updatePreferences({ uiLanguage: next, readingLanguage: next });
  };

  const toggleTheme = () => {
    hapticSelection();
    updatePreferences({ theme: resolvedTheme === 'dark' ? 'light' : 'dark' });
  };

  return (
    <header className="sticky top-0 z-[30] bg-[var(--bg-surface)]/92 backdrop-blur-md border-b border-[var(--border-subtle)]">
      {!isTelegram && (
        <div className="bg-[#102A43] text-[#F8FAFC] text-[11px] px-3 py-1.5 text-center border-b border-[#D4AF62]/30">
          {isTelegramWebViewWithoutInitData()
            ? 'Telegram menyusini yangilash uchun botda /start bosing va inline «📱 Mini Appni ochish» tugmasidan foydalaning.'
            : t.common.previewBanner}
        </div>
      )}
      <div className="max-w-3xl mx-auto px-3 sm:px-4 h-14 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {!isRoot && (
            <IconButton
              icon="ArrowLeft"
              label={t.common.back}
              variant="ghost"
              size="sm"
              onClick={() => navigate(-1)}
            />
          )}
          <button type="button" onClick={() => navigate('/')} className="cursor-pointer focus:outline-none">
            <BrandLogo variant="horizontal" size="sm" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={cycleLanguage}
            aria-label={t.settings.uiLanguage}
            className="h-8 px-2.5 rounded-lg bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer hover:opacity-90"
          >
            <AppIcon name="Languages" size="xs" />
            <span>{preferences.uiLanguage.toUpperCase()}</span>
          </button>

          <IconButton
            icon={resolvedTheme === 'dark' ? 'Sun' : 'Moon'}
            label={t.settings.theme}
            size="sm"
            onClick={toggleTheme}
          />

          <div className="relative">
            <IconButton
              icon="Bell"
              label={t.profile.notifications}
              size="sm"
              onClick={() => navigate('/notifications')}
            />
            {unreadNotifications > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#2563EB] text-white text-[10px] font-bold flex items-center justify-center">
                {unreadNotifications > 9 ? '9+' : unreadNotifications}
              </span>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

export const AppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { preferences, admin } = useAppStore();
  const t = getTranslations(preferences.uiLanguage);

  // Sync Telegram native BackButton with route depth
  useEffect(() => {
    const wa = getWebApp();
    if (!wa?.BackButton) return;
    const isTopTab = ['/', '/constitution', '/search', '/quiz', '/profile'].includes(location.pathname);
    const onBack = () => navigate(-1);

    if (isTopTab) {
      wa.BackButton.hide();
    } else {
      wa.BackButton.show();
      wa.BackButton.onClick(onBack);
    }
    return () => {
      try {
        wa.BackButton.offClick(onBack);
      } catch {
        // noop
      }
    };
  }, [location.pathname, navigate]);

  const navItems: Array<{ to: string; label: string; icon: IconName }> = [
    { to: '/', label: t.nav.home, icon: 'Home' },
    { to: '/constitution', label: t.nav.constitution, icon: 'BookOpen' },
    { to: '/search', label: t.nav.search, icon: 'Search' },
    { to: '/quiz', label: t.nav.quiz, icon: 'Brain' },
    { to: '/profile', label: t.nav.profile, icon: 'User' },
  ];

  if (admin) {
    navItems.push({ to: '/admin', label: t.nav.admin, icon: 'Shield' });
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <NavigationBar />

      <main className="flex-1 w-full max-w-3xl mx-auto px-3 sm:px-4 pt-4 pb-24">
        {children}
      </main>

      <nav
        aria-label="Primary navigation"
        className="fixed bottom-0 inset-x-0 z-[30] bg-[var(--bg-surface)]/95 backdrop-blur-md border-t border-[var(--border-subtle)] safe-bottom"
      >
        <div className="max-w-3xl mx-auto flex items-center justify-around px-1 pt-1.5 pb-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={() => hapticSelection()}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 py-1 px-2 rounded-xl min-w-[54px] transition-colors ${
                  isActive
                    ? 'text-[#2563EB] dark:text-[#60A5FA]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <AppIcon name={item.icon} size="nav" strokeWidth={isActive ? 2.2 : 1.75} />
                  <span className="text-[11px] font-medium leading-tight truncate max-w-[68px]">{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>

      <ToastContainer />
    </div>
  );
};
