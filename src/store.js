// Reads saved data without ever mistaking a failed read for "nothing saved".
// A missing key is null. A failed read or damaged data throws, so callers leave what is stored alone.
import AsyncStorage from '@react-native-async-storage/async-storage';

export class StoreError extends Error {
  constructor(key, damaged, cause) {
    super(damaged ? 'The saved data is damaged.' : 'The saved data could not be read.');
    this.name = 'StoreError'; this.key = key; this.damaged = damaged; this.cause = cause;
  }
}

export async function readSaved(key, valid = v => typeof v === 'object' && !Array.isArray(v)) {
  let raw;
  try { raw = await AsyncStorage.getItem(key); } catch (e) { throw new StoreError(key, false, e); }
  if (raw == null) return null;
  let value;
  try { value = JSON.parse(raw); } catch (e) { throw new StoreError(key, true, e); }
  if (value === null) return null;
  if (!valid(value)) throw new StoreError(key, true);
  return value;
}

// Moves damaged data aside, so the app can start again without destroying it.
export async function setAside(key) {
  const raw = await AsyncStorage.getItem(key);
  if (raw != null) await AsyncStorage.setItem(`${key}/damaged`, raw);
  await AsyncStorage.removeItem(key);
}
