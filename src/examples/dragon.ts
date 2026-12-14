const words = ["", "", "", "", "", "", "", "", "eight", "nine", "ten", "eleven", "twelve"];

// The dragon curve folded `bits` times. The step number is kept as bits so
// each turn costs a few moves, not a walk through the whole number.
export function dragonSource(bits: number) {
  const lines = [
    `# The dragon curve: fold a strip of paper in half ${words[bits] || bits} times, then unfold it.`,
    `# The step number n is kept in binary as bits b0 to b${bits - 1}. Each step adds 1 to it,`,
    "# and turns left or right by the bit just above n's lowest 1.",
    "x = 0",
    "y = 0",
    "plot(x, y)",
    "dx = 1",
    "dy = 0",
  ];
  for (let i = 0; i < bits; i++) lines.push(`b${i} = 0`);
  lines.push("more = 1", "while more == 1:", "    x += 2 * dx", "    y += 2 * dy", "    turn = 0");
  for (let i = 0; i < bits; i++) {
    lines.push(`    ${i ? "elif" : "if"} b${i} == 0:`);
    for (let j = 0; j < i; j++) lines.push(`        b${j} = 0`);
    lines.push(`        b${i} = 1`);
    if (i + 1 < bits) lines.push(`        turn = b${i + 1}`);
  }
  lines.push("    else:", "        more = 0", "    t = dx", "    if turn == 0:", "        dx = -dy", "        dy = t", "    else:", "        dx = dy", "        dy = -t");
  return lines.join("\n") + "\n";
}
