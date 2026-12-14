const KEY = "solved";

// Solved challenges, with the fewest moves used for those that count them.
export function readSolved(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
}

export function markSolved(id: string, moves = 0) {
  const solved = readSolved();
  solved[id] = Math.min(solved[id] ?? Infinity, moves);
  localStorage.setItem(KEY, JSON.stringify(solved));
}
