import { createGame } from './game.js';
import { getBestScore, saveBestScore } from './storage.js';
import { createUI } from './ui.js';
import { registerDevCheats } from './dev-cheats.js';

const ui = createUI();
const { elements } = ui;
let game;
let bestScore = getBestScore();
let soundEnabled = true;
let isPaused = false;
let resumeAfterNewGamePrompt = false;
let audioContext;

ui.setBestScore(bestScore);

function showResult(result) {
  if (typeof result.score === 'number') ui.setScore(result.score);
  if (typeof result.gameTime === 'number') ui.setGameTime(result.gameTime);
  if (typeof result.lives === 'number') ui.setLives(result.lives);
  if (typeof result.level === 'number') ui.setLevel(result.level);
  if (Array.isArray(result.bonusTimers)) ui.setBonusTimers(result.bonusTimers);
  if (typeof result.score === 'number' && result.score > bestScore) {
    bestScore = saveBestScore(result.score);
    ui.setBestScore(bestScore);
  }
  if (result.brickHit && soundEnabled) {
    if (result.brickHitType === 'glass') playGlassHitSound();
    else if (result.brickHitType === 'metal') playMetalHitSound();
    else playHitSound();
  }
  if (result.lostLife && soundEnabled) playLostLifeSound();
  if (result.levelComplete) {
    isPaused = true;
    ui.setRunning(false);
    ui.showOverlay({
      kicker: 'УРОВЕНЬ ПРОЙДЕН',
      title: `Уровень ${result.completedLevel} пройден`,
      copy: 'Продолжить?',
      button: 'Продолжить',
    });
  }
  if (result.won) {
    isPaused = false;
    if (soundEnabled) playMelody([523, 659, 784, 1047, 784, 1047]);
    ui.setRunning(false);
    ui.showOverlay({ kicker: 'ПОБЕДА', title: 'Поле очищено', copy: `Счёт: ${result.score}`, button: 'Снова' });
  }
  if (result.over) {
    isPaused = false;
    if (soundEnabled) playMelody([392, 349, 311, 233]);
    ui.setRunning(false);
    ui.showOverlay({ kicker: 'КОНЕЦ ИГРЫ', title: 'Игра окончена', copy: `Счёт: ${result.score}`, button: 'Снова' });
  }
}

function playHitSound() {
  audioContext ??= new AudioContext();
  const oscillator = audioContext.createOscillator();
  const volume = audioContext.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(520, audioContext.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(760, audioContext.currentTime + 0.07);
  volume.gain.setValueAtTime(0.07, audioContext.currentTime);
  volume.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.09);
  oscillator.connect(volume);
  volume.connect(audioContext.destination);
  oscillator.start();
  oscillator.stop(audioContext.currentTime + 0.09);
}

function playGlassHitSound() {
  audioContext ??= new AudioContext();
  const now = audioContext.currentTime;
  playNoiseBurst({ frequency: 1900, duration: 0.16, volumeLevel: 0.12, filterType: 'highpass' });
  [[1420, 0.07], [2180, 0.045], [2870, 0.025]].forEach(([frequency, volumeLevel], index) => {
    const oscillator = audioContext.createOscillator();
    const volume = audioContext.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * 0.68, now + 0.17);
    volume.gain.setValueAtTime(volumeLevel, now);
    volume.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    oscillator.connect(volume);
    volume.connect(audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.19);
  });
}

function playMetalHitSound() {
  audioContext ??= new AudioContext();
  const now = audioContext.currentTime;
  playNoiseBurst({ frequency: 420, duration: 0.1, volumeLevel: 0.1, filterType: 'lowpass' });
  [[125, 0.16], [205, 0.08]].forEach(([frequency, volumeLevel]) => {
    const oscillator = audioContext.createOscillator();
    const volume = audioContext.createGain();
    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * 0.82, now + 0.12);
    volume.gain.setValueAtTime(volumeLevel, now);
    volume.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    oscillator.connect(volume);
    volume.connect(audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.15);
  });
}

function playNoiseBurst({ frequency, duration, volumeLevel, filterType }) {
  const sampleRate = audioContext.sampleRate;
  const buffer = audioContext.createBuffer(1, Math.ceil(sampleRate * duration), sampleRate);
  const samples = buffer.getChannelData(0);
  for (let index = 0; index < samples.length; index += 1) {
    samples[index] = (Math.random() * 2 - 1) * (1 - index / samples.length);
  }

  const source = audioContext.createBufferSource();
  const filter = audioContext.createBiquadFilter();
  const volume = audioContext.createGain();
  filter.type = filterType;
  filter.frequency.setValueAtTime(frequency, audioContext.currentTime);
  volume.gain.setValueAtTime(volumeLevel, audioContext.currentTime);
  volume.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
  source.buffer = buffer;
  source.connect(filter);
  filter.connect(volume);
  volume.connect(audioContext.destination);
  source.start();
  source.stop(audioContext.currentTime + duration);
}

function playLostLifeSound() {
  audioContext ??= new AudioContext();
  const oscillator = audioContext.createOscillator();
  const volume = audioContext.createGain();
  const now = audioContext.currentTime;

  oscillator.type = 'triangle';
  oscillator.frequency.setValueAtTime(360, now);
  oscillator.frequency.exponentialRampToValueAtTime(95, now + 0.32);
  volume.gain.setValueAtTime(0.14, now);
  volume.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
  oscillator.connect(volume);
  volume.connect(audioContext.destination);
  oscillator.start(now);
  oscillator.stop(now + 0.34);
}

function playMelody(frequencies) {
  audioContext ??= new AudioContext();
  const firstNoteTime = audioContext.currentTime;
  const noteLength = 0.2;
  const noteGap = 0.23;

  frequencies.forEach((frequency, index) => {
    const startTime = firstNoteTime + index * noteGap;
    const oscillator = audioContext.createOscillator();
    const volume = audioContext.createGain();

    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(frequency, startTime);
    volume.gain.setValueAtTime(0.001, startTime);
    volume.gain.linearRampToValueAtTime(0.11, startTime + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.001, startTime + noteLength);
    oscillator.connect(volume);
    volume.connect(audioContext.destination);
    oscillator.start(startTime);
    oscillator.stop(startTime + noteLength);
  });
}

function activateAudio() {
  audioContext ??= new AudioContext();
  if (audioContext.state === 'suspended') audioContext.resume();
}

game = createGame(elements.canvas, showResult);
registerDevCheats(() => game.skipLevel());

function startGame() {
  const resuming = isPaused;
  isPaused = false;
  if (soundEnabled) activateAudio();
  ui.hideOverlay();
  ui.setRunning(true);
  if (resuming) game.resume();
  else game.start();
  elements.canvas.focus({ preventScroll: true });
}

function pauseGame() {
  game.setPaused(true);
  isPaused = true;
  ui.setRunning(false);
  ui.showOverlay({ kicker: 'ПАУЗА', title: 'Пауза', copy: '', button: 'Продолжить' });
}

elements.startButton.addEventListener('click', startGame);
elements.pauseButton.addEventListener('click', pauseGame);
elements.newGameButton.addEventListener('click', () => {
  resumeAfterNewGamePrompt = !elements.pauseButton.disabled;
  if (resumeAfterNewGamePrompt) {
    game.setPaused(true);
    isPaused = true;
    ui.setRunning(false);
  }
  elements.newGameDialog.showModal();
});
elements.cancelNewGameButton.addEventListener('click', () => {
  elements.newGameDialog.close();
  if (!resumeAfterNewGamePrompt) return;
  resumeAfterNewGamePrompt = false;
  isPaused = false;
  game.resume();
  ui.setRunning(true);
});
elements.newGameDialog.addEventListener('cancel', (event) => {
  event.preventDefault();
  elements.cancelNewGameButton.click();
});
elements.confirmNewGameButton.addEventListener('click', () => {
  elements.newGameDialog.close();
  resumeAfterNewGamePrompt = false;
  isPaused = false;
  if (soundEnabled) activateAudio();
  ui.hideOverlay();
  ui.setRunning(true);
  game.newGame();
  elements.canvas.focus({ preventScroll: true });
});
elements.canvas.addEventListener('pointermove', (event) => game.aim(event.clientX));
elements.canvas.addEventListener('pointerleave', () => game.aim(null));
elements.canvas.addEventListener('click', () => game.launchBall());
elements.soundButton.addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  if (soundEnabled) activateAudio();
  elements.soundButton.setAttribute('aria-pressed', String(soundEnabled));
  elements.soundButton.textContent = `Звук: ${soundEnabled ? 'вкл.' : 'выкл.'}`;
});
window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  if (key === 'arrowleft' || event.code === 'KeyA') { game.aim(null); game.move(-1); }
  if (key === 'arrowright' || event.code === 'KeyD') { game.aim(null); game.move(1); }
  if (key === ' ' && !elements.overlay.classList.contains('hidden')) startGame();
  else if (key === ' ' && !elements.pauseButton.disabled) pauseGame();
  if (key === 'escape' && !elements.pauseButton.disabled) pauseGame();
});
window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowleft', 'arrowright'].includes(key) || ['KeyA', 'KeyD'].includes(event.code)) game.move(0);
});
