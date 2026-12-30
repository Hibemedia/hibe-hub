import { useEffect, useState } from "react";
import { AppState } from "react-native";

import { listTeamChats } from "./api.gen";

let count = 0;
const listeners = new Set<(n: number) => void>();

/** Sets the number on the Klantchat tab. */
export function setTeamUnread(n: number) {
  count = n;
  listeners.forEach((l) => l(n));
}

async function check() {
  try {
    setTeamUnread((await listTeamChats()).unread);
  } catch {
    // The badge keeps its last value; the list itself reports a failed load.
  }
}

/** Client messages nobody at HIBE opened yet: checked on opening the app, on returning to it and every half minute. */
export function useTeamUnread(): number {
  const [n, setN] = useState(count);
  useEffect(() => {
    listeners.add(setN);
    void check();
    const timer = setInterval(() => {
      if (AppState.currentState === "active") void check();
    }, 30_000);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void check();
    });
    return () => {
      listeners.delete(setN);
      clearInterval(timer);
      sub.remove();
    };
  }, []);
  return n;
}
