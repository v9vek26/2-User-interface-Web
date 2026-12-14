// Proof from the server that this tab entered the Chat Lock PIN.
const KEY = 'anvivv_chat_unlock';
export const CHAT_LOCKED_EVENT = 'anvivv:chat-locked';

export function readChatUnlock(): string | null {
  return sessionStorage.getItem(KEY);
}

export function writeChatUnlock(token: string): void {
  sessionStorage.setItem(KEY, token);
}

export function clearChatUnlock(): void {
  sessionStorage.removeItem(KEY);
}
