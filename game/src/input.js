// Keyboard + mouse input, normalised into one intent object the physics
// reads each frame. Edge-triggered actions (item, pause, restart, mute,
// confirm) are queued as one-frame flags so a tap is never missed.

export function createInput(canvas) {
  const keys = new Set();
  const intent = {
    steer: 0, // -1 left .. 1 right, keyboard and mouse blended
    accelerate: false,
    brake: false,
    drift: false,
    useItem: false,
    pause: false,
    restart: false,
    mute: false,
    confirm: false,
    pointerDown: false,
    pointerX: 0.5, // fraction of canvas width
    pointerY: 0.5,
    clicked: false,
  };

  const steerKeys = () => {
    let steer = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) steer -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) steer += 1;
    return steer;
  };

  function refreshHeld() {
    intent.accelerate = keys.has('ArrowUp') || keys.has('KeyW');
    intent.brake = keys.has('ArrowDown') || keys.has('KeyS');
    intent.drift = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Space');
    let steer = steerKeys();
    if (steer === 0 && intent.pointerDown) {
      // Drag-steer assist: pull toward where the pointer is held.
      const centred = (intent.pointerX - 0.5) * 2;
      if (Math.abs(centred) > 0.08) steer = Math.max(-1, Math.min(1, centred * 1.4));
    }
    intent.steer = steer;
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'KeyE' || event.code === 'KeyX' || event.code === 'KeyF') intent.useItem = true;
    if (event.code === 'KeyP' || event.code === 'Escape') intent.pause = true;
    if (event.code === 'KeyR') intent.restart = true;
    if (event.code === 'KeyM') intent.mute = true;
    if (event.code === 'Enter' || event.code === 'Space') intent.confirm = true;
    refreshHeld();
  });

  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    refreshHeld();
  });

  window.addEventListener('blur', () => {
    keys.clear();
    intent.pointerDown = false;
    refreshHeld();
  });

  function pointerPosition(event) {
    const rect = canvas.getBoundingClientRect();
    intent.pointerX = (event.clientX - rect.left) / rect.width;
    intent.pointerY = (event.clientY - rect.top) / rect.height;
  }

  canvas.addEventListener('pointerdown', (event) => {
    pointerPosition(event);
    intent.pointerDown = true;
    intent.clicked = true;
    intent.confirm = true;
    canvas.setPointerCapture(event.pointerId);
    refreshHeld();
  });

  canvas.addEventListener('pointermove', (event) => {
    pointerPosition(event);
    if (intent.pointerDown) refreshHeld();
  });

  function pointerEnd() {
    intent.pointerDown = false;
    refreshHeld();
  }
  canvas.addEventListener('pointerup', pointerEnd);
  canvas.addEventListener('pointercancel', pointerEnd);

  return {
    intent,
    // Called once per frame by the game loop after intents are consumed.
    endFrame() {
      intent.useItem = false;
      intent.pause = false;
      intent.restart = false;
      intent.mute = false;
      intent.confirm = false;
      intent.clicked = false;
    },
    // A click during the race fires the held item; a drag steers instead.
    // The game distinguishes them by how long the pointer stayed down.
    pressUseItem() {
      intent.useItem = true;
    },
  };
}
