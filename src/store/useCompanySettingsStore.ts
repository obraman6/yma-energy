import { create } from 'zustand';
import { db } from '../lib/firebase';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';

export interface CompanySettings {
  companyName: string;
  companyPhone: string;
  companyEmail: string;
  emergencyPhone: string;
  workingHours: string;
  hqAddress: string;
  socialLinks?: Record<string, string>;
  // Flat social URL fields from Firestore settings/company
  facebookUrl?: string;
  instagramUrl?: string;
  youtubeUrl?: string;
  tiktokUrl?: string;
  twitterUrl?: string;
  linkedinUrl?: string;
  whatsappUrl?: string;
  tutorialVideoUrl?: string;
  tutorialVideoTitle?: string;
  tutorialVideoDesc?: string;
  tutorialVideoAspectRatio?: 'auto' | '16:9' | '9:16' | '1:1';
  enableShopModule?: boolean;
}

export const defaultCompanySettings: CompanySettings = {
  companyName: 'YMA ENERGY GROUP',
  companyPhone: '',
  companyEmail: '',
  emergencyPhone: '',
  workingHours: '',
  hqAddress: '',
  socialLinks: {
    facebook: '',
    instagram: '',
    x: '',
    linkedin: '',
    youtube: '',
    tiktok: '',
    whatsapp: '',
    telegram: '',
    github: '',
  },
  facebookUrl: '',
  instagramUrl: '',
  youtubeUrl: '',
  tiktokUrl: '',
  twitterUrl: '',
  linkedinUrl: '',
  whatsappUrl: '',
  tutorialVideoUrl: '',
  tutorialVideoTitle: '',
  tutorialVideoDesc: '',
  tutorialVideoAspectRatio: 'auto',
  enableShopModule: true,
};

/**
 * Merges flat Firestore social URL fields (*Url) and nested socialLinks map
 * into a single normalized record keyed by platform id.
 */
export const mergeSocialLinks = (data: Partial<CompanySettings>): Record<string, string> => {
  const nested = data.socialLinks && typeof data.socialLinks === 'object' ? data.socialLinks : {};
  const pick = (flatVal?: string, nestedVal?: string, altNestedVal?: string) =>
    (flatVal || nestedVal || altNestedVal || '').trim();

  return {
    facebook: pick(data.facebookUrl, nested.facebook, nested.facebookUrl),
    instagram: pick(data.instagramUrl, nested.instagram, nested.instagramUrl),
    tiktok: pick(data.tiktokUrl, nested.tiktok, nested.tiktokUrl),
    youtube: pick(data.youtubeUrl, nested.youtube, nested.youtubeUrl),
    x: pick(data.twitterUrl, nested.x, nested.twitter || nested.twitterUrl),
    linkedin: pick(data.linkedinUrl, nested.linkedin, nested.linkedinUrl),
    whatsapp: pick(data.whatsappUrl, nested.whatsapp, nested.whatsappUrl),
    telegram: pick(undefined, nested.telegram),
    github: pick(undefined, nested.github),
  };
};

interface CompanySettingsState {
  settings: CompanySettings;
  isSynced: boolean;
  isLoading: boolean;

  initFirebaseSync: () => void;
  updateSettings: (newSettings: Partial<CompanySettings>) => Promise<void>;
}

const LOCAL_STORAGE_KEY = 'yma_company_settings_v5';

const loadCompanySettingsFromLocal = (): CompanySettings => {
  try {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === 'object') {
        const mergedSocials = mergeSocialLinks(parsed);
        return {
          ...defaultCompanySettings,
          ...parsed,
          socialLinks: mergedSocials,
        };
      }
    }
  } catch (e) {
    console.error('Error loading company settings from localStorage:', e);
  }
  return defaultCompanySettings;
};

const saveCompanySettingsToLocal = (settings: CompanySettings) => {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(settings));
  } catch (e) {
    console.error('Error saving company settings to localStorage:', e);
  }
};

export const useCompanySettingsStore = create<CompanySettingsState>((set, get) => ({
  settings: loadCompanySettingsFromLocal(),
  isSynced: false,
  isLoading: true,

  initFirebaseSync: () => {
    if (get().isSynced) return;
    set({ isSynced: true });

    const settingsDocRef = doc(db, 'settings', 'company');
    onSnapshot(
      settingsDocRef,
      (snapshot) => {
        if (snapshot.exists()) {
          const remoteData = snapshot.data() as Partial<CompanySettings>;
          const mergedSocials = mergeSocialLinks(remoteData);
          const merged: CompanySettings = {
            companyName:
              remoteData.companyName !== undefined
                ? remoteData.companyName
                : defaultCompanySettings.companyName,
            companyPhone: remoteData.companyPhone !== undefined ? remoteData.companyPhone : '',
            companyEmail: remoteData.companyEmail !== undefined ? remoteData.companyEmail : '',
            emergencyPhone: remoteData.emergencyPhone !== undefined ? remoteData.emergencyPhone : '',
            workingHours: remoteData.workingHours !== undefined ? remoteData.workingHours : '',
            hqAddress: remoteData.hqAddress !== undefined ? remoteData.hqAddress : '',
            socialLinks: mergedSocials,
            facebookUrl: mergedSocials.facebook,
            instagramUrl: mergedSocials.instagram,
            youtubeUrl: mergedSocials.youtube,
            tiktokUrl: mergedSocials.tiktok,
            twitterUrl: mergedSocials.x,
            linkedinUrl: mergedSocials.linkedin,
            whatsappUrl: mergedSocials.whatsapp,
            tutorialVideoUrl:
              remoteData.tutorialVideoUrl !== undefined ? remoteData.tutorialVideoUrl : '',
            tutorialVideoTitle:
              remoteData.tutorialVideoTitle !== undefined ? remoteData.tutorialVideoTitle : '',
            tutorialVideoDesc:
              remoteData.tutorialVideoDesc !== undefined ? remoteData.tutorialVideoDesc : '',
            tutorialVideoAspectRatio:
              remoteData.tutorialVideoAspectRatio !== undefined
                ? remoteData.tutorialVideoAspectRatio
                : defaultCompanySettings.tutorialVideoAspectRatio,
            enableShopModule:
              remoteData.enableShopModule !== undefined
                ? remoteData.enableShopModule
                : defaultCompanySettings.enableShopModule,
          };
          saveCompanySettingsToLocal(merged);
          set({ settings: merged, isLoading: false });
        } else {
          set({ isLoading: false });
        }
      },
      (err) => {
        console.error('Error listening to company settings:', err);
        set({ isLoading: false });
      }
    );
  },

  updateSettings: async (newSettings) => {
    const current = get().settings;
    const combinedRaw: Partial<CompanySettings> = {
      ...current,
      ...newSettings,
      socialLinks:
        newSettings.socialLinks !== undefined
          ? { ...(current.socialLinks || {}), ...newSettings.socialLinks }
          : current.socialLinks || {},
    };
    const mergedSocials = mergeSocialLinks(combinedRaw);
    const updated: CompanySettings = {
      ...current,
      ...newSettings,
      socialLinks: mergedSocials,
      facebookUrl: mergedSocials.facebook,
      instagramUrl: mergedSocials.instagram,
      youtubeUrl: mergedSocials.youtube,
      tiktokUrl: mergedSocials.tiktok,
      twitterUrl: mergedSocials.x,
      linkedinUrl: mergedSocials.linkedin,
      whatsappUrl: mergedSocials.whatsapp,
    };
    saveCompanySettingsToLocal(updated);
    set({ settings: updated });

    try {
      const settingsDocRef = doc(db, 'settings', 'company');
      const cleanDoc = JSON.parse(JSON.stringify(updated));
      await setDoc(settingsDocRef, cleanDoc, { merge: true });
    } catch (err) {
      console.error('Error updating company settings in Firestore:', err);
      throw err;
    }
  },
}));

// Auto-initialize Firebase sync
useCompanySettingsStore.getState().initFirebaseSync();
