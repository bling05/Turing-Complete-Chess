const ROWS: [string, string][] = [
  ["x = 5", "Whole numbers only. They can be negative. Constants go up to 100,000."],
  ["x += 1   x -= y", "Add to or take from a variable."],
  ["+  -  *  //  %", "Arithmetic. // and % only work with a fixed number, like n // 2."],
  ["==  !=  <  <=  >  >=", "Comparisons. Combine them with and, or, not."],
  ["if x > 0:   elif   else:", "Choose what runs. Indent the lines under each part."],
  ["while x > 0:", "Repeat while the condition holds."],
  ["for i in range(n):", "Repeat n times, with i counting 0, 1, 2 and so on."],
  ["a = [5, 2, 8]   a = [0] * 8", "An array. Its size can't change."],
  ["a[i]   a[i] = 3   len(a)", "Read or change one item, or get the size. a[-1] written as a fixed number is the last item."],
  ["x, y = y, x", "Swap, or set several at once. Works with items too."],
  ["plot(x, y)", "The two variables the king's square shows in the Graph view."],
  ["checkmate()   stalemate()", "End the program here. It ends in checkmate on its own at the last line."],
  ["# note", "A comment. It's ignored."],
];

// A short reference for the language, shown above the code.
export default function LanguageGuide() {
  return (
    <details className="guide">
      <summary>Language guide</summary>
      <table>
        <tbody>
          {ROWS.map(([code, text]) => (
            <tr key={code}>
              <td>
                {code.split("   ").map((part) => (
                  <code key={part}>{part}</code>
                ))}
              </td>
              <td>{text}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">Not supported: print, functions, break, continue, imports and decimals.</p>
    </details>
  );
}
