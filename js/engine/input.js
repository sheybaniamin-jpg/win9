// ============================================================
// INPUT — pointer-lock mouse look, keyboard edges, wheel, gamepad-ready
// ============================================================

export class InputManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();          // currently held (event.code)
    this.pressedEdges = new Set();  // pressed this frame
    this.releasedEdges = new Set();
    this.mouse = { dx: 0, dy: 0, buttons: new Set(), pressedButtons: new Set(), wheel: 0 };
    this.locked = false;
    this.enabled = true;

    this._onKeyDown = (e) => {
      if (!this.enabled) return;
      if (e.code === 'Tab' || e.code === 'F1') e.preventDefault();
      if (!this.keys.has(e.code)) this.pressedEdges.add(e.code);
      this.keys.add(e.code);
    };
    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
      this.releasedEdges.add(e.code);
    };
    this._onMouseMove = (e) => {
      if (!this.locked || !this.enabled) return;
      this.mouse.dx += e.movementX;
      this.mouse.dy += e.movementY;
    };
    this._onMouseDown = (e) => {
      if (!this.enabled) return;
      this.mouse.buttons.add(e.button);
      this.mouse.pressedButtons.add(e.button);
    };
    this._onMouseUp = (e) => { this.mouse.buttons.delete(e.button); };
    this._onWheel = (e) => { if (this.locked) this.mouse.wheel += Math.sign(e.deltaY); };
    this._onLockChange = () => {
      this.locked = document.pointerLockElement === this.canvas;
      if (!this.locked) { this.keys.clear(); this.mouse.buttons.clear(); }
      this.onLockChange?.(this.locked);
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    window.addEventListener('wheel', this._onWheel, { passive: true });
    window.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', this._onLockChange);
  }

  requestLock() { this.canvas.requestPointerLock?.(); }
  exitLock() { document.exitPointerLock?.(); }

  isDown(code) { return this.keys.has(code); }
  pressed(code) { return this.pressedEdges.has(code); }
  released(code) { return this.releasedEdges.has(code); }
  mouseDown(btn = 0) { return this.mouse.buttons.has(btn); }
  mousePressed(btn = 0) { return this.mouse.pressedButtons.has(btn); }

  // Consume per-frame accumulators — call at END of frame
  endFrame() {
    this.pressedEdges.clear();
    this.releasedEdges.clear();
    this.mouse.pressedButtons.clear();
    this.mouse.dx = 0; this.mouse.dy = 0; this.mouse.wheel = 0;
  }
}
