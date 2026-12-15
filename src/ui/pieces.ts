import type { Piece } from "../chess/board";

const images = new Map<string, HTMLImageElement>();

for (const color of ["w", "b"]) {
  for (const kind of "KQRBNP") {
    const image = new Image();
    image.src = `${import.meta.env.BASE_URL}pieces/${color}${kind}.svg`;
    images.set(color + kind, image);
  }
}

// The normal white queen's crown is so thin that at small sizes its outline hides the white.
const smallQueen = new Image();
smallQueen.src = `${import.meta.env.BASE_URL}pieces/wQ-small.svg`;
export const smallQueenUrl = smallQueen.src;
const SMALL_BELOW = 36;

export const piecesReady = Promise.all([...images.values(), smallQueen].map((image) => image.decode().catch(() => {})));

export function pieceImage(piece: Piece, size: number): HTMLImageElement | undefined {
  const name = piece.color + piece.kind.toUpperCase();
  const image = name === "wQ" && size < SMALL_BELOW ? smallQueen : images.get(name);
  return image?.complete && image.naturalWidth ? image : undefined;
}

export function pieceUrl(piece: Piece): string {
  return images.get(piece.color + piece.kind.toUpperCase())!.src;
}
