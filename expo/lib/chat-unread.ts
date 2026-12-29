import { useEffect, useState } from "react";
import { AppState } from "react-native";

import { getClientChat } from "./api.gen";

let count = 0;
const listeners = new Set<(n: number) => void>();

/** Sets the number on the Chat tab; the chat screen clears it when the conversation is opened. */
export function setChatUnread(n: number) {
  count = n;
  listeners.forEach((l) => l(n));
}

async function check() {
  try {
    setChatUnread((await getClientChat({ peek: true })).unread);
  } catch {
    // The badge keeps its last value; the chat screen itself reports a failed load.
  }
}

/** New messages from HIBE, checked on opening the app, on returning to it and every half minute while it is open. */
export function useChatUnread(): number {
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
