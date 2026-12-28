const FALLBACK_API_URL = "https://manuelita-app.vercel.app";

export const mobileEnv = {
  apiUrl: (process.env.EXPO_PUBLIC_API_URL || FALLBACK_API_URL).replace(/\/+$/, ""),
};
