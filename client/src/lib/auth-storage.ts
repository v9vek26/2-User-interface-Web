import { clearChatUnlock } from './chat-unlock';

const AUTH_TOKEN_KEY = 'anvivv_token';

// Keep the access token in sessionStorage so two accounts can be open in
// separate browser windows without one window replacing the other window's
// authenticated session. sessionStorage survives refreshes but is isolated
// per tab/window and is cleared when that browsing session closes.
export function readAuthToken(): string | null {
  return sessionStorage.getItem(AUTH_TOKEN_KEY);
}

export function writeAuthToken(token: string): void {
  sessionStorage.setItem(AUTH_TOKEN_KEY, token);
  // Remove the pre-V2.3 shared storage location if an older build left one
  // behind. Do not migrate it: copying a shared token could log the wrong
  // account into this window.
  localStorage.removeItem(AUTH_TOKEN_KEY);
}

export function clearAuthToken(): void {
  clearChatUnlock();
  sessionStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(AUTH_TOKEN_KEY);
}
