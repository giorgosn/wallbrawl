'use strict';
// Custom head photos: per-player uploaded images, circle-cropped onto the stick figure.
// Stored in localStorage as small square data URLs, separate from the arena.

const Heads = {
  KEY: 'wallbrawl_heads',
  SIZE: 192, // stored resolution (square px) — keeps localStorage small
  urls: [null, null],
  imgs: [null, null],

  load() {
    try {
      const raw = localStorage.getItem(this.KEY);
      if (raw) JSON.parse(raw).forEach((u, i) => { if (u && i < 2) this.set(i, u, true); });
    } catch (e) {}
  },
  save() {
    try { localStorage.setItem(this.KEY, JSON.stringify(this.urls)); } catch (e) {}
  },
  set(idx, dataUrl, skipSave) {
    const img = new Image();
    img.onload = () => { this.imgs[idx] = img; };
    img.src = dataUrl;
    this.urls[idx] = dataUrl;
    if (!skipSave) this.save();
  },
  clear(idx) {
    this.urls[idx] = null;
    this.imgs[idx] = null;
    this.save();
  },
  // Read a photo, center-crop to a square, downscale, store.
  fromFile(idx, file, onDone) {
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        const side = Math.min(img.width, img.height);
        const c = document.createElement('canvas');
        c.width = c.height = this.SIZE;
        c.getContext('2d').drawImage(img,
          (img.width - side) / 2, (img.height - side) / 2, side, side,
          0, 0, this.SIZE, this.SIZE);
        const keepAlpha = file.type === 'image/png' || file.type === 'image/webp';
        this.set(idx, keepAlpha ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.85));
        if (onDone) onDone();
      };
      img.onerror = () => G.flashHint('Could not read that image');
      img.src = r.result;
    };
    r.readAsDataURL(file);
  },
};
