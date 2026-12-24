const FALLBACK_API_URL = "http://10.0.2.2:3000";

export const mobileEnv = {
  apiUrl: (process.env.EXPO_PUBLIC_API_URL ?? FALLBACK_API_URL).replace(/\/+$/, ""),
};
