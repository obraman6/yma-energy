import React from 'react';
import { Home, ShoppingBag, Wrench, ShieldAlert, User, Cpu, PhoneCall } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuthStore } from '../../store/useAuthStore';
import { useCompanySettingsStore } from '../../store/useCompanySettingsStore';

interface BottomNavProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, setActiveTab }) => {
  const { t } = useLanguage();
  const { user } = useAuthStore();
  const { settings } = useCompanySettingsStore();
  const enableShopModule = settings.enableShopModule !== false;

  const isAdminUser =
    user &&
    (user.role === 'SUPER_ADMIN' ||
      user.role === 'STAFF_ADMIN' ||
      user.role === 'ADMIN' ||
      user.role === 'MANAGER');

  const tabs = [
    { id: 'home', label: t('navHome'), icon: Home },
    ...(enableShopModule
      ? [{ id: 'shop', label: t('navShop'), icon: ShoppingBag }]
      : [{ id: 'contact', label: t('navContact'), icon: PhoneCall }]),
    { id: 'services', label: t('navServices'), icon: Wrench },
    { id: 'repairs', label: t('navRepairs'), icon: ShieldAlert },
    {
      id: 'account',
      label: isAdminUser ? t('adminPanel') : t('navAccount'),
      icon: isAdminUser ? Cpu : User,
    },
  ];

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--yma-surface)]/95 backdrop-blur-md border-t border-[var(--yma-border-subtle)] transition-colors shadow-[0_-6px_24px_-12px_rgba(0,0,0,0.28)]">
      <div className="max-w-md mx-auto px-1 flex items-center justify-around h-[62px]">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 flex flex-col items-center justify-center py-1 transition-all relative ${
                isActive
                  ? 'text-[var(--yma-primary)]'
                  : 'text-[var(--yma-muted)] hover:text-[var(--yma-text-primary)]'
              }`}
              id={`tab-${tab.id}`}
            >
              <div
                className={`px-3 py-1 rounded-[12px] transition-colors ${
                  isActive ? 'bg-[var(--yma-primary)]/14' : ''
                }`}
              >
                <Icon className="w-[18px] h-[18px]" strokeWidth={isActive ? 2.4 : 1.9} />
              </div>
              <span
                className={`text-[10px] tracking-[0.2px] line-clamp-1 mt-0.5 ${
                  isActive ? 'font-heading font-bold' : 'font-medium'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
