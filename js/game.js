import { createLevelBricks, getLevelConfig, layoutLevelBricks } from './levels.js';
import { createBonusSystem, markBonusBricks } from './bonuses.js';

const BALL_START = { horizontalSpeed: 3.2, verticalSpeed: 4.1 };
const POPUP_DURATION = 78;
const MAX_PIXEL_RATIO = 2;
const FRAME_DURATION = 1000 / 60;
const BRICK_FADE_FRAMES = 9;
const MAX_BALLS = 12;
const BONUS_BADGE_COLORS = { expand: '#65f3e7', slow: '#ffe34d', double: '#ff9c42', triple: '#ff5d70' };
const BONUS_BADGE_LABELS = { expand: '↔', slow: '↓', double: '2×', triple: '3×' };
const BRICK_CRACK_PATHS = [
  [[0.08, 0], [0.17, 0.22], [0.1, 0.43], [0.26, 0.62], [0.2, 1]],
  [[0.08, 0], [0.31, 0.1], [0.42, 0.32], [0.62, 0.39], [0.79, 0.31], [1, 0.43]],
  [[0.17, 0.22], [0.36, 0.18], [0.52, 0.29], [0.68, 0.17], [1, 0.12]],
  [[0.1, 0.43], [0.29, 0.48], [0.43, 0.38], [0.58, 0.53], [0.75, 0.46], [1, 0.59]],
  [[0.26, 0.62], [0.39, 0.74], [0.51, 0.61], [0.68, 0.73], [0.82, 0.61], [1, 0.75]],
  [[0.2, 1], [0.38, 0.88], [0.49, 1], [0.65, 0.82], [0.82, 1], [1, 0.91]],
];

export function createGame(canvas, onUpdate) {
  const context = canvas.getContext('2d');
  const backgroundCanvas = document.createElement('canvas');
  const backgroundContext = backgroundCanvas.getContext('2d');
  let frameId = null;
  let previousFrameTime = null;
  let bonusUiElapsed = 0;
  let lastBonusTimerKey = '';
  const bonuses = createBonusSystem();
  const state = {
    width: 0,
    height: 0,
    paddle: { x: 0, y: 0, width: 104, height: 10, speed: 6 },
    ball: { x: 0, y: 0, radius: 5, vx: 0, vy: 0 },
    balls: [],
    bricks: [],
    popups: [],
    score: 0,
    gameTimeMs: 0,
    level: 1,
    lives: 3,
    running: false,
    launched: false,
    left: false,
    right: false,
    pointerX: null,
  };

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    const pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);

    canvas.width = Math.round(bounds.width * pixelRatio);
    canvas.height = Math.round(bounds.height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    state.width = bounds.width;
    state.height = bounds.height;
    drawBackgroundCache(pixelRatio);
    state.paddle.y = state.height - 34;
    state.paddle.x = clamp(state.paddle.x || (state.width - state.paddle.width) / 2, 0, state.width - state.paddle.width);

    if (state.bricks.length === 0) buildBricks();
    else layoutLevelBricks(state.bricks, state.width);

    if (!state.running) resetBall();
    draw();
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function resetBall() {
    state.ball.x = state.paddle.x + state.paddle.width / 2;
    state.ball.y = state.paddle.y - state.ball.radius - 2;
  }

  function createBall() {
    return { x: 0, y: 0, radius: 5, vx: 0, vy: 0 };
  }

  function splitBalls(multiplier) {
    const originals = [...state.balls];
    for (const ball of originals) {
      for (let index = 1; index < multiplier; index += 1) {
        if (state.balls.length >= MAX_BALLS) return;
        const angle = multiplier === 3 ? (index === 1 ? -0.55 : 0.55) : 0.5;
        const speed = Math.hypot(ball.vx, ball.vy);
        const direction = Math.atan2(ball.vy, ball.vx) + angle;
        const offset = ball.radius * 1.25;
        state.balls.push({
          x: ball.x - Math.sin(direction) * offset,
          y: ball.y + Math.cos(direction) * offset,
          radius: ball.radius,
          vx: Math.cos(direction) * speed,
          vy: Math.sin(direction) * speed,
        });
      }
    }
  }

  function buildBricks() {
    state.bricks = createLevelBricks(state.level, state.width);
    markBonusBricks(state.bricks, state.level);
  }

  function start() {
    const roundEnded = state.lives === 0 || !state.bricks.some((brick) => brick.alive);
    if (roundEnded) resetRound();

    if (state.balls.length === 0) {
      state.ball = createBall();
      state.balls = [state.ball];
    }
    state.ball = state.balls[0];
    resetBall();
    state.launched = false;
    resume();
  }

  function launchBall() {
    if (!state.running || state.launched) return false;
    state.launched = true;
    setInitialBallDirection();
    return true;
  }

  function newGame() {
    state.running = false;
    cancelAnimationFrame(frameId);
    frameId = null;
    resetRound();
    start();
  }

  function resetRound() {
    state.score = 0;
    state.gameTimeMs = 0;
    state.level = 1;
    state.lives = 3;
    state.popups = [];
    state.ball = createBall();
    state.balls = [state.ball];
    bonuses.reset();
    publishBonusTimers(true);
    buildBricks();
    onUpdate({ score: state.score, lives: state.lives, level: state.level, gameTime: 0 });
  }

  function setInitialBallDirection() {
    const horizontalDirection = Math.random() > 0.5 ? 1 : -1;
    const speed = getLevelConfig(state.level).speedMultiplier;
    state.ball.vx = horizontalDirection * BALL_START.horizontalSpeed * speed;
    state.ball.vy = -BALL_START.verticalSpeed * speed;
  }

  function resume() {
    if (state.running) return;
    state.running = true;
    previousFrameTime = null;
    frameId = requestAnimationFrame(tick);
  }

  function setPaused(paused) {
    if (!paused) {
      resume();
      return;
    }

    state.running = false;
    cancelAnimationFrame(frameId);
    frameId = null;
  }

  function move(direction) {
    state.left = direction < 0;
    state.right = direction > 0;
  }

  function aim(clientX) {
    if (clientX === null) {
      state.pointerX = null;
      return;
    }

    state.pointerX = clientX - canvas.getBoundingClientRect().left;
  }

  function tick(timestamp) {
    frameId = null;
    if (!state.running) return;
    const elapsed = previousFrameTime === null ? FRAME_DURATION : timestamp - previousFrameTime;
    const frameScale = clamp(elapsed / FRAME_DURATION, 0, 2);
    previousFrameTime = timestamp;
    state.gameTimeMs += elapsed;
    update(frameScale);
    updateBrickEffects(frameScale);
    updatePopups(frameScale);
    bonuses.update(elapsed, state.height);
    const ballBonus = bonuses.collect(state.paddle);
    if (ballBonus) splitBalls(ballBonus === 'triple' ? 3 : 2);
    bonusUiElapsed += elapsed;
    if (bonusUiElapsed >= 100) {
      bonusUiElapsed = 0;
      publishBonusTimers();
    }
    if (Math.floor((state.gameTimeMs - elapsed) / 1000) !== Math.floor(state.gameTimeMs / 1000)) {
      onUpdate({ gameTime: Math.floor(state.gameTimeMs / 1000) });
    }
    draw();
    if (state.running) frameId = requestAnimationFrame(tick);
  }

  function update(frameScale) {
    updatePaddle(frameScale);
    updateBall(frameScale);
  }

  function updatePaddle(frameScale) {
    state.paddle.width = bonuses.effects.expand > 0 ? 150 : 104;
    if (state.pointerX !== null) state.paddle.x = state.pointerX - state.paddle.width / 2;
    else if (state.left) state.paddle.x -= state.paddle.speed * frameScale;
    else if (state.right) state.paddle.x += state.paddle.speed * frameScale;

    state.paddle.x = clamp(state.paddle.x, 0, state.width - state.paddle.width);
  }

  function updateBrickEffects(frameScale) {
    for (const brick of state.bricks) {
      if (brick.fade > 0) brick.fade = Math.max(0, brick.fade - frameScale / BRICK_FADE_FRAMES);
    }
  }

  function updateBall(frameScale) {
    if (!state.launched) {
      resetBall();
      return;
    }
    const speedFactor = bonuses.effects.slow > 0 ? 0.7 : 1;
    const startingLevel = state.level;
    for (const ball of [...state.balls]) {
      if (!state.balls.includes(ball)) continue;
      state.ball = ball;
      const distance = Math.max(Math.abs(ball.vx), Math.abs(ball.vy)) * frameScale * speedFactor;
      const steps = Math.max(1, Math.ceil(distance / Math.max(2, ball.radius * 0.6)));
      const stepScale = frameScale / steps;
      for (let step = 0; step < steps; step += 1) {
        const previousX = ball.x;
        const previousY = ball.y;
        ball.x += ball.vx * stepScale * speedFactor;
        ball.y += ball.vy * stepScale * speedFactor;
        bounceOffWalls();
        bounceOffPaddle();
        checkBrickCollisions(previousX, previousY);
        checkMissedBall();
        if (!state.running || state.level !== startingLevel || !state.balls.includes(ball)) break;
      }
      if (!state.running || state.level !== startingLevel) break;
    }
    state.ball = state.balls[0] ?? state.ball;
  }

  function bounceOffWalls() {
    if (state.ball.x < state.ball.radius || state.ball.x > state.width - state.ball.radius) {
      state.ball.vx *= -1;
    }
    if (state.ball.y < state.ball.radius) state.ball.vy = Math.abs(state.ball.vy);
  }

  function bounceOffPaddle() {
    const { ball, paddle } = state;
    const overlapsPaddle = ball.x >= paddle.x && ball.x <= paddle.x + paddle.width;
    const touchesPaddle = ball.y + ball.radius >= paddle.y && ball.y < paddle.y + paddle.height;
    if (ball.vy <= 0 || !overlapsPaddle || !touchesPaddle) return;

    const offset = (ball.x - (paddle.x + paddle.width / 2)) / (paddle.width / 2);
    const levelSpeed = getLevelConfig(state.level).speedMultiplier;
    const speed = 6 * levelSpeed;
    ball.vx = offset * 3.5 * levelSpeed;
    ball.vy = -Math.sqrt(speed ** 2 - ball.vx ** 2);
    ball.y = paddle.y - ball.radius;
  }

  function checkBrickCollisions(previousX, previousY) {
    const brick = state.bricks.find((item) => item.alive && ballTouchesBrick(item));
    if (!brick) return;

    const { ball } = state;
    const overlapX = Math.min(ball.x + ball.radius, brick.x + brick.width)
      - Math.max(ball.x - ball.radius, brick.x);
    const overlapY = Math.min(ball.y + ball.radius, brick.y + brick.height)
      - Math.max(ball.y - ball.radius, brick.y);
    const crossedHorizontalFace = previousX + ball.radius <= brick.x || previousX - ball.radius >= brick.x + brick.width;
    const hitHorizontalFace = crossedHorizontalFace && overlapX <= overlapY && Math.abs(ball.vx) > 0.01;

    if (hitHorizontalFace) {
      if (ball.vx > 0) ball.x = brick.x - ball.radius;
      else if (ball.vx < 0) ball.x = brick.x + brick.width + ball.radius;
      ball.vx *= -1;
    } else {
      if (ball.vy > 0) ball.y = brick.y - ball.radius;
      else if (ball.vy < 0) ball.y = brick.y + brick.height + ball.radius;
      ball.vy *= -1;
    }

    if (!brick.indestructible) {
      brick.hits -= 1;
      if (brick.hits > 0 && brick.maxHits > 1) brick.cracked = true;
      if (brick.hits <= 0) {
        brick.alive = false;
        brick.fade = 1;
      }
    }
    let won = false;
    if (!brick.alive) {
      state.score += brick.points;
      state.popups.push({ x: brick.x + brick.width / 2, y: brick.y, points: brick.points, framesLeft: POPUP_DURATION });
      bonuses.drop(brick);
      won = !state.bricks.some((item) => item.alive && !item.indestructible);
    }
    if (won) {
      const completedLevel = state.level;
      advanceLevel();
      state.running = false;
      onUpdate({ levelComplete: true, completedLevel, level: state.level, score: state.score, lives: state.lives });
    }
    const brickHitType = brick.indestructible ? 'metal' : brick.maxHits > 1 ? 'glass' : 'normal';
    onUpdate({ score: state.score, lives: state.lives, brickHit: true, brickHitType, level: state.level, levelUp: won, gameTime: Math.floor(state.gameTimeMs / 1000) });
  }

  function advanceLevel() {
    state.level += 1;
    state.ball = state.balls[0] ?? state.ball;
    state.balls = [state.ball];
    state.launched = false;
    bonuses.reset();
    publishBonusTimers(true);
    state.paddle.width = 104;
    state.paddle.x = clamp(state.paddle.x, 0, state.width - state.paddle.width);
    buildBricks();
    resetBall();
  }

  function skipLevel() {
    if (!state.running || state.lives <= 0) return false;
    advanceLevel();
    onUpdate({ score: state.score, lives: state.lives, level: state.level, levelUp: true });
    return true;
  }

  function ballTouchesBrick(brick) {
    const { ball } = state;
    return ball.x + ball.radius > brick.x
      && ball.x - ball.radius < brick.x + brick.width
      && ball.y + ball.radius > brick.y
      && ball.y - ball.radius < brick.y + brick.height;
  }

  function checkMissedBall() {
    if (state.ball.y - state.ball.radius <= state.height) return;

    state.balls = state.balls.filter((ball) => ball !== state.ball);
    if (state.balls.length > 0) {
      state.ball = state.balls[0];
      return;
    }

    state.lives -= 1;
    if (state.lives === 0) {
      state.running = false;
      onUpdate({ over: true, score: state.score, lives: state.lives, gameTime: Math.floor(state.gameTimeMs / 1000) });
      return;
    }

    onUpdate({ score: state.score, lives: state.lives, lostLife: true, gameTime: Math.floor(state.gameTimeMs / 1000) });
    state.ball = createBall();
    state.balls = [state.ball];
    state.launched = false;
    resetBall();
  }

  function draw() {
    drawBackground();
    drawBricks();
    drawPaddle();
    for (const ball of state.balls) drawBall(ball);
    if (state.running && !state.launched) drawLaunchHint();
    drawScorePopups();
    bonuses.draw(context);
  }

  function drawBackground() {
    context.drawImage(backgroundCanvas, 0, 0, state.width, state.height);
  }

  function drawBackgroundCache(pixelRatio) {
    backgroundCanvas.width = canvas.width;
    backgroundCanvas.height = canvas.height;
    backgroundContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    backgroundContext.fillStyle = '#101d30';
    backgroundContext.fillRect(0, 0, state.width, state.height);
    backgroundContext.fillStyle = '#ffffff12';

    for (let y = 16; y < state.height; y += 24) {
      for (let x = 16; x < state.width; x += 24) backgroundContext.fillRect(x, y, 1, 1);
    }
  }

  function drawBricks() {
    for (const brick of state.bricks) {
      if (!brick.alive && !brick.fade) continue;
      const fade = brick.fade ?? 1;
      const scale = 0.72 + fade * 0.28;
      context.save();
      context.globalAlpha = fade;
      context.translate(brick.x + brick.width / 2, brick.y + brick.height / 2);
      context.scale(scale, scale);
      context.translate(-(brick.x + brick.width / 2), -(brick.y + brick.height / 2));
      context.fillStyle = '#07101c';
      context.fillRect(brick.x + 1, brick.y + 1, brick.width, brick.height);
      context.fillStyle = brick.color;
      context.shadowColor = brick.indestructible ? '#c1e2ff' : brick.color;
      context.shadowBlur = 4;
      context.fillRect(brick.x, brick.y, brick.width - 1, brick.height - 1);
      context.shadowBlur = 0;
      if (brick.indestructible) drawMetalDetails(brick);
      context.fillStyle = '#ffffff55';
      context.fillRect(brick.x + 1, brick.y + 1, brick.width - 3, 2);
      if (brick.maxHits > 1) drawReinforcedGlow(brick);
      if (brick.cracked) drawBrickCracks(brick);
      if (brick.bonusType) {
        const badgeColor = BONUS_BADGE_COLORS[brick.bonusType];
        const badgeX = brick.x + brick.width - 15;
        context.save();
        context.shadowColor = badgeColor;
        context.shadowBlur = 7;
        context.fillStyle = '#07101c';
        context.fillRect(badgeX, brick.y + 2, 13, 12);
        context.fillStyle = badgeColor;
        context.fillRect(badgeX + 1, brick.y + 1, 11, 10);
        context.restore();
        context.fillStyle = '#07101c';
        context.font = 'bold 9px Arial';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(BONUS_BADGE_LABELS[brick.bonusType], badgeX + 6.5, brick.y + 6.5);
      }
      context.restore();
    }
  }

  function drawPaddle() {
    context.save();
    if (!state.launched) context.globalAlpha = 0.62;
    context.shadowColor = '#27c4c2';
    context.shadowBlur = 9;
    context.fillStyle = '#27c4c2';
    context.fillRect(state.paddle.x, state.paddle.y, state.paddle.width, state.paddle.height);
    context.shadowBlur = 0;
    context.fillStyle = '#8ffff0';
    context.fillRect(state.paddle.x, state.paddle.y, state.paddle.width, 2);
    context.restore();
  }

  function drawLaunchHint() {
    context.save();
    context.fillStyle = '#ffffffb8';
    context.font = '12px Tahoma, Arial, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'bottom';
    context.fillText('Щёлкните, чтобы запустить мяч', state.width / 2, state.paddle.y - 20);
    context.restore();
  }

  function drawBrickCracks(brick) {
    const x = brick.x;
    const y = brick.y;
    const w = brick.width;
    const h = brick.height;
    context.save();
    context.lineCap = 'round';
    context.lineJoin = 'round';
    for (const [color, lineWidth] of [['#351b20', 2], ['#ffffffa8', 0.7]]) {
      context.strokeStyle = color;
      context.lineWidth = lineWidth;
      for (const points of BRICK_CRACK_PATHS) {
        context.beginPath();
        context.moveTo(x + points[0][0] * w, y + points[0][1] * h);
        for (let index = 1; index < points.length; index += 1) {
          context.lineTo(x + points[index][0] * w, y + points[index][1] * h);
        }
        context.stroke();
      }
    }
    context.restore();
  }

  function drawReinforcedGlow(brick) {
    context.save();
    context.shadowColor = '#8ffff0';
    context.shadowBlur = 9;
    context.strokeStyle = '#bafff7';
    context.lineWidth = 2;
    context.strokeRect(brick.x + 1, brick.y + 1, brick.width - 3, brick.height - 3);
    context.shadowBlur = 0;
    context.strokeStyle = '#ffffff';
    context.lineWidth = 0.75;
    context.strokeRect(brick.x + 2, brick.y + 2, brick.width - 5, brick.height - 5);
    context.restore();
  }

  function drawMetalDetails(brick) {
    context.save();
    context.strokeStyle = '#dce6ef';
    context.lineWidth = 1;
    context.strokeRect(brick.x + 2, brick.y + 2, brick.width - 5, brick.height - 5);
    context.fillStyle = '#526273';
    context.fillRect(brick.x + 4, brick.y + 4, 2, 2);
    context.fillRect(brick.x + brick.width - 7, brick.y + brick.height - 6, 2, 2);
    context.restore();
  }

  function drawBall(ball) {
    context.save();
    context.shadowColor = '#ffffff';
    context.shadowBlur = 10;
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawScorePopups() {
    for (const popup of state.popups) {
      if (popup.framesLeft <= 0) continue;
      context.save();
      context.globalAlpha = popup.framesLeft / POPUP_DURATION;
      context.font = 'bold 11px "Courier New", monospace';
      context.textAlign = 'center';
      context.lineWidth = 3;
      context.strokeStyle = '#101d30';
      context.fillStyle = '#ffe34d';
      context.strokeText(`+${popup.points}`, popup.x, popup.y);
      context.fillText(`+${popup.points}`, popup.x, popup.y);
      context.restore();
    }
  }

  function updatePopups(frameScale) {
    for (let index = state.popups.length - 1; index >= 0; index -= 1) {
      const popup = state.popups[index];
      popup.y -= 0.28 * frameScale;
      popup.framesLeft -= frameScale;
      if (popup.framesLeft <= 0) state.popups.splice(index, 1);
    }
  }

  function publishBonusTimers(force = false) {
    const timers = bonuses.getTimers();
    const key = timers.map((timer) => `${timer.type}:${timer.remaining}:${Math.floor(timer.progress * 10)}`).join('|');
    if (force || key !== lastBonusTimerKey) {
      lastBonusTimerKey = key;
      onUpdate({ bonusTimers: timers });
    }
  }

  window.addEventListener('resize', resize);
  resize();

  return { start, newGame, launchBall, resume, setPaused, move, aim, skipLevel };
}
