export function createUI() {
  const elements = {
    score: document.querySelector('#score'),
    gameTime: document.querySelector('#game-time'),
    level: document.querySelector('#level'),
    bonusStatus: document.querySelector('#bonus-status'),
    lives: document.querySelector('#lives'),
    bestScore: document.querySelector('#best-score'),
    overlay: document.querySelector('#game-overlay'),
    overlayKicker: document.querySelector('#overlay-kicker'),
    overlayTitle: document.querySelector('#overlay-title'),
    overlayCopy: document.querySelector('#overlay-copy'),
    startButton: document.querySelector('#start-button'),
    pauseButton: document.querySelector('#pause-button'),
    canvas: document.querySelector('#game-canvas'),
    soundButton: document.querySelector('#sound-button'),
    newGameButton: document.querySelector('#new-game-button'),
    newGameDialog: document.querySelector('#new-game-dialog'),
    confirmNewGameButton: document.querySelector('#confirm-new-game'),
    cancelNewGameButton: document.querySelector('#cancel-new-game'),
  };

  return {
    elements,
    setScore(score) { elements.score.textContent = String(score).padStart(4, '0'); },
    setGameTime(seconds) {
      const hours = Math.floor(seconds / 3600);
      const minutes = Math.floor((seconds % 3600) / 60);
      const remainder = seconds % 60;
      elements.gameTime.textContent = hours > 0
        ? `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`
        : `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
    },
    setLevel(level) { elements.level.textContent = String(level).padStart(2, '0'); },
    setBonusTimers(timers) {
      elements.bonusStatus.replaceChildren(...timers.map((timer) => {
        const chip = document.createElement('div');
        chip.className = 'bonus-timer';
        chip.style.setProperty('--timer-progress', String(timer.progress));
        const icon = document.createElement('strong');
        icon.className = `bonus-timer-icon ${timer.type}`;
        icon.textContent = timer.icon;
        const label = document.createElement('span');
        label.textContent = timer.type === 'expand' ? 'Платформа' : 'Замедление';
        const time = document.createElement('b');
        time.textContent = `${timer.remaining} с`;
        chip.append(icon, label, time);
        return chip;
      }));
    },
    setLives(lives) {
      elements.lives.textContent = `${'♥ '.repeat(lives)}${'♡ '.repeat(3 - lives)}`.trim();
      elements.lives.setAttribute('aria-label', `${lives} ${lives === 1 ? 'жизнь' : 'жизни'}`);
    },
    setBestScore(score) { elements.bestScore.textContent = String(score).padStart(4, '0'); },
    showOverlay({ kicker = 'НОВАЯ ИГРА', title, copy, button = 'Начать игру' }) {
      elements.overlayKicker.textContent = kicker;
      elements.overlayTitle.textContent = title;
      elements.overlayCopy.textContent = copy;
      elements.overlayCopy.hidden = !copy;
      elements.startButton.textContent = button;
      elements.overlay.classList.remove('hidden');
    },
    hideOverlay() { elements.overlay.classList.add('hidden'); },
    setRunning(running) {
      elements.pauseButton.disabled = !running;
    },
  };
}
