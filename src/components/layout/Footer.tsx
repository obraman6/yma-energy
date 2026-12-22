import React, { useEffect } from 'react';
import { PhoneCall, Info } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useCompanySettingsStore, mergeSocialLinks } from '../../store/useCompanySettingsStore';
import { getActiveSocialPlatforms } from '../../config/socialLinks';

interface FooterProps {
  setActiveTab: (tab: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ setActiveTab }) => {
  const { language } = useLanguage();
  const { settings, initFirebaseSync: initSettingsSync } = useCompanySettingsStore();

  useEffect(() => {
    initSettingsSync();
  }, [initSettingsSync]);

  const mergedSocials = mergeSocialLinks(settings);
  const activeSocials = getActiveSocialPlatforms(mergedSocials);

  return (
    <footer className="max-w-[1440px] w-full mx-auto px-2.5 sm:px-4 lg:px-6 pb-20 lg:pb-6 mt-6">
      <div className="yma-card p-5 sm:p-6 space-y-5 shadow-sm">
        {/* Top Row: Official Brand Identity + Contact / About Us Buttons */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-3 text-left group w-fit"
          >
            <div className="w-10 h-10 flex items-center justify-center shrink-0">
              <img
                src="/logo.svg"
                alt="YMA ENERGY GROUP"
                className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = 'none';
                }}
              />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-heading font-black text-base tracking-[-0.3px] text-[var(--yma-text-primary)]">
                  YMA <span className="text-[var(--yma-primary)]">ENERGY</span>
                </span>
                <span className="yma-pill px-1.5 py-0.5 bg-[var(--yma-primary)]/15 text-[var(--yma-primary)] border border-[var(--yma-primary)]/35">
                  GROUP
                </span>
              </div>
              <p className="text-[11px] text-[var(--yma-muted)] mt-0.5">
                {language === 'sw'
                  ? 'Mifumo ya umeme wa jua na huduma za ufungaji.'
                  : 'Solar energy systems & certified engineering services.'}
              </p>
            </div>
          </button>

          {/* Contact & About Us Action Buttons */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setActiveTab('contact')}
              className="btn-yma-primary px-4 py-2 text-xs flex items-center gap-1.5"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>{language === 'sw' ? 'Contact' : 'Contact'}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('about')}
              className="font-heading px-4 py-2 rounded-[12px] border border-[var(--yma-border-strong)] bg-[var(--yma-input)] text-[var(--yma-text-primary)] hover:border-[var(--yma-primary)] font-bold text-xs flex items-center gap-1.5 transition-colors"
            >
              <Info className="w-3.5 h-3.5 text-[var(--yma-primary)]" />
              <span>{language === 'sw' ? 'About Us' : 'About Us'}</span>
            </button>
          </div>
        </div>

        {/* Social Media Icons pulling real URLs from Firestore settings/company */}
        {activeSocials.length > 0 && (
          <div className="pt-4 border-t border-[var(--yma-border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="micro-label text-[var(--yma-muted)]">
              {language === 'sw' ? 'Tufuate Mitandaoni' : 'Follow Us'}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {activeSocials.map((platform) => (
                <a
                  key={platform.id}
                  href={platform.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={platform.name}
                  title={platform.name}
                  className="group relative w-9 h-9 rounded-[12px] bg-[var(--yma-input)] border border-[var(--yma-border-subtle)] flex items-center justify-center text-[var(--yma-text-secondary)] hover:text-white hover:border-transparent transition-all duration-200 hover:scale-105 active:scale-95 overflow-hidden"
                >
                  <span
                    className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                    style={{ backgroundColor: platform.color }}
                  />
                  <svg
                    className="w-4 h-4 relative z-10"
                    fill="currentColor"
                    viewBox={platform.viewBox || '0 0 24 24'}
                  >
                    <path d={platform.path} />
                  </svg>
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Copyright Row */}
        <div className="pt-3 border-t border-[var(--yma-border-subtle)] flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[var(--yma-muted)]">
          <p className="font-medium">
            © {new Date().getFullYear()} {settings.companyName || 'YMA ENERGY GROUP'}.{' '}
            {language === 'sw' ? 'Haki zote zimehifadhiwa.' : 'All Rights Reserved.'}
          </p>
          {settings.companyPhone && (
            <a
              href={`tel:${settings.companyPhone.replace(/\s+/g, '')}`}
              className="stat-number text-xs font-bold text-[var(--yma-text-primary)] hover:text-[var(--yma-primary)] transition-colors"
            >
              {settings.companyPhone}
            </a>
          )}
        </div>
      </div>
    </footer>
  );
};
