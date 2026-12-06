const NEXT_LEVEL_CODE = 'next';

export function registerDevCheats(onNextLevel) {
  let typed = '';

  function handleKeydown(event) {
    const target = event.target;
    if (target instanceof HTMLElement
      && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) {
      typed = '';
      return;
    }

    if (event.key.length !== 1 || !/[a-z]/i.test(event.key)) return;
    typed = `${typed}${event.key.toLowerCase()}`.slice(-NEXT_LEVEL_CODE.length);
    if (typed === NEXT_LEVEL_CODE) {
      typed = '';
      onNextLevel();
    }
  }

  window.addEventListener('keydown', handleKeydown);
  return () => window.removeEventListener('keydown', handleKeydown);
}
