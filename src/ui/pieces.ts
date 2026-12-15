import type { Piece } from "../chess/board";

const images = new Map<string, HTMLImageElement>();

for (const color of ["w", "b"]) {
  for (const kind of "KQRBNP") {
    const image = new Image();
    image.src = `${import.meta.env.BASE_URL}pieces/${color}${kind}.svg`;
    images.set(color + kind, image);
  }
}

export const piecesReady = Promise.all([...images.values()].map((image) => image.decode().catch(() => {})));

export function pieceImage(piece: Piece): HTMLImageElement | undefined {
  const image = images.get(piece.color + piece.kind.toUpperCase());
  return image?.complete && image.naturalWidth ? image : undefined;
}

export function pieceUrl(piece: Piece): string {
  return images.get(piece.color + piece.kind.toUpperCase())!.src;
}
