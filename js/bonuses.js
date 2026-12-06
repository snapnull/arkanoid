const TYPES = {
  expand: { label: '↔', color: '#27c4c2', duration: 8_000 },
  slow: { label: '↓', color: '#ffe34d', duration: 8_000 },
  double: { label: '2×', color: '#ff9c42', duration: 8_000 },
  triple: { label: '3×', color: '#ff5d70', duration: 8_000 },
};
const FALL_SPEED = 1.8;
const BASE_BONUSES_PER_LEVEL = 1;
const EXTRA_BONUS_EVERY_LEVELS = 4;
const MAX_BONUSES_PER_LEVEL = 4;

export function markBonusBricks(bricks, level) {
  const bonusCount = Math.min(
    BASE_BONUSES_PER_LEVEL + Math.floor((level - 1) / EXTRA_BONUS_EVERY_LEVELS),
    MAX_BONUSES_PER_LEVEL,
  );
  const candidates = bricks.filter((brick) => !brick.indestructible);
  for (const brick of bricks) delete brick.bonusType;
  const availableTypes = ['expand', 'slow'];
  if (level >= 8) availableTypes.push('double');
  if (level >= 15) availableTypes.push('triple');
  const selected = [];
  if (candidates.length > 0) selected.push(candidates.splice(Math.floor(Math.random() * candidates.length), 1)[0]);
  while (selected.length < bonusCount && candidates.length > 0) {
    const distances = candidates.map((candidate) => ({
      brick: candidate,
      distance: Math.min(...selected.map((chosen) => (
        (candidate.row - chosen.row) ** 2 + (candidate.column - chosen.column) ** 2
      ))),
    }));
    const spaced = distances.filter(({ distance }) => distance >= 10);
    if (spaced.length === 0) break;
    const maxDistance = Math.max(...spaced.map(({ distance }) => distance));
    const farthest = spaced.filter(({ distance }) => distance === maxDistance);
    const chosen = farthest[Math.floor(Math.random() * farthest.length)].brick;
    selected.push(chosen);
    candidates.splice(candidates.indexOf(chosen), 1);
  }
  for (const brick of selected) {
    brick.bonusType = availableTypes[Math.floor(Math.random() * availableTypes.length)];
  }
}

export function createBonusSystem() {
  const drops = [];
  const effects = { expand: 0, slow: 0 };

  function drop(brick) {
    if (!brick.bonusType) return;
    drops.push({ x: brick.x + brick.width / 2, y: brick.y, type: brick.bonusType });
  }

  function update(deltaMs, height) {
    for (const key of Object.keys(effects)) effects[key] = Math.max(0, effects[key] - deltaMs);
    for (const item of drops) item.y += FALL_SPEED * (deltaMs / (1000 / 60));
    for (let i = drops.length - 1; i >= 0; i -= 1) if (drops[i].y > height) drops.splice(i, 1);
  }

  function collect(paddle) {
    for (let i = drops.length - 1; i >= 0; i -= 1) {
      const item = drops[i];
      if (item.y >= paddle.y && item.y <= paddle.y + paddle.height + 9
        && item.x >= paddle.x && item.x <= paddle.x + paddle.width) {
        if (item.type === 'expand' || item.type === 'slow') effects[item.type] = TYPES[item.type].duration;
        drops.splice(i, 1);
        if (item.type === 'double' || item.type === 'triple') return item.type;
      }
    }
    return null;
  }

  function draw(context) {
    for (const item of drops) {
      const style = TYPES[item.type];
      context.fillStyle = style.color;
      context.fillRect(item.x - 8, item.y - 8, 16, 16);
      context.fillStyle = '#101d30';
      context.font = 'bold 12px Arial';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(style.label, item.x, item.y + 1);
    }
  }

  function reset() {
    drops.length = 0;
    effects.expand = 0;
    effects.slow = 0;
  }

  function getTimers() {
    return Object.entries(effects)
      .filter(([, remaining]) => remaining > 0)
      .map(([type, remaining]) => ({
        type,
        icon: TYPES[type].label,
        remaining: Math.ceil(remaining / 1000),
        progress: remaining / TYPES[type].duration,
      }));
  }

  return { drop, update, collect, draw, reset, getTimers, effects };
}
