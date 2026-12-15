import type { Board } from "../chess/board";
import { currentRoom, readCard, SYMBOLS, type Card } from "../sim/programRun";
import { pieceUrl, smallQueenUrl } from "./pieces";

const RULES: { kind: Card["kind"]; name: string; rule: string }[] = [
  { kind: "add", name: "Add", rule: "Raise that tower's queen by the number." },
  { kind: "subtract", name: "Subtract", rule: "Lower that tower's queen by the number, stopping at 0." },
  { kind: "clear", name: "Clear", rule: "Send that tower's queen back to 0." },
  { kind: "test", name: "Test", rule: "Ask the king if that tower is 0. If it is, go to the numbered step." },
  { kind: "jump", name: "Jump", rule: "Go to the numbered step." },
  { kind: "checkmate", name: "End", rule: "There is no pawn below her, so the queen drops and checkmates the king." },
  { kind: "stalemate", name: "End", rule: "Close the carriage on the king. He isn't in check but can't move: stalemate." },
];

// What White does for each instruction, with the one being run highlighted.
export default function Rulebook({ board, towers }: { board: Board; towers: number }) {
  const active = readCard(board, towers, currentRoom(board, towers)).kind;
  return (
    <div className="rulebook">
      <h3>White's rulebook</h3>
      <p className="muted small">The same rules play every program. White reads the pieces above the queen on the shelf.</p>
      <table>
        <tbody>
          {RULES.map(({ kind, name, rule }) => (
            <tr key={kind} className={kind === active ? "active" : undefined}>
              <td className="symbol">
                {SYMBOLS[kind].length === 0 && "gap"}
                {[...SYMBOLS[kind]].reverse().map((piece, i) => (
                  <img key={i} src={piece.toLowerCase() === "q" ? smallQueenUrl : pieceUrl({ color: "w", kind: piece })} alt="" />
                ))}
              </td>
              <td>{name}</td>
              <td>{rule}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">The first stack of pawns counts out the tower, and the second is the number. Then the queen on the shelf moves on to the next step.</p>
    </div>
  );
}
