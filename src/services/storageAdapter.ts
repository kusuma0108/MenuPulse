import { MenuPulseState } from '../types/menuPulse';

const STORAGE_KEY = 'menupulse_state_v2';
const CHANNEL_NAME = 'menupulse_sync_channel';

export const storageAdapter = {
  load(fallback: MenuPulseState): MenuPulseState {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw) as MenuPulseState;
      if (!parsed || !Array.isArray(parsed.dishes) || !parsed.restaurant) {
        return fallback;
      }
      return parsed;
    } catch {
      return fallback;
    }
  },

  save(state: MenuPulseState): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors in restricted environments
    }
  },

  reset(fallback: MenuPulseState): MenuPulseState {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fallback));
    } catch {
      // Ignore
    }
    return fallback;
  },

  subscribe(onExternalUpdate: (state: MenuPulseState) => void): () => void {
    let channel: BroadcastChannel | null = null;
    try {
      if ('BroadcastChannel' in window) {
        channel = new BroadcastChannel(CHANNEL_NAME);
        channel.onmessage = (event) => {
          if (event.data && event.data.type === 'STATE_SYNC') {
            onExternalUpdate(event.data.payload as MenuPulseState);
          }
        };
      }
    } catch {
      channel = null;
    }

    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          onExternalUpdate(JSON.parse(e.newValue) as MenuPulseState);
        } catch {
          // Ignore invalid JSON
        }
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
      channel?.close();
    };
  },

  broadcast(state: MenuPulseState): void {
    try {
      if ('BroadcastChannel' in window) {
        const channel = new BroadcastChannel(CHANNEL_NAME);
        channel.postMessage({ type: 'STATE_SYNC', payload: state });
        channel.close();
      }
    } catch {
      // Ignore
    }
  },
};
