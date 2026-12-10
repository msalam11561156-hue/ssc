export const SYSTEM_RESET_PASSWORD_HASH_KEY = 'sheet_control_system_reset_admin_password';

export function hashSystemAdminPassword(plain: string): string {
  const input = `sc_admin_sys_reset_v1::${plain}`;
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `v1_${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

export function getSavedSystemAdminPasswordHash(): string {
  try {
    return localStorage.getItem(SYSTEM_RESET_PASSWORD_HASH_KEY) || '';
  } catch {
    return '';
  }
}

export function hasSystemAdminPassword(): boolean {
  return Boolean(getSavedSystemAdminPasswordHash());
}

export function saveSystemAdminPassword(plain: string): void {
  try {
    localStorage.setItem(SYSTEM_RESET_PASSWORD_HASH_KEY, hashSystemAdminPassword(plain));
  } catch {}
}

export function verifySystemAdminPassword(plain: string): boolean {
  const savedHash = getSavedSystemAdminPasswordHash();
  if (!savedHash || !plain.trim()) return false;
  return hashSystemAdminPassword(plain) === savedHash;
}

export interface SystemAdminPromptOptions {
  title?: string;
  description?: string;
  confirmLabel?: string;
}

export interface SystemAdminPromptRequest extends SystemAdminPromptOptions {
  id: number;
  resolve: (authorized: boolean) => void;
}

type PromptListener = (req: SystemAdminPromptRequest | null) => void;

const listeners = new Set<PromptListener>();
let activeRequest: SystemAdminPromptRequest | null = null;
let requestCounter = 0;

function notifyListeners() {
  listeners.forEach((listener) => listener(activeRequest));
}

export function subscribeSystemAdminPrompt(listener: PromptListener): () => void {
  listeners.add(listener);
  listener(activeRequest);
  return () => {
    listeners.delete(listener);
  };
}

export function settleActiveSystemAdminPrompt(authorized: boolean): void {
  if (!activeRequest) return;
  const current = activeRequest;
  activeRequest = null;
  notifyListeners();
  current.resolve(authorized);
}

export function requireSystemAdminPassword(
  options: SystemAdminPromptOptions = {}
): Promise<boolean> {
  if (activeRequest) {
    const prev = activeRequest;
    activeRequest = null;
    prev.resolve(false);
  }

  return new Promise<boolean>((resolve) => {
    requestCounter += 1;
    activeRequest = {
      id: requestCounter,
      title: options.title,
      description: options.description,
      confirmLabel: options.confirmLabel,
      resolve,
    };
    notifyListeners();
  });
}
