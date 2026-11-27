import { Platform } from 'react-native';

// Téléphone réel : IP locale du PC. Émulateur Android : 10.0.2.2. Web : localhost
const IP_WIFI_PC = '10.195.150.92';

export const BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ||
  Platform.select({
    web: 'http://localhost:8000/api',
    android: `http://${IP_WIFI_PC}:8000/api`, // Remplacer par 'http://10.0.2.2:8000/api' en cas d'utilisation d'un émulateur
    default: `http://${IP_WIFI_PC}:8000/api`,
  });

// URL de base du serveur (sans /api) pour les fichiers uploadés
export const SERVER_URL =
  process.env.EXPO_PUBLIC_SERVER_URL ||
  Platform.select({
    web: 'http://localhost:8000',
    android: `http://${IP_WIFI_PC}:8000`,
    default: `http://${IP_WIFI_PC}:8000`,
  });

let activeUserId = 1;

export function setApiUserId(id) {
  activeUserId = Number(id) || 1;
}

async function request(path, options = {}) {
  const controller = new AbortController();
  const timeoutMs = options.timeout ?? 3000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${BASE_URL}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'X-User-Id': String(activeUserId),
        ...(options.headers || {}),
      },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) {
      let msg = 'Erreur réseau';
      try { msg = (await res.json()).message || msg; } catch {}
      throw new Error(msg);
    }
    return res.status === 204 ? null : res.json();
  } catch (err) {
    clearTimeout(timer);
    if (err.name === 'AbortError') {
      throw new Error('Délai d’attente dépassé (serveur inaccessible)');
    }
    throw err;
  }
}

export const api = {
  users: () => request('/users'),
  list: () => request('/tasks'),
  create: (data) => request('/tasks', { method: 'POST', body: JSON.stringify(data) }),
  update: (id, data) => request(`/tasks/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  remove: (id) => request(`/tasks/${id}`, { method: 'DELETE' }),
  addComment: (taskId, body) => request(`/tasks/${taskId}/comments`, { method: 'POST', body: JSON.stringify({ body }) }),
  notifications: () => request('/notifications'),
  markNotificationsRead: () => request('/notifications/read-all', { method: 'POST' }),

  /**
   * Uploade un fichier sur le serveur.
   * @param {string} uri     - URI locale du fichier (file:// ou blob:)
   * @param {string} name    - Nom du fichier
   * @param {string} mimeType
   * @returns {{ url, name, mimeType, size }}
   */
  uploadFile: async (uri, name, mimeType, base64Data = null) => {
    const uploadUrl = `${SERVER_URL}/api/upload`;
    const safeName = name || `fichier_${Date.now()}`;
    const safeType = mimeType || 'application/octet-stream';

    let fileBase64 = base64Data;
    if (!fileBase64) {
      // Convertit le fichier local (file://, content:// ou blob:) en base64
      // Évite les bugs natifs de FormDataPart sur React Native Android
      const response = await fetch(uri);
      if (!response.ok) {
        throw new Error('Impossible de lire le fichier local');
      }
      const blob = await response.blob();
      fileBase64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Impossible de lire le fichier local'));
        reader.readAsDataURL(blob);
      });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000); // 30s pour upload
    try {
      const res = await fetch(uploadUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          file_base64: fileBase64,
          name: safeName,
          mimeType: safeType,
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) {
        let msg = 'Erreur upload';
        try { msg = (await res.json()).message || msg; } catch {}
        throw new Error(msg);
      }
      return res.json();
    } catch (err) {
      clearTimeout(timer);
      throw err;
    }
  },
};
