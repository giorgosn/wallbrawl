'use strict';
// The arena editor: draw collision shapes over your real wall.
// Tools: select/move/resize, box, circle, wall (angled), spawns, erase.

const Editor = {
  tool: 'select',
  selected: null,
  drag: null,
  history: [],

  snapshot() {
    this.history.push(JSON.stringify({ shapes: ArenaStore.current.shapes, spawns: ArenaStore.current.spawns }));
    if (this.history.length > 50) this.history.shift();
  },
  undo() {
    const raw = this.history.pop();
    if (!raw) return;
    const d = JSON.parse(raw);
    ArenaStore.current.shapes = d.shapes;
    ArenaStore.current.spawns = d.spawns;
    this.selected = null;
    this.drag = null;
    ArenaStore.save();
  },

  init() {
    document.querySelectorAll('[data-tool]').forEach(btn => {
      btn.addEventListener('click', () => this.setTool(btn.dataset.tool));
    });
    document.querySelectorAll('#toolbar button').forEach(btn => {
      btn.addEventListener('pointerdown', e => e.preventDefault()); // keep focus off buttons
    });
    document.getElementById('btnClear').addEventListener('click', () => {
      if (ArenaStore.current.shapes.length) this.snapshot();
      ArenaStore.current.shapes = [];
      this.selected = null;
      ArenaStore.save();
    });
    document.getElementById('btnDemo').addEventListener('click', () => {
      this.snapshot();
      ArenaStore.current = ArenaStore.demo();
      this.selected = null;
      ArenaStore.save();
      this.syncUI();
    });
    document.getElementById('btnExport').addEventListener('click', () => ArenaStore.export());
    document.getElementById('btnImport').addEventListener('click', () => document.getElementById('importFile').click());
    document.getElementById('importFile').addEventListener('change', e => {
      if (e.target.files[0]) {
        this.snapshot();
        ArenaStore.import(e.target.files[0], () => { this.selected = null; this.syncUI(); });
      }
      e.target.value = '';
    });
    document.getElementById('scale').addEventListener('input', e => {
      ArenaStore.current.playerScale = parseFloat(e.target.value);
      ArenaStore.save();
      document.getElementById('scaleVal').textContent = Number(ArenaStore.current.playerScale).toFixed(2) + 'x';
    });
    document.getElementById('showGeo').addEventListener('change', e => {
      ArenaStore.current.showGeo = e.target.checked;
      ArenaStore.save();
    });
    document.getElementById('btnPlay').addEventListener('click', () => G.startMatch());
    document.getElementById('btnCalib').addEventListener('click', () => G.toggleCalib());
    document.getElementById('btnCalibReset').addEventListener('click', () => Calib.fit());
    const btnFull = document.getElementById('btnFull');
    const fsBlockedMsg = 'Fullscreen is blocked in this embedded preview — press F11, or open the standalone file';
    if (document.fullscreenEnabled === false) { // e.g. sandboxed artifact iframe
      btnFull.style.opacity = '0.45';
      btnFull.title = fsBlockedMsg;
    }
    btnFull.addEventListener('click', () => {
      const blocked = () => G.flashHint(fsBlockedMsg);
      try {
        if (document.fullscreenElement) { document.exitFullscreen(); return; }
        if (document.fullscreenEnabled === false) { blocked(); return; }
        const p = document.documentElement.requestFullscreen();
        if (p && p.catch) p.catch(blocked);
      } catch (e) { blocked(); }
    });
    window.addEventListener('pointerdown', e => this.onDown(e));
    window.addEventListener('pointermove', e => this.onMove(e));
    window.addEventListener('pointerup', () => { this.drag = null; });
    this.syncUI();
  },

  syncUI() {
    document.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === this.tool));
    document.getElementById('scale').value = ArenaStore.current.playerScale;
    document.getElementById('scaleVal').textContent = Number(ArenaStore.current.playerScale).toFixed(2) + 'x';
    document.getElementById('showGeo').checked = !!ArenaStore.current.showGeo;
  },

  setTool(t) {
    this.tool = t;
    this.selected = null;
    this.syncUI();
  },

  world(e) { return Calib.worldFromClient(e.clientX, e.clientY); },

  onDown(e) {
    if (G.state !== 'edit' || Calib.active) return;
    if (e.target.closest('#toolbar')) return;
    const p = this.world(e);
    const shapes = ArenaStore.current.shapes;

    if (this.tool === 'select') {
      if (this.selected) {
        const h = this.handlePos(this.selected);
        if (h && dist2(p.x, p.y, h.x, h.y) < 14 * 14) { this.snapshot(); this.drag = { mode: 'resize' }; return; }
      }
      for (let i = 0; i < 2; i++) { // spawn markers are draggable too
        const [sx, sy] = ArenaStore.current.spawns[i];
        if (dist2(p.x, p.y, sx, sy) < 18 * 18) {
          this.snapshot();
          this.selected = null;
          this.drag = { mode: 'spawn', idx: i };
          return;
        }
      }
      for (let i = shapes.length - 1; i >= 0; i--) {
        if (pointInShape(p.x, p.y, shapes[i], 2)) {
          this.snapshot();
          this.selected = shapes[i];
          this.drag = { mode: 'move', ox: p.x - shapes[i].x, oy: p.y - shapes[i].y };
          return;
        }
      }
      this.selected = null;
    } else if (this.tool === 'erase') {
      for (let i = shapes.length - 1; i >= 0; i--) {
        if (pointInShape(p.x, p.y, shapes[i], 2)) {
          this.snapshot();
          if (shapes[i] === this.selected) this.selected = null;
          shapes.splice(i, 1);
          ArenaStore.save();
          return;
        }
      }
    } else if (this.tool === 'spawn1' || this.tool === 'spawn2') {
      this.snapshot();
      ArenaStore.current.spawns[this.tool === 'spawn1' ? 0 : 1] = [p.x, p.y];
      ArenaStore.save();
    } else {
      this.snapshot();
      let s;
      if (this.tool === 'box') s = { t: 'b', x: p.x, y: p.y, w: 10, h: 10, a: 0 };
      else if (this.tool === 'circle') s = { t: 'c', x: p.x, y: p.y, r: 6 };
      else s = { t: 'b', x: p.x, y: p.y, w: 12, h: 10, a: 0 }; // wall
      shapes.push(s);
      this.selected = s;
      this.drag = { mode: 'create', sx: p.x, sy: p.y, kind: this.tool };
    }
  },

  onMove(e) {
    if (G.state !== 'edit' || !this.drag || Calib.active) return;
    const p = this.world(e), s = this.selected, d = this.drag;
    if (d.mode === 'spawn') {
      ArenaStore.current.spawns[d.idx] = [clamp(p.x, 10, W - 10), clamp(p.y, 10, H - 10)];
      ArenaStore.save();
      return;
    }
    if (!s) return;
    if (d.mode === 'create') {
      if (d.kind === 'box') {
        s.x = (d.sx + p.x) / 2; s.y = (d.sy + p.y) / 2;
        s.w = Math.max(10, Math.abs(p.x - d.sx));
        s.h = Math.max(10, Math.abs(p.y - d.sy));
      } else if (d.kind === 'circle') {
        s.r = Math.max(6, Math.hypot(p.x - d.sx, p.y - d.sy));
      } else {
        s.x = (d.sx + p.x) / 2; s.y = (d.sy + p.y) / 2;
        s.w = Math.max(12, Math.hypot(p.x - d.sx, p.y - d.sy));
        s.h = 10;
        s.a = Math.atan2(p.y - d.sy, p.x - d.sx);
      }
    } else if (d.mode === 'move') {
      s.x = p.x - d.ox;
      s.y = p.y - d.oy;
    } else if (d.mode === 'resize') {
      if (s.t === 'c') {
        s.r = Math.max(6, Math.hypot(p.x - s.x, p.y - s.y));
      } else {
        const ca = Math.cos(-(s.a || 0)), sa = Math.sin(-(s.a || 0));
        const lx = (p.x - s.x) * ca - (p.y - s.y) * sa;
        const ly = (p.x - s.x) * sa + (p.y - s.y) * ca;
        s.w = Math.max(10, Math.abs(lx) * 2);
        s.h = Math.max(8, Math.abs(ly) * 2);
      }
    }
    ArenaStore.save();
  },

  key(e) {
    if (G.state !== 'edit' || Calib.active) return;
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { this.undo(); return; }
    const tools = { KeyV: 'select', KeyB: 'box', KeyO: 'circle', KeyW: 'wall', KeyX: 'erase', Digit1: 'spawn1', Digit2: 'spawn2' };
    if (!e.ctrlKey && !e.metaKey && tools[e.code]) { this.setTool(tools[e.code]); return; }
    const s = this.selected;
    if (!s) return;
    if (e.code === 'Delete' || e.code === 'Backspace') {
      this.snapshot();
      const i = ArenaStore.current.shapes.indexOf(s);
      if (i >= 0) ArenaStore.current.shapes.splice(i, 1);
      this.selected = null;
      ArenaStore.save();
    }
    if (s.t === 'b' && (e.code === 'KeyQ' || e.code === 'KeyE')) {
      s.a = (s.a || 0) + (e.code === 'KeyE' ? 1 : -1) * Math.PI / 60;
      ArenaStore.save();
    }
  },

  handlePos(s) {
    if (s.t === 'c') return { x: s.x + s.r, y: s.y };
    const a = s.a || 0;
    const ca = Math.cos(a), sa = Math.sin(a);
    return {
      x: s.x + (s.w / 2) * ca - (s.h / 2) * sa,
      y: s.y + (s.w / 2) * sa + (s.h / 2) * ca,
    };
  },

  draw(ctx) {
    const a = ArenaStore.current;
    ctx.save();
    ctx.strokeStyle = 'rgba(60,220,255,0.5)';
    ctx.setLineDash([10, 8]);
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, W - 2, H - 2);
    ctx.setLineDash([]);
    for (const s of a.shapes) drawShape(ctx, s, s === this.selected ? 1 : 0.55, s === this.selected);
    if (this.selected) {
      const h = this.handlePos(this.selected);
      ctx.fillStyle = '#fff';
      ctx.fillRect(h.x - 5, h.y - 5, 10, 10);
    }
    a.spawns.forEach(([x, y], i) => {
      ctx.strokeStyle = ctx.fillStyle = PLAYER_COLORS[i];
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 14, 0, TAU);
      ctx.stroke();
      ctx.font = 'bold 13px system-ui,sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), x, y + 0.5);
    });
    ctx.restore();
  },
};

function drawShape(ctx, s, alpha, selected) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = selected ? '#ffffff' : '#3cdcff';
  ctx.fillStyle = 'rgba(60,220,255,0.10)';
  ctx.lineWidth = 2;
  if (s.t === 'c') {
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, TAU);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.translate(s.x, s.y);
    ctx.rotate(s.a || 0);
    ctx.fillRect(-s.w / 2, -s.h / 2, s.w, s.h);
    ctx.strokeRect(-s.w / 2, -s.h / 2, s.w, s.h);
  }
  ctx.restore();
}
