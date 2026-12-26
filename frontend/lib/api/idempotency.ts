"use client";

import { useRef } from "react";
import { ApiError } from "./client";

/** crypto.randomUUID faqat HTTPS va localhost da bor, telefondan IP orqali sinaganda yo'q */
function newKey() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

type Header = { "Idempotency-Key": string };

/**
 * Coin, spin va sovg'a so'rovlari uchun (docs 6.1). Javob kelmay qolsa, qayta bosilganda o'sha kalit
 * yuboriladi va server amalni ikkinchi marta bajarmaydi. Server javob bergach, keyingi amal yangi kalit oladi.
 */
export function useIdempotent() {
  const key = useRef<string | null>(null);

  return async function send<T>(request: (header: Header) => Promise<T>): Promise<T> {
    key.current ??= newKey();
    let unknown = false;
    try {
      return await request({ "Idempotency-Key": key.current });
    } catch (error) {
      unknown = error instanceof ApiError && (error.status === 0 || error.status >= 500);
      throw error;
    } finally {
      if (!unknown) key.current = null;
    }
  };
}
