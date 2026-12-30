import { useEffect, useState } from "react";
import { AppState } from "react-native";

import { listTeamChats, listTeamRooms } from "./api.gen";

// Kept apart so each list can update its own half.
const parts = { clients: 0, team: 0 };
let count = 0;
const listeners = new Set<(n: number) => void>();

/** Sets one half of the number on the Chat tab: unread from clients, or from colleagues. */
export function setTeamUnread(part: keyof typeof parts, value: number) {
  parts[part] = value;
  const n = parts.clients + parts.team;
  count = n;
  listeners.forEach((l) => l(n));
}

async function check() {
  try {
    const [clients, team] = await Promise.all([listTeamChats(), listTeamRooms()]);
    setTeamUnread("clients", clients.unread);
    setTeamUnread("team", team.unread);
  } catch {
    // The badge keeps its last value; the list itself reports a failed load.
  }
}

/** Client messages nobody at HIBE opened yet, plus unread messages from colleagues: checked on opening the app, on returning to it and every half minute. */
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
