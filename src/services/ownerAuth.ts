import { StaffUser } from '../types/menuPulse';

const TOKEN_KEY = 'menupulse_auth_token';
const USER_KEY = 'menupulse_auth_user';

export const DEMO_STAFF_ACCOUNTS = [
  { role: 'owner', label: 'Owner', email: 'owner@thegreentable.in', passcode: '2026' },
  { role: 'manager', label: 'Manager', email: 'manager@thegreentable.in', passcode: '2026' },
  { role: 'cashier', label: 'Cashier (POS)', email: 'cashier@thegreentable.in', passcode: '2026' },
  { role: 'kitchen', label: 'Kitchen Staff', email: 'kitchen@thegreentable.in', passcode: '2026' },
] as const;

export const DEMO_OWNER_EMAIL = 'owner@thegreentable.in';
export const DEMO_OWNER_PASSCODE = '2026';

export const ownerAuth = {
  getToken(): string | null {
    try {
      return window.sessionStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },

  getUser(): StaffUser | null {
    try {
      const raw = window.sessionStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as StaffUser) : null;
    } catch {
      return null;
    }
  },

  isAuthenticated(): boolean {
    return Boolean(this.getToken() && this.getUser());
  },

  async login(
    email: string,
    passcode: string
  ): Promise<{ ok: boolean; user?: StaffUser; error?: string }> {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, passcode }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.error || 'Authentication failed' };
      }
      window.sessionStorage.setItem(TOKEN_KEY, data.token);
      window.sessionStorage.setItem(USER_KEY, JSON.stringify(data.user));
      return { ok: true, user: data.user as StaffUser };
    } catch {
      return {
        ok: false,
        error: 'Unable to reach MenuPulse server. Ensure backend is running.',
      };
    }
  },

  logout(): void {
    try {
      window.sessionStorage.removeItem(TOKEN_KEY);
      window.sessionStorage.removeItem(USER_KEY);
    } catch {
      // Ignore
    }
  },
};
