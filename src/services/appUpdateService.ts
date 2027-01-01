import { z } from 'zod';
import { getPlatformKind, isNativePlatform } from '@/services/platform';
import { SemlyAppUpdate, type InstalledAppInfo } from '@/services/appUpdatePlugin';

/* ============================================================================
   SEMLY Custom Android APK Update Service
   - Validates remote `config.json` strictly with Zod before trusting any field.
   - Compares installed Android `versionCode` (authoritative) against manifest.
   - Caches last successful check with cooldown to avoid excessive requests.
   - Never blocks app startup if offline, timed out, or manifest is malformed.
   - Disabled automatically on Web / PWA builds.
   ============================================================================ */

export const DEFAULT_UPDATE_MANIFEST_URL =
  'https://raw.githubusercontent.com/MujahidKalanthar/semly/main/config.json';

export const UPDATE_CACHE_KEY = 'semly.appUpdate.cache.v1';
export const UPDATE_DISMISSED_KEY = 'semly.appUpdate.dismissed.v1';

/** Check automatically at most once every 6 hours unless forced by the user. */
export const UPDATE_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

/** Network timeout for fetching the remote manifest. */
export const UPDATE_REQUEST_TIMEOUT_MS = 8_000;

const semverRegex = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const sha256Regex = /^[a-f0-9]{64}$/i;

export const updateManifestSchema = z
  .object({
    latestVersion: z.string().trim().regex(semverRegex, 'Must be a valid semver version (e.g. 1.1.0)'),
    versionCode: z.number().int().positive('versionCode must be a positive integer'),
    minimumSupportedVersionCode: z.number().int().positive().optional().default(1),
    downloadUrl: z
      .string()
      .trim()
      .url('downloadUrl must be a valid URL')
      .refine((val) => {
        try {
          const parsed = new URL(val);
          return parsed.protocol === 'https:';
        } catch {
          return false;
        }
      }, 'downloadUrl must use HTTPS'),
    sha256: z
      .string()
      .trim()
      .regex(sha256Regex, 'sha256 must be a valid 64-character hexadecimal digest')
      .transform((val) => val.toLowerCase()),
    releaseNotes: z
      .array(z.string().trim().min(1))
      .max(12)
      .optional()
      .default([]),
    mandatory: z.boolean().optional().default(false),
  })
  .refine((data) => data.minimumSupportedVersionCode <= data.versionCode, {
    message: 'minimumSupportedVersionCode cannot exceed versionCode',
    path: ['minimumSupportedVersionCode'],
  });

export type UpdateManifest = z.infer<typeof updateManifestSchema>;

export type UpdateAvailability =
  | { status: 'unsupported'; reason: 'web_or_non_android' }
  | { status: 'offline'; installed: InstalledAppInfo }
  | { status: 'up_to_date'; installed: InstalledAppInfo; manifest: UpdateManifest; checkedAt: number }
  | {
      status: 'update_available';
      installed: InstalledAppInfo;
      manifest: UpdateManifest;
      mandatory: boolean;
      dismissed: boolean;
      checkedAt: number;
    }
  | { status: 'error'; message: string; installed: InstalledAppInfo };

export interface UpdateCacheEntry {
  checkedAt: number;
  manifest: UpdateManifest;
}

export function getUpdateManifestUrl(): string {
  const configured = (import.meta.env.VITE_UPDATE_MANIFEST_URL as string | undefined)?.trim();
  return configured && configured.startsWith('https://') ? configured : DEFAULT_UPDATE_MANIFEST_URL;
}

export function isAndroidAppUpdateSupported(): boolean {
  return isNativePlatform() && getPlatformKind() === 'android';
}

export function validateUpdateManifest(
  raw: unknown
): { ok: true; manifest: UpdateManifest } | { ok: false; error: string } {
  const parsed = updateManifestSchema.safeParse(raw);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    const field = firstIssue?.path?.length ? `${firstIssue.path.join('.')}: ` : '';
    return {
      ok: false,
      error: `Invalid update manifest (${field}${firstIssue?.message ?? 'schema mismatch'}).`,
    };
  }
  return { ok: true, manifest: parsed.data };
}

export function readUpdateCache(storage: Storage | null = safeLocalStorage()): UpdateCacheEntry | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(UPDATE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { checkedAt?: unknown; manifest?: unknown };
    if (typeof parsed.checkedAt !== 'number' || !Number.isFinite(parsed.checkedAt)) {
      return null;
    }
    const validated = validateUpdateManifest(parsed.manifest);
    if (!validated.ok) return null;
    return { checkedAt: parsed.checkedAt, manifest: validated.manifest };
  } catch {
    return null;
  }
}

export function writeUpdateCache(
  entry: UpdateCacheEntry,
  storage: Storage | null = safeLocalStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(UPDATE_CACHE_KEY, JSON.stringify(entry));
  } catch {
    // Ignore storage quota errors
  }
}

export function getDismissedVersionCode(storage: Storage | null = safeLocalStorage()): number | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(UPDATE_DISMISSED_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function setDismissedVersionCode(
  versionCode: number,
  storage: Storage | null = safeLocalStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(UPDATE_DISMISSED_KEY, String(versionCode));
  } catch {
    // Ignore storage quota errors
  }
}

export function evaluateUpdateStatus(
  installed: InstalledAppInfo,
  manifest: UpdateManifest,
  checkedAt: number,
  dismissedVersionCode: number | null = getDismissedVersionCode()
): UpdateAvailability {
  if (installed.versionCode >= manifest.versionCode) {
    return { status: 'up_to_date', installed, manifest, checkedAt };
  }

  const mandatory =
    manifest.mandatory || installed.versionCode < manifest.minimumSupportedVersionCode;
  const dismissed = !mandatory && dismissedVersionCode === manifest.versionCode;

  return {
    status: 'update_available',
    installed,
    manifest,
    mandatory,
    dismissed,
    checkedAt,
  };
}

export interface CheckForUpdateOptions {
  force?: boolean;
  manifestUrl?: string;
  fetchImpl?: typeof fetch;
  getInstalledAppInfo?: () => Promise<InstalledAppInfo>;
  storage?: Storage | null;
  now?: () => number;
  timeoutMs?: number;
  isSupported?: () => boolean;
  isOnline?: () => boolean;
}

/**
 * Checks whether a newer SEMLY Android APK release is available.
 * Safe to call on startup and foreground resume; respects cooldown and never throws.
 */
export async function checkForAppUpdate(
  options: CheckForUpdateOptions = {}
): Promise<UpdateAvailability> {
  const isSupported = options.isSupported ?? isAndroidAppUpdateSupported;
  if (!isSupported()) {
    return { status: 'unsupported', reason: 'web_or_non_android' };
  }

  const getInstalledAppInfo =
    options.getInstalledAppInfo ?? (() => SemlyAppUpdate.getAppInfo());
  const storage = options.storage !== undefined ? options.storage : safeLocalStorage();
  const now = options.now ?? (() => Date.now());
  const isOnline =
    options.isOnline ?? (() => (typeof navigator === 'undefined' ? true : navigator.onLine));

  let installed: InstalledAppInfo;
  try {
    installed = await getInstalledAppInfo();
  } catch (err) {
    return {
      status: 'error',
      message: err instanceof Error ? err.message : 'Unable to read installed app version.',
      installed: { versionCode: 0, versionName: 'unknown', packageName: 'com.semly.app' },
    };
  }

  const cached = readUpdateCache(storage);
  const currentTime = now();

  // Serve cached manifest within cooldown interval unless user explicitly forced refresh
  if (
    !options.force &&
    cached &&
    currentTime - cached.checkedAt >= 0 &&
    currentTime - cached.checkedAt < UPDATE_CHECK_INTERVAL_MS
  ) {
    return evaluateUpdateStatus(
      installed,
      cached.manifest,
      cached.checkedAt,
      getDismissedVersionCode(storage)
    );
  }

  if (!isOnline()) {
    if (cached) {
      return evaluateUpdateStatus(
        installed,
        cached.manifest,
        cached.checkedAt,
        getDismissedVersionCode(storage)
      );
    }
    return { status: 'offline', installed };
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const manifestUrl = options.manifestUrl ?? getUpdateManifestUrl();
  const timeoutMs = options.timeoutMs ?? UPDATE_REQUEST_TIMEOUT_MS;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(manifestUrl, {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        status: 'error',
        message: `Update check failed (HTTP ${response.status}).`,
        installed,
      };
    }

    let rawJson: unknown;
    try {
      rawJson = await response.json();
    } catch {
      return {
        status: 'error',
        message: 'Update manifest contained invalid JSON.',
        installed,
      };
    }

    const validated = validateUpdateManifest(rawJson);
    if (!validated.ok) {
      return {
        status: 'error',
        message: validated.error,
        installed,
      };
    }

    const entry: UpdateCacheEntry = { checkedAt: currentTime, manifest: validated.manifest };
    writeUpdateCache(entry, storage);

    return evaluateUpdateStatus(
      installed,
      validated.manifest,
      currentTime,
      getDismissedVersionCode(storage)
    );
  } catch (err) {
    const isAbort =
      (err instanceof Error && err.name === 'AbortError') ||
      (typeof err === 'object' && err !== null && 'name' in err && err.name === 'AbortError');
    return {
      status: 'error',
      message: isAbort
        ? 'Update check timed out. Please try again later.'
        : 'Unable to reach update server.',
      installed,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function getInstalledAndroidAppInfo(): Promise<InstalledAppInfo | null> {
  if (!isAndroidAppUpdateSupported()) return null;
  try {
    return await SemlyAppUpdate.getAppInfo();
  } catch {
    return null;
  }
}

function safeLocalStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}
