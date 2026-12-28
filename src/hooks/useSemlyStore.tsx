import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { getStorageAdapter } from '@/database';
import {
  DEFAULT_USER_PREFERENCES,
  ensureCleanInitialProfile,
  resetToDemoData,
} from '@/database/seed';
import type { SemlyStorageAdapter } from '@/database/storage';
import { activeVersionForDate } from '@/domain/attendanceEngine';
import type { ContextualTipId } from '@/utils/academicOptions';
import { todayDateKey } from '@/utils/date';
import {
  isNativePlatform,
  requestPersistentWebStorage,
  type WebStorageDiagnostics,
} from '@/services/platform';
import { SemlyService } from '@/services/semlyService';
import type { ExtractedMealDraft, ExtractedSessionDraft } from '@/services/aiValidation';
import {
  getNotificationPermissionStatus,
  requestNotificationPermission,
  sendTestNotification,
  syncLocalNotifications,
  type NotificationPermissionState,
} from '@/services/notificationService';
import { getSupabaseClient, isSupabaseConfigured } from '@/services/supabaseClient';
import {
  getLastSyncAt,
  getStoredConflicts,
  resolveSyncConflict,
  runCloudSync,
} from '@/services/syncService';
import type {
  AcademicCalendarEvent,
  AcademicSubject,
  AttendanceRecord,
  AttendanceStatus,
  DocumentModule,
  FoodItem,
  FoodPreference,
  LocalDocumentMetadata,
  MessMeal,
  StudentProfile,
  SyncConflict,
  SyncOperation,
  ThemeMode,
  TimetableEntry,
  TimetableVersion,
  UserPreferences,
} from '@/types/semly';

export interface SemlyState {
  isReady: boolean;
  error: string | null;
  isOnline: boolean;
  supabaseConfigured: boolean;
  authUser: User | null;
  authLoading: boolean;
  isSyncing: boolean;
  lastSyncAt: number | null;
  syncError: string | null;
  syncConflicts: SyncConflict[];
  storageBackend: string;
  storageDiagnostics: WebStorageDiagnostics | null;
  notificationPermission: NotificationPermissionState;
  notificationStatusNote: string;
  dismissedTips: string[];
  profile: StudentProfile | null;
  preferences: UserPreferences;
  subjects: AcademicSubject[];
  timetableVersions: TimetableVersion[];
  timetableEntries: TimetableEntry[];
  attendanceRecords: AttendanceRecord[];
  calendarEvents: AcademicCalendarEvent[];
  messMeals: MessMeal[];
  foodPreferences: FoodPreference[];
  documents: LocalDocumentMetadata[];
  syncOperations: SyncOperation[];
  toastMessage: string | null;
}

interface SemlyContextValue extends SemlyState {
  activeVersion: TimetableVersion | null;
  upcomingVersion: TimetableVersion | null;
  dismissTip: (tipId: ContextualTipId) => Promise<void>;
  resetTips: () => Promise<void>;
  dismissToast: () => void;
  showToast: (msg: string) => void;
  signInWithEmail: (email: string, password: string) => Promise<{ error?: string }>;
  signUpWithEmail: (email: string, password: string) => Promise<{ error?: string }>;
  sendPasswordReset: (email: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;
  resolveConflict: (conflict: SyncConflict, choice: 'local' | 'cloud') => Promise<void>;
  completeOnboarding: (profile: StudentProfile, prefs: UserPreferences) => Promise<void>;
  skipOnboarding: () => Promise<void>;
  updateProfile: (profile: StudentProfile) => Promise<void>;
  updatePreferences: (prefs: UserPreferences) => Promise<void>;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  saveSubject: (input: Omit<AcademicSubject, 'id' | 'updatedAt'> & { id?: string }) => Promise<void>;
  deleteSubject: (subjectId: string) => Promise<void>;
  saveTimetableEntry: (
    input: Omit<TimetableEntry, 'id' | 'updatedAt'> & { id?: string }
  ) => Promise<void>;
  deleteTimetableEntry: (entryId: string) => Promise<void>;
  createTimetableVersion: (
    label: string,
    effectiveFromDateKey: number,
    copyFromVersionId?: string
  ) => Promise<void>;
  reviseTimetableEntry: (
    entryId: string,
    effectiveFromDateKey: number,
    changes: Omit<TimetableEntry, 'id' | 'updatedAt' | 'timetableVersionId'>
  ) => Promise<void>;
  recordAttendance: (params: {
    sessionId: string;
    subjectId: string;
    dateKey: number;
    status: AttendanceStatus;
    physicallyAttended: boolean;
    attendanceTaken: boolean;
    credited: boolean;
    weight?: number;
    attendanceCategory?: AttendanceRecord['attendanceCategory'];
    notes?: string;
  }) => Promise<void>;
  saveCalendarEvent: (
    input: Omit<AcademicCalendarEvent, 'id' | 'updatedAt'> & { id?: string }
  ) => Promise<void>;
  deleteCalendarEvent: (eventId: string) => Promise<void>;
  updateMessMeal: (meal: MessMeal) => Promise<void>;
  addDishToMessMeal: (meal: MessMeal, dish: FoodItem) => Promise<void>;
  removeDishFromMessMeal: (meal: MessMeal, dishName: string) => Promise<void>;
  toggleFavouriteDish: (dishName: string) => Promise<void>;
  setFoodAlertEnabled: (pref: FoodPreference, enabled: boolean) => Promise<void>;
  requestNotifications: () => Promise<void>;
  sendTestAlert: () => Promise<void>;
  uploadLocalDocument: (file: File, module: DocumentModule) => Promise<LocalDocumentMetadata | null>;
  getDocumentBlob: (docId: string) => Promise<Blob | null>;
  getDocumentBlobUrl: (docId: string) => Promise<string | null>;
  deleteLocalDocument: (docId: string) => Promise<void>;
  confirmExtractedTimetable: (params: {
    versionLabel: string;
    effectiveFromDateKey: number;
    sourceDocumentId: string;
    drafts: ExtractedSessionDraft[];
  }) => Promise<void>;
  confirmExtractedMessMenu: (params: {
    sourceDocumentId: string;
    drafts: ExtractedMealDraft[];
  }) => Promise<void>;
  exportAllJson: () => Promise<string>;
  resetDemoDataset: () => Promise<void>;
}

const SemlyContext = createContext<SemlyContextValue | null>(null);

export function SemlyProvider({ children }: { children: React.ReactNode }) {
  const [storage, setStorage] = useState<SemlyStorageAdapter | null>(null);
  const [service, setService] = useState<SemlyService | null>(null);

  const [state, setState] = useState<SemlyState>({
    isReady: false,
    error: null,
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    supabaseConfigured: isSupabaseConfigured(),
    authUser: null,
    authLoading: isSupabaseConfigured(),
    isSyncing: false,
    lastSyncAt: null,
    syncError: null,
    syncConflicts: [],
    storageBackend: 'Initializing...',
    storageDiagnostics: null,
    notificationPermission: 'prompt',
    notificationStatusNote: '',
    dismissedTips: [],
    profile: null,
    preferences: DEFAULT_USER_PREFERENCES,
    subjects: [],
    timetableVersions: [],
    timetableEntries: [],
    attendanceRecords: [],
    calendarEvents: [],
    messMeals: [],
    foodPreferences: [],
    documents: [],
    syncOperations: [],
    toastMessage: null,
  });

  const refreshFromStorage = useCallback(async (adapter: SemlyStorageAdapter) => {
    const [
      profile,
      preferences,
      subjects,
      timetableVersions,
      timetableEntries,
      attendanceRecords,
      calendarEvents,
      messMeals,
      foodPreferences,
      documents,
      syncOperations,
      lastSyncAt,
      syncConflicts,
      rawDismissedTips,
    ] = await Promise.all([
      adapter.getStudentProfile(),
      adapter.getUserPreferences(),
      adapter.listSubjects(),
      adapter.listTimetableVersions(),
      adapter.listTimetableEntries(),
      adapter.listAttendanceRecords(),
      adapter.listCalendarEvents(),
      adapter.listMessMeals(),
      adapter.listFoodPreferences(),
      adapter.listDocumentMetadata(),
      adapter.listSyncOperations(),
      getLastSyncAt(adapter),
      getStoredConflicts(adapter),
      adapter.getMeta('semly_dismissed_tips_v1'),
    ]);

    let dismissedTips: string[] = [];
    if (rawDismissedTips) {
      try {
        const parsed = JSON.parse(rawDismissedTips);
        if (Array.isArray(parsed)) dismissedTips = parsed.map(String);
      } catch {
        dismissedTips = [];
      }
    }

    setState((prev) => ({
      ...prev,
      isReady: true,
      error: null,
      storageBackend: adapter.backendName,
      dismissedTips,
      profile,
      preferences: preferences ?? DEFAULT_USER_PREFERENCES,
      subjects,
      timetableVersions,
      timetableEntries,
      attendanceRecords,
      calendarEvents,
      messMeals,
      foodPreferences,
      documents,
      syncOperations,
      lastSyncAt,
      syncConflicts,
    }));
  }, []);

  const performSync = useCallback(
    async (adapter: SemlyStorageAdapter, user: User | null) => {
      const supabase = getSupabaseClient();
      if (!supabase || !user || !navigator.onLine) return;

      setState((prev) => ({ ...prev, isSyncing: true, syncError: null }));
      try {
        const res = await runCloudSync(supabase, adapter, user.id);
        await refreshFromStorage(adapter);
        setState((prev) => ({
          ...prev,
          isSyncing: false,
          syncError: res.error ?? null,
          lastSyncAt: res.lastSyncedAt || prev.lastSyncAt,
          syncConflicts: res.conflicts,
        }));
      } catch (err) {
        setState((prev) => ({
          ...prev,
          isSyncing: false,
          syncError: err instanceof Error ? err.message : 'Synchronisation failed.',
        }));
      }
    },
    [refreshFromStorage]
  );

  useEffect(() => {
    let mounted = true;
    let activeAdapter: SemlyStorageAdapter | null = null;

    (async () => {
      try {
        const adapter = await getStorageAdapter();
        activeAdapter = adapter;
        await ensureCleanInitialProfile(adapter);
        const diagnostics = isNativePlatform() ? null : await requestPersistentWebStorage();
        if (!mounted) return;
        setStorage(adapter);
        setService(new SemlyService(adapter));
        setState((prev) => ({ ...prev, storageDiagnostics: diagnostics }));
        await refreshFromStorage(adapter);

        const supabase = getSupabaseClient();
        if (supabase) {
          const {
            data: { session },
          } = await supabase.auth.getSession();
          if (mounted) {
            const user = session?.user ?? null;
            setState((prev) => ({ ...prev, authUser: user, authLoading: false }));
            if (user) {
              void performSync(adapter, user);
            }
          }
        }
      } catch (err) {
        if (!mounted) return;
        setState((prev) => ({
          ...prev,
          isReady: true,
          authLoading: false,
          error: err instanceof Error ? err.message : 'Failed to initialize local storage.',
        }));
      }
    })();

    const supabase = getSupabaseClient();
    const { data: authSub } = supabase
      ? supabase.auth.onAuthStateChange((_event, session) => {
          const user = session?.user ?? null;
          setState((prev) => ({ ...prev, authUser: user, authLoading: false }));
          if (user && activeAdapter) {
            void performSync(activeAdapter, user);
          }
        })
      : { data: { subscription: null } };

    const onOnline = () => {
      setState((prev) => ({ ...prev, isOnline: true }));
      if (activeAdapter && supabase) {
        void supabase.auth.getSession().then(({ data }) => {
          if (data.session?.user && activeAdapter) {
            void performSync(activeAdapter, data.session.user);
          }
        });
      }
    };
    const onOffline = () => setState((prev) => ({ ...prev, isOnline: false }));
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      mounted = false;
      authSub.subscription?.unsubscribe();
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [refreshFromStorage, performSync]);

  // Apply theme mode to <html>
  useEffect(() => {
    const mode = state.preferences.themeMode;
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const apply = () => {
      const useDark = mode === 'dark' || (mode === 'system' && media.matches);
      root.classList.add('theme-switching');
      root.classList.toggle('dark', useDark);
      requestAnimationFrame(() => {
        root.classList.remove('theme-switching');
      });
    };
    apply();

    if (mode === 'system') {
      media.addEventListener('change', apply);
      return () => media.removeEventListener('change', apply);
    }
  }, [state.preferences.themeMode]);

  // Keep local notification schedules & permission state in sync with preferences and menus
  useEffect(() => {
    if (!state.isReady) return;
    let active = true;
    (async () => {
      const perm = await getNotificationPermissionStatus();
      const res = await syncLocalNotifications({
        preferences: state.preferences,
        subjects: state.subjects,
        timetableVersions: state.timetableVersions,
        timetableEntries: state.timetableEntries,
        attendanceRecords: state.attendanceRecords,
        messMeals: state.messMeals,
        foodPreferences: state.foodPreferences,
        calendarEvents: state.calendarEvents,
      });
      if (!active) return;
      setState((prev) => ({
        ...prev,
        notificationPermission: perm,
        notificationStatusNote: res.platformNote,
      }));
    })();
    return () => {
      active = false;
    };
  }, [state.isReady, state.preferences, state.messMeals, state.foodPreferences, state.calendarEvents]);

  const showToast = useCallback((msg: string) => {
    setState((prev) => ({ ...prev, toastMessage: msg }));
  }, []);

  const dismissToast = useCallback(() => {
    setState((prev) => ({ ...prev, toastMessage: null }));
  }, []);

  const withRefresh = useCallback(
    async <T,>(fn: (svc: SemlyService, adapter: SemlyStorageAdapter) => Promise<T>): Promise<T> => {
      if (!service || !storage) {
        throw new Error('Local storage is not ready yet.');
      }
      const res = await fn(service, storage);
      await refreshFromStorage(storage);
      return res;
    },
    [service, storage, refreshFromStorage]
  );

  const todayKey = todayDateKey();
  const activeVersion = activeVersionForDate(
    state.timetableVersions.filter((v) => v.effectiveFromDateKey <= todayKey),
    todayKey
  );
  const upcomingVersion =
    state.timetableVersions
      .filter((v) => v.effectiveFromDateKey > todayKey)
      .sort((a, b) => a.effectiveFromDateKey - b.effectiveFromDateKey)[0] ?? null;

  const value: SemlyContextValue = {
    ...state,
    activeVersion,
    upcomingVersion,
    dismissTip: async (tipId) => {
      if (!storage) return;
      const next = Array.from(new Set([...state.dismissedTips, tipId]));
      await storage.setMeta('semly_dismissed_tips_v1', JSON.stringify(next));
      setState((prev) => ({ ...prev, dismissedTips: next }));
    },
    resetTips: async () => {
      if (!storage) return;
      await storage.setMeta('semly_dismissed_tips_v1', '[]');
      setState((prev) => ({ ...prev, dismissedTips: [] }));
      showToast('Contextual tips will be shown again.');
    },
    dismissToast,
    showToast,
    signInWithEmail: async (email, password) => {
      const supabase = getSupabaseClient();
      if (!supabase) return { error: 'Supabase is not configured.' };
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return { error: error.message };
      showToast('Signed in successfully.');
      return {};
    },
    signUpWithEmail: async (email, password) => {
      const supabase = getSupabaseClient();
      if (!supabase) return { error: 'Supabase is not configured.' };
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
      });
      if (error) return { error: error.message };
      if (!data.session) {
        return {
          error:
            'Account created, but email confirmation is still enabled in Supabase Dashboard. Disable "Confirm email" under Authentication -> Providers -> Email.',
        };
      }
      showToast('Account created and signed in.');
      return {};
    },
    sendPasswordReset: async (email) => {
      const supabase = getSupabaseClient();
      if (!supabase) return { error: 'Supabase is not configured.' };
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin,
      });
      if (error) return { error: error.message };
      showToast('Password reset email sent.');
      return {};
    },
    signOut: async () => {
      const supabase = getSupabaseClient();
      if (!supabase) return;
      await supabase.auth.signOut();
      // Local data is intentionally preserved on logout so offline access remains intact.
      setState((prev) => ({ ...prev, authUser: null, syncError: null }));
      showToast('Signed out. Local data remains safely stored on this device.');
    },
    syncNow: async () => {
      if (!storage) return;
      if (!state.authUser) {
        showToast('Sign in to synchronise with Supabase.');
        return;
      }
      if (!state.isOnline) {
        showToast('You are offline. Changes are queued locally.');
        return;
      }
      await performSync(storage, state.authUser);
    },
    resolveConflict: async (conflict, choice) => {
      const supabase = getSupabaseClient();
      if (!supabase || !storage || !state.authUser) return;
      await resolveSyncConflict(supabase, storage, state.authUser.id, conflict, choice);
      await refreshFromStorage(storage);
      showToast(`Conflict resolved (${choice === 'local' ? 'kept local' : 'used cloud'}).`);
    },
    completeOnboarding: async (profile, prefs) => {
      await withRefresh(async (svc) => {
        await svc.updateProfile({ ...profile, onboardingCompleted: true });
        await svc.updatePreferences(prefs);
      });
      showToast('Profile saved locally.');
    },
    skipOnboarding: async () => {
      await withRefresh(async (svc) => {
        if (state.profile) {
          await svc.updateProfile({ ...state.profile, onboardingCompleted: true });
        }
      });
    },
    updateProfile: async (profile) => {
      await withRefresh((svc) => svc.updateProfile(profile));
      showToast('Profile updated locally.');
    },
    updatePreferences: async (prefs) => {
      await withRefresh((svc) => svc.updatePreferences(prefs));
      showToast('Preferences saved.');
    },
    setThemeMode: async (themeMode) => {
      await withRefresh((svc) => svc.updatePreferences({ ...state.preferences, themeMode }));
    },
    saveSubject: async (input) => {
      await withRefresh((svc) => svc.saveSubject(input));
      showToast(input.id ? 'Subject updated.' : 'Subject added.');
    },
    deleteSubject: async (subjectId) => {
      await withRefresh((svc) => svc.deleteSubject(subjectId));
      showToast('Subject removed.');
    },
    saveTimetableEntry: async (input) => {
      await withRefresh((svc) => svc.saveTimetableEntry(input));
      showToast(input.id ? 'Class updated.' : 'Class added to timetable.');
    },
    deleteTimetableEntry: async (entryId) => {
      await withRefresh((svc) => svc.deleteTimetableEntry(entryId));
      showToast('Class removed.');
    },
    createTimetableVersion: async (label, effectiveFromDateKey, copyFromVersionId) => {
      await withRefresh((svc) =>
        svc.createTimetableVersion(label, effectiveFromDateKey, copyFromVersionId)
      );
      showToast('New timetable version created.');
    },
    reviseTimetableEntry: async (entryId, effectiveFromDateKey, changes) => {
      await withRefresh((svc) => svc.reviseTimetableEntry(entryId, effectiveFromDateKey, changes));
      showToast('Class change saved in a new timetable version.');
    },
    recordAttendance: async (params) => {
      await withRefresh((svc) => svc.recordAttendance(params));
      showToast('Attendance saved locally.');
    },
    saveCalendarEvent: async (input) => {
      await withRefresh((svc) => svc.saveCalendarEvent(input));
      showToast('Calendar event saved.');
    },
    deleteCalendarEvent: async (eventId) => {
      await withRefresh((svc) => svc.deleteCalendarEvent(eventId));
      showToast('Calendar event removed.');
    },
    updateMessMeal: async (meal) => {
      await withRefresh((svc) => svc.updateMessMeal(meal));
      showToast('Meal updated.');
    },
    addDishToMessMeal: async (meal, dish) => {
      await withRefresh((svc) => svc.addDishToMessMeal(meal, dish));
      showToast(`Added ${dish.name}.`);
    },
    removeDishFromMessMeal: async (meal, dishName) => {
      await withRefresh((svc) => svc.removeDishFromMessMeal(meal, dishName));
      showToast(`Removed ${dishName}.`);
    },
    toggleFavouriteDish: async (dishName) => {
      await withRefresh((svc) => svc.toggleFavouriteDish(dishName));
    },
    setFoodAlertEnabled: async (pref, enabled) => {
      await withRefresh((svc) => svc.setFoodAlertEnabled(pref, enabled));
    },
    requestNotifications: async () => {
      const perm = await requestNotificationPermission();
      const res = await syncLocalNotifications({
        preferences: state.preferences,
        subjects: state.subjects,
        timetableVersions: state.timetableVersions,
        timetableEntries: state.timetableEntries,
        attendanceRecords: state.attendanceRecords,
        messMeals: state.messMeals,
        foodPreferences: state.foodPreferences,
        calendarEvents: state.calendarEvents,
      });
      setState((prev) => ({
        ...prev,
        notificationPermission: perm,
        notificationStatusNote: res.platformNote,
      }));
      showToast(
        perm === 'granted'
          ? 'Notifications enabled.'
          : 'Notification permission not granted.'
      );
    },
    sendTestAlert: async () => {
      const res = await sendTestNotification();
      showToast(res.message);
    },
    uploadLocalDocument: async (file, module) => {
      const meta = await withRefresh((svc) => svc.saveLocalDocument(file, module));
      showToast(`Saved ${meta.displayName} locally on device.`);
      return meta;
    },
    getDocumentBlob: async (docId) => {
      if (!storage) return null;
      return storage.getDocumentBlob(docId);
    },
    getDocumentBlobUrl: async (docId) => {
      if (!storage) return null;
      const blob = await storage.getDocumentBlob(docId);
      if (!blob) return null;
      return URL.createObjectURL(blob);
    },
    deleteLocalDocument: async (docId) => {
      await withRefresh((svc) => svc.deleteLocalDocument(docId));
      showToast('Document removed from device.');
    },
    confirmExtractedTimetable: async (params) => {
      await withRefresh((svc) =>
        svc.confirmExtractedTimetable({
          ...params,
          defaultThreshold: state.profile?.defaultThresholdPercent ?? 75,
        })
      );
      showToast('Personalised timetable activated. Historical attendance preserved.');
    },
    confirmExtractedMessMenu: async (params) => {
      await withRefresh((svc) => svc.confirmExtractedMessMenu(params));
      showToast('Weekly mess menu updated.');
    },
    exportAllJson: async () => {
      if (!service) return '{}';
      return service.exportAllLocalDataJson();
    },
    resetDemoDataset: async () => {
      if (!storage) return;
      await resetToDemoData(storage, true);
      await refreshFromStorage(storage);
      showToast('Demo dataset restored.');
    },
  };

  return <SemlyContext.Provider value={value}>{children}</SemlyContext.Provider>;
}

export function useSemlyStore(): SemlyContextValue {
  const ctx = useContext(SemlyContext);
  if (!ctx) {
    throw new Error('useSemlyStore must be used inside SemlyProvider');
  }
  return ctx;
}
