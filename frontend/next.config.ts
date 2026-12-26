import type { NextConfig } from "next";

const config: NextConfig = {
  allowedDevOrigins: ["127.0.0.1", "192.168.*.*", "*.ngrok-free.dev", "65.108.60.27", "usta.ironex.uz"],
  // Next belgisi pastki menyuni yopib turmasin. Xato oynasi baribir chiqadi
  devIndicators: false,
  // Windows papkasi konteynerga ulanganda fayl o'zgarishi haqida signal kelmaydi
  watchOptions: { pollIntervalMs: 1000 },
};

export default config;
