import { useMemo, useRef, useState } from "react";
import { Board, type Color, type Kind, type Move, type Piece, type Square } from "../chess/board";
import { inCheck, isAttacked, isLegal, legalMoves, status } from "../chess/rules";
import BoardView, { type Highlight, type Line } from "../ui/BoardView";
import { pieceUrl } from "../ui/pieces";
import { findLeaks } from "../verify/leaks";

type Tool = { place: Piece } | "erase" | "play";

const LEAK_REACH = 64;
const ATTACK_REACH = 64;
const PALETTE: Piece[] = [
  ...(["k", "q", "r", "b", "n", "p"] as Kind[]).map((kind) => ({ color: "w" as Color, kind })),
  { color: "b", kind: "k" },
];

function toText(board: Board): string {
  return board
    .placed()
    .map(({ x, y, piece }) => `${piece.color}${piece.kind.toUpperCase()} ${x} ${y}`)
    .join("\n");
}

function fromText(text: string): Board {
  const board = new Board();
  for (const line of text.split("\n")) {
    const match = line.trim().match(/^([wb])([KQRBNP])\s+(-?\d+)\s+(-?\d+)$/i);
    if (!match) continue;
    board.set(Number(match[3]), Number(match[4]), { color: match[1] as Color, kind: match[2].toLowerCase() as Kind });
  }
  return board;
}

const STARTER = "wK -6 -6\nbK 0 0\nwR -3 1\nwR 3 -1";

export default function Lab() {
  const board = useRef(fromText(STARTER));
  const history = useRef<string[]>([]);
  const [version, setVersion] = useState(0);
  const [tool, setTool] = useState<Tool>({ place: PALETTE[2] });
  const [toMove, setToMove] = useState<Color>("w");
  const [selected, setSelected] = useState<Square>();
  const [showAttacks, setShowAttacks] = useState(true);
  const [text, setText] = useState("");

  const changed = () => setVersion((v) => v + 1);
  const snapshot = () => history.current.push(`${toMove}\n${toText(board.current)}`);

  const info = useMemo(() => {
    const b = board.current;
    const hasKings = b.kings.w !== undefined && b.kings.b !== undefined;
    const blackMoves = hasKings ? legalMoves(b, "b") : [];
    return {
      hasKings,
      blackMoves,
      check: hasKings && inCheck(b, "b"),
      whiteInCheck: hasKings && inCheck(b, "w"),
      state: hasKings ? status(b, "b") : undefined,
      leaks: findLeaks(b, LEAK_REACH),
    };
  }, [version]);

  const highlights = useMemo(() => {
    const b = board.current;
    const result: Highlight[] = [];
    const placed = b.placed();
    if (showAttacks && placed.length) {
      const xs = placed.map((p) => p.x);
      const ys = placed.map((p) => p.y);
      for (let x = Math.min(...xs) - 3; x <= Math.max(...xs) + 3; x++) {
        for (let y = Math.min(...ys) - 3; y <= Math.max(...ys) + 3; y++) {
          if (isAttacked(b, x, y, "w", ATTACK_REACH)) result.push({ x, y, color: "rgba(224, 60, 60, 0.28)", shape: "fill" });
        }
      }
    }
    if (info.check && b.kings.b) result.push({ ...b.kings.b, color: "rgba(255, 0, 0, 0.7)", shape: "ring" });
    for (const move of info.blackMoves) result.push({ ...move.to, color: "rgba(20, 85, 30, 0.6)", shape: "dot" });
    if (selected) result.push({ ...selected, color: "rgba(155, 199, 0, 0.6)", shape: "fill" });
    return result;
  }, [version, showAttacks, selected, info]);

  const lines: Line[] = info.leaks.map((leak) => ({
    from: leak.from,
    to: { x: leak.from.x + leak.dx * LEAK_REACH, y: leak.from.y + leak.dy * LEAK_REACH },
    color: "rgba(224, 60, 60, 0.8)",
  }));

  function play(move: Move) {
    snapshot();
    board.current.move(move);
    setToMove(toMove === "w" ? "b" : "w");
    setSelected(undefined);
    changed();
  }

  function onSquareClick(square: Square) {
    const b = board.current;
    const piece = b.get(square.x, square.y);
    if (tool === "play") {
      if (piece?.color === toMove) return setSelected(square);
      if (selected) {
        const move = { from: selected, to: square };
        if (isLegal(b, move)) play(move);
        else setSelected(undefined);
      }
      return;
    }
    snapshot();
    if (tool === "erase") b.set(square.x, square.y, undefined);
    else {
      if (tool.place.kind === "k" && b.kings[tool.place.color]) {
        const old = b.kings[tool.place.color]!;
        b.set(old.x, old.y, undefined);
      }
      b.set(square.x, square.y, tool.place);
    }
    changed();
  }

  function undo() {
    const last = history.current.pop();
    if (!last) return;
    const [turn, ...rest] = last.split("\n");
    board.current = fromText(rest.join("\n"));
    setToMove(turn as Color);
    setSelected(undefined);
    changed();
  }

  const onlyMove = info.blackMoves.length === 1 ? info.blackMoves[0] : undefined;

  return (
    <div className="lab">
      <div className="lab-board">
        <BoardView board={board.current} version={version} highlights={highlights} lines={lines} onSquareClick={onSquareClick} />
      </div>
      <aside className="panel">
        <h2>Gadget lab</h2>
        <p className="muted">Place pieces, then check that Black has exactly one legal move.</p>

        <div className="palette">
          {PALETTE.map((piece) => (
            <button
              key={piece.color + piece.kind}
              className={typeof tool === "object" && tool.place === piece ? "active" : ""}
              onClick={() => setTool({ place: piece })}
              title={`Place ${piece.color === "w" ? "White" : "Black"} ${piece.kind.toUpperCase()}`}
            >
              <img src={pieceUrl(piece)} alt="" />
            </button>
          ))}
          <button className={tool === "erase" ? "active" : ""} onClick={() => setTool("erase")}>
            Erase
          </button>
          <button className={tool === "play" ? "active" : ""} onClick={() => setTool("play")}>
            Play
          </button>
        </div>

        <div className="status">
          {!info.hasKings ? (
            <p className="warn">Needs one White king and one Black king.</p>
          ) : (
            <>
              <p className={info.blackMoves.length === 1 ? "good" : "warn"}>
                Black has {info.blackMoves.length} legal move{info.blackMoves.length === 1 ? "" : "s"}
                {info.check ? " (in check)" : ""}
              </p>
              {info.state !== "playing" && <p className="warn">{info.state}</p>}
              {info.whiteInCheck && <p className="warn">White is in check</p>}
            </>
          )}
          <p className={info.leaks.length ? "warn" : "good"}>
            {info.leaks.length ? `${info.leaks.length} open line${info.leaks.length === 1 ? "" : "s"} (red)` : "No open lines"}
          </p>
          {tool === "play" && <p className="muted">{toMove === "w" ? "White" : "Black"} to move.</p>}
        </div>

        <div className="row">
          <button onClick={undo}>Undo</button>
          {tool === "play" && toMove === "b" && onlyMove && <button onClick={() => play(onlyMove)}>Play Black's only move</button>}
          <label>
            <input type="checkbox" checked={showAttacks} onChange={(e) => setShowAttacks(e.target.checked)} /> Attacked squares
          </label>
        </div>

        <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="wR 3 -1" rows={6} />
        <div className="row">
          <button onClick={() => setText(toText(board.current))}>Export</button>
          <button
            onClick={() => {
              snapshot();
              board.current = fromText(text);
              changed();
            }}
          >
            Import
          </button>
        </div>
      </aside>
    </div>
  );
}
