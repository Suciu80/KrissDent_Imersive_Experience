"use client";

import { useSyncExternalStore } from "react";
import { isBrandLocale, type BrandLocale } from "@/configuration/brand";

const listeners = new Set<() => void>();

function emitLocaleChange() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("popstate", listener);

  return () => {
    listeners.delete(listener);
    window.removeEventListener("popstate", listener);
  };
}

function readPreference(storageKey: string, fallback: BrandLocale) {
  const query = new URLSearchParams(window.location.search).get("lang");

  if (isBrandLocale(query)) {
    return query;
  }

  try {
    const stored = window.localStorage.getItem(storageKey);

    if (isBrandLocale(stored)) {
      return stored;
    }
  } catch {
    // Storage can be unavailable. The default locale remains in use.
  }

  return fallback;
}

export function useLocalePreference(storageKey: string, fallback: BrandLocale) {
  const locale = useSyncExternalStore(
    subscribe,
    () => readPreference(storageKey, fallback),
    () => fallback,
  );

  function changeLocale(next: string) {
    if (!isBrandLocale(next) || next === locale) {
      return;
    }

    try {
      window.localStorage.setItem(storageKey, next);
    } catch {
      // The language still changes for this visit when storage is blocked.
    }

    const url = new URL(window.location.href);
    url.searchParams.set("lang", next);
    window.history.replaceState(
      null,
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
    emitLocaleChange();
  }

  return [locale, changeLocale] as const;
}
