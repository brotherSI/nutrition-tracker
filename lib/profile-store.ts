import { isUserProfile, type SavedProfile, type UserProfile } from "./profile";
import { recalculateTargets } from "./targets";

// The one place the profile is stored. Today it's the browser's localStorage;
// to move it to a server, write another ProfileStorage (e.g. fetch calls to
// /api/profile) and assign it to `storage` below. Everything else, including
// the page, goes through the async functions at the bottom and won't change.

export interface ProfileStorage {
  /** The saved profile, or null if there is none. May hold anything; it's checked before use. */
  read(): Promise<unknown>;
  write(profile: UserProfile): Promise<void>;
  remove(): Promise<void>;
}

/** Versioned, so a future change to UserProfile can migrate old data instead of misreading it. */
const STORAGE_KEY = "nutrition-profile:v1";

export const localProfileStorage: ProfileStorage = {
  async read() {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw === null ? null : JSON.parse(raw);
  },
  async write(profile) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  },
  async remove() {
    localStorage.removeItem(STORAGE_KEY);
  },
};

let storage: ProfileStorage = localProfileStorage;

/** Swaps the storage backend (an API client later, or a fake in tests). */
export function setProfileStorage(next: ProfileStorage) {
  storage = next;
}

/**
 * Loads the saved profile and calculates its targets fresh, so they always
 * match today's maths and today's date. Returns null if nothing usable is saved.
 * A damaged or unreadable entry is ignored, never deleted.
 */
export async function loadProfile(): Promise<SavedProfile | null> {
  let data: unknown;
  try {
    data = await storage.read();
  } catch {
    return null;
  }
  if (!isUserProfile(data)) return null;
  return { profile: data, targets: recalculateTargets(data) };
}

/** Saves the profile and returns it with its targets. Throws if storage fails. */
export async function saveProfile(profile: UserProfile): Promise<SavedProfile> {
  const stamped: UserProfile = { ...profile, updatedAt: new Date().toISOString() };
  const targets = recalculateTargets(stamped);
  await storage.write(stamped);
  return { profile: stamped, targets };
}

/**
 * Records a new bodyweight and recalculates every target from it. Call this
 * wherever a weigh-in is logged. Throws if there's no saved profile.
 */
export async function updateWeight(weightKg: number): Promise<SavedProfile> {
  const saved = await loadProfile();
  if (!saved) throw new Error("No saved profile to update.");
  return saveProfile({ ...saved.profile, weightKg });
}

export async function clearProfile(): Promise<void> {
  await storage.remove();
}
