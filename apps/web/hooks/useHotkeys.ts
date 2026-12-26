"use client";

import { useEffect, useRef } from "react";

interface HotkeyOptions {
  preventDefault?: boolean;
  enabled?: boolean;
  ignoreInputs?: boolean; // skip when focus is inside input/textarea/select
}

function isMac(): boolean {
  return typeof navigator !== "undefined" && /Mac|iPhone|iPad|iPod/.test(navigator.platform);
}

function matchesHotkey(e: KeyboardEvent, hotkey: string): boolean {
  const parts = hotkey.toLowerCase().split("+");
  const key = parts.at(-1)!;

  if (parts.includes("mod") && (isMac() ? !e.metaKey : !e.ctrlKey)) return false;
  if (parts.includes("ctrl") && !e.ctrlKey) return false;
  if (parts.includes("meta") && !e.metaKey) return false;
  if (parts.includes("shift") && !e.shiftKey) return false;
  if (parts.includes("alt") && !e.altKey) return false;

  // Match by key name ("k", "s", "escape", "enter")
  return e.key.toLowerCase() === key;
}

export function useHotkeys(
  hotkey: string,
  handler: (event: KeyboardEvent) => void,
  options: HotkeyOptions = {},
) {
  const { preventDefault = true, enabled = true, ignoreInputs = false } = options;
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    if (!enabled) return;

    function listener(e: KeyboardEvent) {
      if (ignoreInputs) {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
        if ((e.target as HTMLElement)?.isContentEditable) return;
      }

      if (matchesHotkey(e, hotkey)) {
        if (preventDefault) e.preventDefault();
        handlerRef.current(e);
      }
    }

    document.addEventListener("keydown", listener);
    return () => document.removeEventListener("keydown", listener);
  }, [hotkey, preventDefault, enabled, ignoreInputs]);
}
