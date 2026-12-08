import * as THREE from 'three';

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean.padEnd(6, '8');
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

/**
 * Generates an organic facial skin albedo texture with subtle warm cheek blush,
 * nose-bridge warmth, soft eye-socket ambient shading, and delicate micro-grain.
 */
export function createSkinAlbedoTexture(
  skinHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const base = hexToRgb(skinHex);
  ctx.fillStyle = `rgb(${base.r}, ${base.g}, ${base.b})`;
  ctx.fillRect(0, 0, size, size);

  // Subtle vertical warmth gradient (cooler forehead, warmer mid-face, slightly shaded jaw)
  const vGrad = ctx.createLinearGradient(0, 0, 0, size);
  vGrad.addColorStop(0, 'rgba(255, 240, 228, 0.08)');
  vGrad.addColorStop(0.45, 'rgba(230, 145, 130, 0.07)');
  vGrad.addColorStop(0.75, 'rgba(180, 115, 95, 0.06)');
  vGrad.addColorStop(1, 'rgba(90, 55, 45, 0.16)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, size, size);

  // Soft rose cheek blush (UV front center sits around x=0.5 on SphereGeometry rotated)
  const drawBlush = (cx: number, cy: number, rx: number, ry: number, alpha: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
    g.addColorStop(0, `rgba(218, 108, 102, ${alpha})`);
    g.addColorStop(0.6, `rgba(212, 118, 110, ${alpha * 0.45})`);
    g.addColorStop(1, 'rgba(212, 118, 110, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Cheekbone blush zones + nose bridge warmth
  drawBlush(size * 0.43, size * 0.54, 42, 26, 0.2);
  drawBlush(size * 0.57, size * 0.54, 42, 26, 0.2);
  drawBlush(size * 0.5, size * 0.51, 22, 16, 0.12);

  // Subtle eye socket shadow depth
  const drawShadow = (cx: number, cy: number, r: number, alpha: number) => {
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
    g.addColorStop(0, `rgba(92, 58, 48, ${alpha})`);
    g.addColorStop(1, 'rgba(92, 58, 48, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  };
  drawShadow(size * 0.445, size * 0.455, 24, 0.16);
  drawShadow(size * 0.555, size * 0.455, 24, 0.16);

  // Ultra-fine organic skin pore micro-variation
  const img = ctx.getImageData(0, 0, size, size);
  const data = img.data;
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < data.length; i += 4) {
    const grain = (rand() - 0.5) * 6;
    data[i] = Math.min(255, Math.max(0, data[i] + grain));
    data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + grain * 0.9));
    data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + grain * 0.85));
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Linear roughness map giving realistic T-zone & cheekbone specular sheen
 * while keeping jaw and sides softly matte.
 */
export function createSkinRoughnessTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = 'rgb(138, 138, 138)'; // ~0.54 base roughness
  ctx.fillRect(0, 0, size, size);

  const glow = (cx: number, cy: number, r: number, val: number) => {
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
    g.addColorStop(0, `rgba(${val}, ${val}, ${val}, 0.8)`);
    g.addColorStop(1, 'rgba(138, 138, 138, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  };

  // Slightly smoother highlights on nose bridge, cheekbones, forehead
  glow(size * 0.5, size * 0.5, 22, 92);
  glow(size * 0.43, size * 0.52, 26, 98);
  glow(size * 0.57, size * 0.52, 26, 98);
  glow(size * 0.5, size * 0.36, 32, 102);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Detailed realistic eye texture: ivory sclera with subtle corner tint,
 * dark limbal ring, fibrous radial iris strands, warm central collarette, and deep pupil.
 */
export function createIrisTexture(
  eyeHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;

  // Natural warm ivory sclera
  const scleraGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, size * 0.55);
  scleraGrad.addColorStop(0, '#F8F5F1');
  scleraGrad.addColorStop(0.55, '#EFEAE4');
  scleraGrad.addColorStop(1, '#D8C7C0');
  ctx.fillStyle = scleraGrad;
  ctx.fillRect(0, 0, size, size);

  const irisR = size * 0.165;
  const pupilR = size * 0.068;
  const rgb = hexToRgb(eyeHex);

  // Outer limbal ring
  const limbalGrad = ctx.createRadialGradient(cx, cy, irisR * 0.72, cx, cy, irisR * 1.04);
  limbalGrad.addColorStop(0, `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`);
  limbalGrad.addColorStop(0.84, `rgb(${Math.round(rgb.r * 0.42)}, ${Math.round(rgb.g * 0.42)}, ${Math.round(rgb.b * 0.45)})`);
  limbalGrad.addColorStop(0.96, 'rgba(22, 18, 22, 0.92)');
  limbalGrad.addColorStop(1, 'rgba(22, 18, 22, 0)');
  ctx.fillStyle = limbalGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, irisR * 1.04, 0, Math.PI * 2);
  ctx.fill();

  // Radial iris fibers
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 140; i++) {
    const angle = (i / 140) * Math.PI * 2;
    const len = irisR * (0.76 + ((i * 37) % 19) * 0.01);
    const bright = (i % 3 === 0) ? 1.32 : 0.78;
    ctx.strokeStyle = `rgba(${Math.min(255, Math.round(rgb.r * bright))}, ${Math.min(255, Math.round(rgb.g * bright))}, ${Math.min(255, Math.round(rgb.b * bright))}, 0.36)`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * pupilR * 0.95, Math.sin(angle) * pupilR * 0.95);
    ctx.lineTo(Math.cos(angle) * len, Math.sin(angle) * len);
    ctx.stroke();
  }
  ctx.restore();

  // Warm golden-amber inner collarette ring
  const collGrad = ctx.createRadialGradient(cx, cy, pupilR * 0.9, cx, cy, irisR * 0.56);
  collGrad.addColorStop(0, 'rgba(218, 168, 112, 0.38)');
  collGrad.addColorStop(1, 'rgba(218, 168, 112, 0)');
  ctx.fillStyle = collGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, irisR * 0.56, 0, Math.PI * 2);
  ctx.fill();

  // Deep pupil
  ctx.fillStyle = '#070609';
  ctx.beginPath();
  ctx.arc(cx, cy, pupilR, 0, Math.PI * 2);
  ctx.fill();

  // Crisp studio catchlight
  ctx.fillStyle = 'rgba(255, 250, 245, 0.85)';
  ctx.beginPath();
  ctx.ellipse(cx - irisR * 0.28, cy - irisR * 0.28, irisR * 0.14, irisR * 0.1, -0.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 245, 235, 0.35)';
  ctx.beginPath();
  ctx.arc(cx + irisR * 0.32, cy + irisR * 0.26, irisR * 0.055, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Silky anisotropic hair strand texture with subtle depth variation.
 */
export function createHairTexture(
  hairHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const rgb = hexToRgb(hairHex);
  ctx.fillStyle = `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
  ctx.fillRect(0, 0, w, h);

  // Fine vertical hair strands
  for (let x = 0; x < w; x += 2) {
    const shade = 0.78 + ((x * 29) % 100) / 220;
    ctx.fillStyle = `rgba(${Math.min(255, Math.round(rgb.r * shade))}, ${Math.min(255, Math.round(rgb.g * shade))}, ${Math.min(255, Math.round(rgb.b * shade))}, 0.65)`;
    ctx.fillRect(x, 0, 1.5, h);
  }

  // Subtle horizontal silk highlight band
  const sheen = ctx.createLinearGradient(0, h * 0.18, 0, h * 0.44);
  sheen.addColorStop(0, 'rgba(255, 235, 220, 0)');
  sheen.addColorStop(0.5, 'rgba(255, 235, 220, 0.16)');
  sheen.addColorStop(1, 'rgba(255, 235, 220, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Tactile ribbed cashmere knitwear fabric texture for the studio wardrobe.
 */
export function createFabricTexture(
  outfitHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const rgb = hexToRgb(outfitHex);
  ctx.fillStyle = `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
  ctx.fillRect(0, 0, size, size);

  // Subtle knit ribbing
  for (let x = 0; x < size; x += 6) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fillRect(x, 0, 2, size);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
    ctx.fillRect(x + 3, 0, 2, size);
  }
  for (let y = 0; y < size; y += 4) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
    ctx.fillRect(0, y, size, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 4);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}
