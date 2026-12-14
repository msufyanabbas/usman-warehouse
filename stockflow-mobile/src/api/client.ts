import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Change this to your backend IP when testing on a physical device
// For Android emulator use: http://10.0.2.2:3001/api
// For iOS simulator use: http://localhost:3001/api
// For physical device use: http://YOUR_MACHINE_IP:3001/api
export const API_BASE_URL = 'https://wh-api.smart-life.sa/api';

/** Set by AuthProvider so an expired session drops the user back to Login (web redirects to /login). */
let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (fn: (() => void) | null) => { onUnauthorized = fn; };

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 10000,
});

api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('wh_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    if (err.response?.status === 401) {
      const token = await AsyncStorage.getItem('wh_token');
      if (token) {
        await AsyncStorage.removeItem('wh_token');
        await AsyncStorage.removeItem('wh_user');
        onUnauthorized?.();
      }
    }
    return Promise.reject(err);
  },
);

export default api;
