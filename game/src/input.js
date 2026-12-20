export function makeInput() {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    throttleUp: false,
    throttleDown: false,
    mute: false,
    mutePressed: false,
  };
}

export function attachInput(canvas, input) {
  const down = (e) => {
    switch (e.code) {
      case 'ArrowLeft':
      case 'KeyA':
        input.left = true;
        e.preventDefault();
        break;
      case 'ArrowRight':
      case 'KeyD':
        input.right = true;
        e.preventDefault();
        break;
      case 'ArrowUp':
      case 'KeyW':
        input.up = true;
        e.preventDefault();
        break;
      case 'ArrowDown':
      case 'KeyS':
        input.down = true;
        e.preventDefault();
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        input.throttleUp = true;
        e.preventDefault();
        break;
      case 'ControlLeft':
      case 'ControlRight':
        input.throttleDown = true;
        e.preventDefault();
        break;
      case 'KeyM':
        if (!e.repeat) {
          input.mute = !input.mute;
          input.mutePressed = true;
        }
        e.preventDefault();
        break;
      default:
        break;
    }
  };

  const up = (e) => {
    switch (e.code) {
      case 'ArrowLeft':
      case 'KeyA':
        input.left = false;
        e.preventDefault();
        break;
      case 'ArrowRight':
      case 'KeyD':
        input.right = false;
        e.preventDefault();
        break;
      case 'ArrowUp':
      case 'KeyW':
        input.up = false;
        e.preventDefault();
        break;
      case 'ArrowDown':
      case 'KeyS':
        input.down = false;
        e.preventDefault();
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        input.throttleUp = false;
        e.preventDefault();
        break;
      case 'ControlLeft':
      case 'ControlRight':
        input.throttleDown = false;
        e.preventDefault();
        break;
      default:
        break;
    }
  };

  const onWheel = (e) => {
    if (e.deltaY < 0) {
      input.throttleUp = true;
      input.throttleDown = false;
    } else if (e.deltaY > 0) {
      input.throttleDown = true;
      input.throttleUp = false;
    }
    e.preventDefault();
    clearTimeout(onWheel._t);
    onWheel._t = setTimeout(() => {
      input.throttleUp = false;
      input.throttleDown = false;
    }, 80);
  };

  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  const target = canvas || window;
  target.addEventListener('wheel', onWheel, { passive: false });

  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
    target.removeEventListener('wheel', onWheel);
  };
}
