// Temporary password for an account HIBE makes by hand. No look-alike characters
// (0/O, 1/l/I) because it is read out or retyped from a forwarded message.
const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const GROUPS = 3;
const GROUP_SIZE = 4;

export function tempPassword(random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  const max = 256 - (256 % ALPHABET.length); // reject the tail so every character is equally likely
  const chars: string[] = [];
  while (chars.length < GROUPS * GROUP_SIZE) {
    for (const b of random(32)) {
      if (b < max && chars.length < GROUPS * GROUP_SIZE) chars.push(ALPHABET[b % ALPHABET.length]!);
    }
  }
  return Array.from({ length: GROUPS }, (_, i) => chars.slice(i * GROUP_SIZE, (i + 1) * GROUP_SIZE).join("")).join("-");
}
