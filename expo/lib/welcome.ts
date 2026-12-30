import AsyncStorage from "@react-native-async-storage/async-storage";

// The short explanation is for the first time an account opens the app on this phone.
const key = (userId: string) => `hibe.welcome.seen.${userId}`;

export async function hasSeenWelcome(userId: string): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(key(userId))) != null;
  } catch {
    // Storage that cannot be read must not put the explanation in front of the app every time.
    return true;
  }
}

export async function markWelcomeSeen(userId: string): Promise<void> {
  await AsyncStorage.setItem(key(userId), "1").catch(() => undefined);
}
