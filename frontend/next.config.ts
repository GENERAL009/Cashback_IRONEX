import type { NextConfig } from "next";

const config: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  // Windows papkasi konteynerga ulanganda fayl o'zgarishi haqida signal kelmaydi
  watchOptions: { pollIntervalMs: 1000 },
};

export default config;
