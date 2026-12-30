/** Camera permission declarations first ship in the 1.0.1 native binary. */
export function cameraBuildSupported(version: string | null | undefined): boolean {
  if (!version || !/^\d+\.\d+\.\d+$/.test(version)) return false;
  const [major = 0, minor = 0, patch = 0] = version.split(".").map(Number);
  return major > 1 || (major === 1 && (minor > 0 || patch >= 1));
}