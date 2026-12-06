const BASE_LAYOUT = { columns: 9, gap: 7, side: 25, top: 42, height: 16, rowStep: 25 };
const BRICK_COLORS = ['#e8443a', '#ed812b', '#e5c93d', '#4eae58', '#4385cf', '#9b59b6', '#26a69a', '#d35400'];
const BASE_ROW_POINTS = [50, 40, 30, 20, 10];

function hasBrick(level, row, column, rows) {
  const center = (BASE_LAYOUT.columns - 1) / 2;
  const distance = Math.abs(column - center);
  const phase = level - 1;
  const shape = phase % 12;

  switch (shape) {
    case 0: { // 1 diamond
      const radius = Math.max(2, Math.min(4, Math.floor(rows / 2) + (Math.floor(phase / 8) % 2)));
      return distance + Math.abs(row - (rows - 1) / 2) * (9 / Math.max(rows, 1)) <= radius + 0.5;
    }
    case 1: // 2 twin towers
      return (column <= 2 || column >= 6) && (row !== 1 || column % 2 === phase % 2);
    case 2: { // 3 chevron
      const edge = Math.min(row, rows - 1 - row);
      return distance >= Math.max(0, 3 - edge) && (row + column + phase) % 7 !== 0;
    }
    case 3: // 4 cross with shifting gaps
      return (distance <= (phase % 3 === 0 ? 1 : 0) || row === Math.floor(rows / 2))
        && (row * 3 + column + phase) % 8 !== 0;
    case 4: { // 5 ring
      const vertical = Math.abs(row - (rows - 1) / 2) * (5 / Math.max(rows, 1));
      const radius = Math.sqrt(distance ** 2 + vertical ** 2);
      return radius >= 1.5 && radius <= 4.2 && !(row === 0 && column === 4);
    }
    case 5: // 6 staggered waves
      return ((column + row * 2 + phase) % 7) < 5 && (row + phase) % 3 !== 2;
    case 6: // 7 pyramid
      return distance <= Math.min(4, Math.floor((row + 1) * 1.2))
        && !(row > 1 && column === 4 && (row + phase) % 2 === 0);
    case 7: // 8 fortress with a central opening
      return (row === 0 || row === rows - 1 || column <= 1 || column >= 7)
        && !(row > 0 && row < rows - 1 && column >= 3 && column <= 5)
        && (row + column + phase) % 6 !== 0;
    case 8: // 9 diagonal stripes
      return (column + row + phase) % 4 !== 0 && (column - row + phase + 18) % 5 !== 0;
    case 9: // 10 four clusters
      return (Math.abs(column - 2) + Math.abs(row - 1) <= 2)
        || (Math.abs(column - 6) + Math.abs(row - 1) <= 2)
        || (Math.abs(column - 2) + Math.abs(row - (rows - 2)) <= 2)
        || (Math.abs(column - 6) + Math.abs(row - (rows - 2)) <= 2);
    case 10: // 11 arrow
      return column === 4 || (row < Math.floor(rows / 2) && Math.abs(column - 4) <= row + 1)
        || (row >= Math.floor(rows / 2) && (column <= 1 || column >= 7));
    default: // Alternating windows
      return (column + row + phase) % 2 === 0 || column === 4;
  }
}

export function getLevelConfig(level) {
  const normalizedLevel = Math.max(1, Math.floor(level));
  return {
    level: normalizedLevel,
    rows: Math.min(5 + Math.floor((normalizedLevel - 1) / 2), 8),
    speedMultiplier: Math.min(1 + (normalizedLevel - 1) * 0.07, 1.65),
    reinforced: normalizedLevel >= 3,
    indestructible: normalizedLevel >= 6,
  };
}

export function createLevelBricks(level, width) {
  const config = getLevelConfig(level);
  const brickWidth = (width - BASE_LAYOUT.side * 2 - BASE_LAYOUT.gap * (BASE_LAYOUT.columns - 1)) / BASE_LAYOUT.columns;
  const bricks = [];

  for (let row = 0; row < config.rows; row += 1) {
    for (let column = 0; column < BASE_LAYOUT.columns; column += 1) {
      if (!hasBrick(config.level, row, column, config.rows)) continue;
      bricks.push({
        x: BASE_LAYOUT.side + column * (brickWidth + BASE_LAYOUT.gap),
        y: BASE_LAYOUT.top + row * BASE_LAYOUT.rowStep,
        row,
        column,
        width: brickWidth,
        height: BASE_LAYOUT.height,
        color: BRICK_COLORS[row % BRICK_COLORS.length],
        points: BASE_ROW_POINTS[row] ?? 10,
        hits: 1,
        maxHits: 1,
        indestructible: false,
        alive: true,
      });
    }
  }

  if (config.indestructible) {
    const count = Math.min(Math.max(1, Math.floor((config.level - 4) / 2)), Math.max(1, Math.floor(bricks.length * 0.22)));
    const candidates = [...bricks];
    for (let i = candidates.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    const rowCounts = Array(config.rows).fill(0);
    const selected = [];
    for (const brick of candidates) {
      if (selected.length >= count || rowCounts[brick.row] >= 2) continue;
      const tooClose = selected.some((other) => Math.abs(other.row - brick.row) <= 2
        && Math.abs(other.column - brick.column) <= 2);
      if (tooClose) continue;
      selected.push(brick);
      rowCounts[brick.row] += 1;
    }
    for (const brick of selected) {
      brick.indestructible = true;
      brick.color = '#8493a3';
    }
  }

  if (config.reinforced) {
    const candidates = bricks.filter((brick) => !brick.indestructible);
    const desiredCount = 2 + Math.floor((config.level - 3) / 2);
    const reinforcedLimit = Math.min(candidates.length - 1, Math.floor(candidates.length * 0.35));
    const reinforcedCount = Math.min(desiredCount, Math.max(0, reinforcedLimit));
    for (let i = candidates.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    for (const brick of candidates.slice(0, reinforcedCount)) {
      brick.hits = 2;
      brick.maxHits = 2;
    }
  }

  return bricks;
}

export function layoutLevelBricks(bricks, width) {
  const brickWidth = (width - BASE_LAYOUT.side * 2 - BASE_LAYOUT.gap * (BASE_LAYOUT.columns - 1)) / BASE_LAYOUT.columns;
  for (const brick of bricks) {
    brick.x = BASE_LAYOUT.side + brick.column * (brickWidth + BASE_LAYOUT.gap);
    brick.width = brickWidth;
  }
}
