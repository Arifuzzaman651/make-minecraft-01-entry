// Keyboard and mouse: pointer lock, movement intent, mining and placing, the
// gravity flip key and the hotbar.

export class Input {
  constructor(canvas, handlers = {}) {
    this.canvas = canvas;
    this.handlers = handlers;
    this.keys = new Set();
    this.dx = 0;
    this.dy = 0;
    this.mining = false;
    this.jumpQueued = false;
    this.flipQueued = false;
    this.placeQueued = false;
    this.locked = false;

    window.addEventListener('keydown', (event) => this.onKeyDown(event));
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    canvas.addEventListener('mousedown', (event) => this.onMouseDown(event));
    window.addEventListener('mouseup', (event) => this.onMouseUp(event));
    window.addEventListener('mousemove', (event) => this.onMouseMove(event));
    window.addEventListener('wheel', (event) => this.onWheel(event), { passive: true });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      this.handlers.onLockChange?.(this.locked);
    });
  }

  requestLock() {
    if (document.pointerLockElement !== this.canvas) this.canvas.requestPointerLock?.();
  }

  releaseLock() {
    if (document.pointerLockElement === this.canvas) document.exitPointerLock?.();
  }

  onKeyDown(event) {
    if (event.code === 'Tab') event.preventDefault();
    this.keys.add(event.code);
    if (event.code === 'Space') {
      this.jumpQueued = true;
      event.preventDefault();
    }
    if (event.code === 'KeyF' || event.code === 'KeyQ') {
      this.flipQueued = true;
    }
    if (/^Digit[1-5]$/.test(event.code)) {
      this.handlers.onSelect?.(Number(event.code.slice(5)) - 1);
    }
    if (event.code === 'KeyR') this.handlers.onRestart?.();
    if (event.code === 'KeyE') this.handlers.onUse?.();
    this.handlers.onAnyKey?.(event.code);
  }

  onMouseDown(event) {
    if (!this.locked) {
      this.handlers.onCanvasClick?.();
      return;
    }
    if (event.button === 0) this.mining = true;
    if (event.button === 2) this.placeQueued = true;
  }

  onMouseUp(event) {
    if (event.button === 0) this.mining = false;
  }

  onMouseMove(event) {
    if (!this.locked) return;
    this.dx += event.movementX || 0;
    this.dy += event.movementY || 0;
  }

  onWheel(event) {
    if (!this.locked) return;
    this.handlers.onScroll?.(Math.sign(event.deltaY));
  }

  wishDirection(yaw) {
    const forward = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const strafe = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
    if (forward === 0 && strafe === 0) return { x: 0, z: 0 };
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    // yaw 0 looks toward -Z
    let x = -sin * forward + cos * strafe;
    let z = -cos * forward - sin * strafe;
    const len = Math.hypot(x, z) || 1;
    x /= len;
    z /= len;
    return { x, z };
  }

  takeJump() {
    if (!this.jumpQueued) return false;
    this.jumpQueued = false;
    return true;
  }

  takeFlip() {
    if (!this.flipQueued) return false;
    this.flipQueued = false;
    return true;
  }

  takePlace() {
    if (!this.placeQueued) return false;
    this.placeQueued = false;
    return true;
  }

  takeLook() {
    const look = { dx: this.dx, dy: this.dy };
    this.dx = 0;
    this.dy = 0;
    return look;
  }
}
