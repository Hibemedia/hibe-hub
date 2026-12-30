import AsyncStorage from "@react-native-async-storage/async-storage";

// Which milestone celebrations this phone has already played, so confetti is for the first look only.
const KEY = "hibe.milestones.seen";
let seen: Set<string> | null = null;

async function load(): Promise<Set<string>> {
  if (seen) return seen;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const list: unknown = raw ? JSON.parse(raw) : [];
    seen = new Set(Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : []);
  } catch {
    seen = new Set();
  }
  return seen;
}

export async function hasSeenMilestone(id: string): Promise<boolean> {
  return (await load()).has(id);
}

export async function markMilestoneSeen(id: string): Promise<void> {
  const all = await load();
  if (all.has(id)) return;
  all.add(id);
  // Only the newest matter; the server lists twenty.
  void AsyncStorage.setItem(KEY, JSON.stringify([...all].slice(-60))).catch(() => undefined);
}
