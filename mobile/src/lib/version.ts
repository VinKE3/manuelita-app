import Constants from "expo-constants";

export function getInstalledAppVersion(): string {
  return Constants.expoConfig?.version ?? "1.0.0";
}

function parseSemverParts(version: string): [number, number, number] {
  const cleaned = version.trim().split(/[-+]/)[0] ?? "";
  const segments = cleaned.split(".");
  return [
    Number.parseInt(segments[0] ?? "0", 10) || 0,
    Number.parseInt(segments[1] ?? "0", 10) || 0,
    Number.parseInt(segments[2] ?? "0", 10) || 0,
  ];
}

export function compareSemver(a: string, b: string): number {
  const partsA = parseSemverParts(a);
  const partsB = parseSemverParts(b);

  for (let i = 0; i < 3; i += 1) {
    if (partsA[i] < partsB[i]) return -1;
    if (partsA[i] > partsB[i]) return 1;
  }

  return 0;
}
