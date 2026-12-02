const API_BASE = import.meta.env.VITE_API_URL || '/api';

export function getToken() {
  return localStorage.getItem('token');
}

export function setAuth(token, user) {
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
}

export function clearAuth() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
}

export function getStoredUser() {
  const raw = localStorage.getItem('user');
  return raw ? JSON.parse(raw) : null;
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch {
    throw new Error('Unable to connect to server. Please check if the backend is running.');
  }
  if (res.status === 204) return null;

  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token) {
    clearAuth();
    window.location.reload();
    throw new Error('Session expired. Please log in again.');
  }
  if (!res.ok) {
    throw new Error(data.message || data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  // Auth
  login: (body) => request('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  register: (body) => request('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  me: () => request('/me'),

  // Menu
  getMenu: (category, search) => {
    const params = new URLSearchParams();
    if (category && category !== 'ALL') params.set('category', category);
    if (search) params.set('search', search);
    const qs = params.toString();
    return request(`/menu${qs ? `?${qs}` : ''}`);
  },

  // Wallet
  getWallet: () => request('/wallet'),
  topUp: (amount) => request('/wallet/topup', { method: 'POST', body: JSON.stringify({ amount }) }),

  // Customer Orders
  placeOrder: (items, notes) => request('/orders', { method: 'POST', body: JSON.stringify({ items, notes }) }),
  myOrders: () => request('/orders/my'),

  // Admin
  adminGetMenu: () => request('/admin/menu'),
  adminCreateMenu: (body) => request('/admin/menu', { method: 'POST', body: JSON.stringify(body) }),
  adminUpdateMenu: (id, body) => request(`/admin/menu/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  adminAdjustStock: (id, stockQuantity, active) =>
    request(`/admin/menu/${id}/stock`, { method: 'PATCH', body: JSON.stringify({ stockQuantity, active }) }),
  adminDeleteMenu: (id) => request(`/admin/menu/${id}`, { method: 'DELETE' }),

  adminGetOrders: (status, customerId) => {
    const params = new URLSearchParams();
    if (status && status !== 'ALL') params.set('status', status);
    if (customerId) params.set('customerId', customerId);
    const qs = params.toString();
    return request(`/admin/orders${qs ? `?${qs}` : ''}`);
  },
  adminCreateOrder: (body) => request('/admin/orders', { method: 'POST', body: JSON.stringify(body) }),
  adminEditOrder: (id, body) => request(`/admin/orders/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  adminUpdateStatus: (id, status) =>
    request(`/admin/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  adminMetrics: () => request('/admin/metrics'),
  adminCustomers: () => request('/admin/customers'),
};

export function subscribeOrderStream(onOrderUpdate) {
  const token = getToken();
  if (!token) return () => {};
  const es = new EventSource(`${API_BASE}/orders/stream?token=${encodeURIComponent(token)}`);
  es.addEventListener('order-update', (event) => {
    try {
      const order = JSON.parse(event.data);
      onOrderUpdate(order);
    } catch {
      // ignore malformed
    }
  });
  return () => es.close();
}
