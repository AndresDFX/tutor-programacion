import type { NextConfig } from "next";

// AMPLIFY_BACKEND_URL y AMPLIFY_BACKEND_PUBLISHABLE_KEY los pone Amplify Gen 3 (local run y cada despliegue).
// Ambos son seguros en el navegador; nada que dé service_role se expone aquí.
const nextConfig: NextConfig = {
  env: {
    AMPLIFY_BACKEND_URL: process.env.AMPLIFY_BACKEND_URL,
    AMPLIFY_BACKEND_PUBLISHABLE_KEY: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY,
  },
};

export default nextConfig;
