interface TicketQrCodeProps {
  value: string;
  size?: number;
  label?: string;
}

const GRID_SIZE = 21;

function isFinderCell(row: number, col: number): boolean {
  const inTopLeft = row < 7 && col < 7;
  const inTopRight = row < 7 && col >= GRID_SIZE - 7;
  const inBottomLeft = row >= GRID_SIZE - 7 && col < 7;
  return inTopLeft || inTopRight || inBottomLeft;
}

function finderDark(localR: number, localC: number): boolean {
  if (localR === 0 || localR === 6 || localC === 0 || localC === 6) {
    return true;
  }
  return localR >= 2 && localR <= 4 && localC >= 2 && localC <= 4;
}

function isSeparatorCell(row: number, col: number): boolean {
  const topLeftSep =
    (row === 7 && col <= 7) || (col === 7 && row <= 7);
  const topRightSep =
    (row === 7 && col >= GRID_SIZE - 8) ||
    (col === GRID_SIZE - 8 && row <= 7);
  const bottomLeftSep =
    (row === GRID_SIZE - 8 && col <= 7) ||
    (col === 7 && row >= GRID_SIZE - 8);
  return topLeftSep || topRightSep || bottomLeftSep;
}

function hashSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function buildMatrix(value: string): boolean[][] {
  const matrix: boolean[][] = Array.from({ length: GRID_SIZE }, () =>
    Array<boolean>(GRID_SIZE).fill(false),
  );

  for (let r = 0; r < GRID_SIZE; r += 1) {
    for (let c = 0; c < GRID_SIZE; c += 1) {
      if (r < 7 && c < 7) {
        matrix[r][c] = finderDark(r, c);
      } else if (r < 7 && c >= GRID_SIZE - 7) {
        matrix[r][c] = finderDark(r, c - (GRID_SIZE - 7));
      } else if (r >= GRID_SIZE - 7 && c < 7) {
        matrix[r][c] = finderDark(r - (GRID_SIZE - 7), c);
      } else if (isSeparatorCell(r, c)) {
        matrix[r][c] = false;
      } else if (r === 6 || c === 6) {
        matrix[r][c] = (r + c) % 2 === 0;
      } else if (!isFinderCell(r, c)) {
        const cellHash = hashSeed(`${value}:${r}:${c}`);
        matrix[r][c] = (cellHash & 1) === 1;
      }
    }
  }
  return matrix;
}

export function TicketQrCode({
  value,
  size = 92,
  label = 'Ticket entry QR pass',
}: TicketQrCodeProps) {
  const matrix = buildMatrix(value);

  return (
    <div className="inline-flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xs">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${GRID_SIZE} ${GRID_SIZE}`}
        role="img"
        aria-label={label}
        className="rounded-md"
      >
        <rect width={GRID_SIZE} height={GRID_SIZE} fill="#ffffff" />
        {matrix.map((row, r) =>
          row.map((dark, c) =>
            dark ? (
              <rect
                key={`${r}-${c}`}
                x={c}
                y={r}
                width={1}
                height={1}
                fill="#0f172a"
                rx={0.14}
              />
            ) : null,
          ),
        )}
      </svg>
      <span className="mt-1.5 font-mono text-[10px] font-bold tracking-widest text-slate-500 uppercase">
        Scan Pass
      </span>
    </div>
  );
}
