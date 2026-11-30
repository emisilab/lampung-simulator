export class Input {
  constructor(canvas) {
    this.held = new Set();
    this.pressed = new Set();
    this.dragX = 0;
    this.dragY = 0;
    this.wheel = 0;
    this.lastDrag = -10;
    let dragging = false;

    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey) return;
      const typing = e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName);
      if (typing) {
        if (e.code === 'Escape' && !e.repeat) this.pressed.add(e.code);
        return;
      }
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.held.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.held.delete(e.code);
      if (e.key === 'Meta') this.held.clear(); // macOS menelan keyup saat Cmd ditahan
    });
    window.addEventListener('blur', () => this.held.clear());
    canvas.addEventListener('pointerdown', (e) => {
      dragging = true;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointerup', () => (dragging = false));
    canvas.addEventListener('pointercancel', () => (dragging = false));
    canvas.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      this.dragX += e.movementX;
      this.dragY += e.movementY;
      this.lastDrag = performance.now() / 1000;
    });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.wheel += e.deltaY;
    }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  down(...codes) {
    return codes.some((c) => this.held.has(c));
  }
  hit(...codes) {
    return codes.some((c) => this.pressed.has(c));
  }
  axis() {
    return {
      x: (this.down('KeyD', 'ArrowRight') ? 1 : 0) - (this.down('KeyA', 'ArrowLeft') ? 1 : 0),
      y: (this.down('KeyW', 'ArrowUp') ? 1 : 0) - (this.down('KeyS', 'ArrowDown') ? 1 : 0),
    };
  }
  endFrame() {
    this.pressed.clear();
    this.dragX = this.dragY = this.wheel = 0;
  }
}
