/**
 * localStorage can throw (private mode, blocked cookies).
 * The game must keep working without it, so failures are ignored on purpose.
 */
export function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Not critical: the value just will not be remembered.
  }
}
