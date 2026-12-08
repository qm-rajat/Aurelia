import * as THREE from 'three';
import { AvatarAppearance, Emotion } from '@/lib/types';
import {
  createFabricTexture,
  createHairTexture,
  createIrisTexture,
  createSkinAlbedoTexture,
  createSkinRoughnessTexture,
} from './proceduralTextures';

export interface AvatarFrameInput {
  emotion: Emotion;
  lipOpen: number; // 0..1 (aa / jaw open)
  lipRound: number; // 0..1 (oh / ou)
  lipWide: number; // 0..1 (ee / ih)
  lookX: number; // -1..1
  lookY: number; // -1..1
  isSpeaking: boolean;
  isListening: boolean;
}

interface EmotionRigPose {
  browInnerY: number;
  browOuterY: number;
  browTilt: number;
  smile: number;
  eyeSquint: number;
  headTiltZ: number;
  headNodX: number;
  mouthPart: number;
}

const EMOTION_POSES: Record<Emotion, EmotionRigPose> = {
  neutral: {
    browInnerY: 0,
    browOuterY: 0,
    browTilt: 0,
    smile: 0.14,
    eyeSquint: 0.04,
    headTiltZ: 0.015,
    headNodX: 0,
    mouthPart: 0,
  },
  happy: {
    browInnerY: 0.014,
    browOuterY: 0.016,
    browTilt: 0.04,
    smile: 0.85,
    eyeSquint: 0.24,
    headTiltZ: 0.045,
    headNodX: -0.02,
    mouthPart: 0.12,
  },
  warm: {
    browInnerY: 0.008,
    browOuterY: 0.006,
    browTilt: 0.02,
    smile: 0.56,
    eyeSquint: 0.15,
    headTiltZ: 0.055,
    headNodX: 0.025,
    mouthPart: 0.02,
  },
  curious: {
    browInnerY: 0.018,
    browOuterY: 0.024,
    browTilt: 0.08,
    smile: 0.26,
    eyeSquint: -0.04,
    headTiltZ: -0.08,
    headNodX: -0.03,
    mouthPart: 0.04,
  },
  thoughtful: {
    browInnerY: -0.006,
    browOuterY: -0.004,
    browTilt: -0.05,
    smile: 0.08,
    eyeSquint: 0.1,
    headTiltZ: 0.04,
    headNodX: 0.05,
    mouthPart: 0,
  },
  surprised: {
    browInnerY: 0.032,
    browOuterY: 0.03,
    browTilt: 0.03,
    smile: 0.12,
    eyeSquint: -0.14,
    headTiltZ: -0.02,
    headNodX: -0.055,
    mouthPart: 0.28,
  },
  empathetic: {
    browInnerY: 0.018,
    browOuterY: -0.01,
    browTilt: -0.11,
    smile: 0.22,
    eyeSquint: 0.12,
    headTiltZ: 0.075,
    headNodX: 0.045,
    mouthPart: 0.01,
  },
  playful: {
    browInnerY: 0.01,
    browOuterY: 0.024,
    browTilt: 0.12,
    smile: 0.68,
    eyeSquint: 0.18,
    headTiltZ: -0.07,
    headNodX: -0.015,
    mouthPart: 0.08,
  },
};

/**
 * Sculpts an anatomically refined female face & cranium from a high-resolution sphere
 * using smooth facial landmark deformations (jawline, chin, cheekbones, eye sockets, temples).
 */
function createSculptedHeadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.42, 72, 56);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Subtle cranial elongation
    y *= 1.17;
    x *= 0.87;
    z *= 0.96;

    // Taper lower jaw & chin smoothly
    if (y < 0.02) {
      const t = Math.min(1, Math.abs(y - 0.02) / 0.5);
      const jawTaper = 1 - 0.36 * Math.pow(t, 1.55);
      x *= jawTaper;
      // Gentle forward chin prominence at bottom front
      if (z > 0) {
        const chinGauss = Math.exp(-((x * x) / 0.022 + Math.pow(y + 0.39, 2) / 0.015));
        z += 0.045 * chinGauss;
        y -= 0.018 * chinGauss;
      }
      // Subtle under-jaw tuck at back
      if (z < 0) {
        z *= 1 - 0.18 * t;
      }
    }

    // Soft fullness at cranium back
    if (z < -0.04 && y > -0.05) {
      z -= 0.03 * Math.exp(-Math.pow(y - 0.12, 2) / 0.12);
    }

    // Cheekbone lift (zygomatic contour)
    if (z > 0.05) {
      const cheekL = Math.exp(-(Math.pow(x + 0.19, 2) / 0.018 + Math.pow(y + 0.05, 2) / 0.014));
      const cheekR = Math.exp(-(Math.pow(x - 0.19, 2) / 0.018 + Math.pow(y + 0.05, 2) / 0.014));
      const cheek = cheekL + cheekR;
      z += 0.036 * cheek;
      x += Math.sign(x) * 0.014 * cheek;

      // Subtle orbital eye socket hollows
      const eyeL = Math.exp(-(Math.pow(x + 0.118, 2) / 0.0052 + Math.pow(y - 0.055, 2) / 0.0038));
      const eyeR = Math.exp(-(Math.pow(x - 0.118, 2) / 0.0052 + Math.pow(y - 0.055, 2) / 0.0038));
      z -= 0.042 * (eyeL + eyeR);

      // Gentle brow ridge arch
      const browL = Math.exp(-(Math.pow(x + 0.115, 2) / 0.01 + Math.pow(y - 0.135, 2) / 0.0022));
      const browR = Math.exp(-(Math.pow(x - 0.115, 2) / 0.01 + Math.pow(y - 0.135, 2) / 0.0022));
      z += 0.016 * (browL + browR);

      // Soft mouth/muzzle fullness
      const muzzle = Math.exp(-(Math.pow(x, 2) / 0.025 + Math.pow(y + 0.2, 2) / 0.014));
      z += 0.024 * muzzle;

      // Gentle temple narrowing
      const templeL = Math.exp(-(Math.pow(x + 0.27, 2) / 0.012 + Math.pow(y - 0.12, 2) / 0.02));
      const templeR = Math.exp(-(Math.pow(x - 0.27, 2) / 0.012 + Math.pow(y - 0.12, 2) / 0.02));
      x -= Math.sign(x) * 0.018 * (templeL + templeR);
    }

    pos.setXYZ(i, x, y, z);
  }

  // Rotate UVs slightly so front center aligns cleanly with texture center x=0.5
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a sculpted nose with smooth nasal bridge, refined tip, and gentle nostril wings.
 */
function createNoseGroup(skinMat: THREE.Material): THREE.Group {
  const noseGroup = new THREE.Group();

  // Nasal bridge ridge
  const bridgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.07, 0.365),
    new THREE.Vector3(0, 0.015, 0.398),
    new THREE.Vector3(0, -0.055, 0.432),
    new THREE.Vector3(0, -0.088, 0.436),
    new THREE.Vector3(0, -0.108, 0.395),
  ]);
  const bridgeGeo = new THREE.TubeGeometry(bridgeCurve, 20, 0.026, 14, false);
  const bPos = bridgeGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const x = bPos.getX(i);
    const y = bPos.getY(i);
    // Slightly narrower at top bridge, softer at tip
    const widthScale = y > -0.02 ? 0.72 : 1.05;
    bPos.setX(i, x * widthScale);
  }
  bridgeGeo.computeVertexNormals();
  const bridgeMesh = new THREE.Mesh(bridgeGeo, skinMat);
  bridgeMesh.castShadow = true;
  noseGroup.add(bridgeMesh);

  // Refined nasal tip
  const tipGeo = new THREE.SphereGeometry(0.032, 20, 16);
  tipGeo.scale(1.06, 0.88, 0.92);
  const tip = new THREE.Mesh(tipGeo, skinMat);
  tip.position.set(0, -0.082, 0.432);
  noseGroup.add(tip);

  // Subtle nostril wings (alae)
  const wingGeo = new THREE.SphereGeometry(0.024, 16, 12);
  wingGeo.scale(1.15, 0.76, 0.9);
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(wingGeo, skinMat);
    wing.position.set(side * 0.032, -0.092, 0.408);
    noseGroup.add(wing);
  }

  return noseGroup;
}

/**
 * Creates flowing layered studio hair using curated CatmullRom curves.
 */
function createHairGroup(hairMat: THREE.Material): THREE.Group {
  const hairGroup = new THREE.Group();

  // Inner sculpted crown cap so scalp never shows through hair locks
  const capGeo = new THREE.SphereGeometry(0.425, 48, 36, 0, Math.PI * 2, 0, Math.PI * 0.68);
  capGeo.scale(0.92, 1.15, 1.03);
  const cap = new THREE.Mesh(capGeo, hairMat);
  cap.position.set(0, 0.04, -0.025);
  cap.rotation.x = -0.18;
  cap.castShadow = true;
  hairGroup.add(cap);

  // Helper to add a sculpted tapered hair ribbon/lock
  const addLock = (points: THREE.Vector3[], radius: number, flattenX = 1.25) => {
    const curve = new THREE.CatmullRomCurve3(points);
    const geo = new THREE.TubeGeometry(curve, 24, radius, 10, false);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const ringIdx = Math.floor(i / 11);
      const t = ringIdx / 24;
      // Gentle natural taper toward tips
      const center = curve.getPointAt(Math.min(1, t));
      const dx = (pos.getX(i) - center.x) * flattenX * (1 - 0.55 * Math.pow(t, 1.8));
      const dy = (pos.getY(i) - center.y) * (1 - 0.45 * Math.pow(t, 1.8));
      const dz = (pos.getZ(i) - center.z) * (1 - 0.45 * Math.pow(t, 1.8));
      pos.setXYZ(i, center.x + dx, center.y + dy, center.z + dz);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, hairMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    hairGroup.add(mesh);
  };

  // Softly parted curtain bangs framing left and right temples/cheekbones
  for (const side of [-1, 1]) {
    addLock(
      [
        new THREE.Vector3(side * 0.03, 0.49, 0.16),
        new THREE.Vector3(side * 0.19, 0.41, 0.28),
        new THREE.Vector3(side * 0.34, 0.19, 0.26),
        new THREE.Vector3(side * 0.39, -0.1, 0.16),
        new THREE.Vector3(side * 0.35, -0.44, 0.11),
        new THREE.Vector3(side * 0.29, -0.74, 0.18),
      ],
      0.068,
      1.35
    );
    addLock(
      [
        new THREE.Vector3(side * 0.05, 0.48, 0.1),
        new THREE.Vector3(side * 0.27, 0.36, 0.2),
        new THREE.Vector3(side * 0.42, 0.09, 0.12),
        new THREE.Vector3(side * 0.44, -0.25, 0.03),
        new THREE.Vector3(side * 0.38, -0.62, 0.06),
        new THREE.Vector3(side * 0.34, -0.92, 0.14),
      ],
      0.074,
      1.2
    );
    // Wispy cheekbone-framing strand
    addLock(
      [
        new THREE.Vector3(side * 0.02, 0.47, 0.2),
        new THREE.Vector3(side * 0.16, 0.36, 0.33),
        new THREE.Vector3(side * 0.29, 0.14, 0.31),
        new THREE.Vector3(side * 0.33, -0.12, 0.25),
        new THREE.Vector3(side * 0.28, -0.34, 0.22),
      ],
      0.04,
      1.4
    );
  }

  // Sweeping side-to-back cascading waves (16 radial locks forming lush volume)
  const backCount = 15;
  for (let i = 0; i < backCount; i++) {
    const frac = i / (backCount - 1);
    const angle = Math.PI * 0.24 + frac * Math.PI * 1.52; // wraps from right side around back to left side
    const wave = Math.sin(i * 1.4) * 0.04;
    const sinA = Math.sin(angle);
    const cosA = Math.cos(angle);
    // Place around the back & sides (-Z is back)
    const dirX = cosA;
    const dirZ = -Math.abs(sinA);

    addLock(
      [
        new THREE.Vector3(dirX * 0.1, 0.5, dirZ * 0.12),
        new THREE.Vector3(dirX * 0.37, 0.36, dirZ * 0.36),
        new THREE.Vector3(dirX * 0.46, 0.05, dirZ * 0.45),
        new THREE.Vector3(dirX * (0.48 + wave), -0.32, dirZ * 0.44),
        new THREE.Vector3(dirX * (0.45 - wave), -0.72, dirZ * 0.38),
        new THREE.Vector3(dirX * (0.42 + wave), -1.06, dirZ * 0.32),
      ],
      0.088,
      1.3
    );
  }

  return hairGroup;
}

export interface SculptedAvatarController {
  root: THREE.Group;
  update: (dt: number, elapsed: number, input: AvatarFrameInput) => void;
  updateAppearance: (appearance: AvatarAppearance) => void;
  dispose: () => void;
}

export function createSculptedAvatar(
  initialAppearance: AvatarAppearance,
  maxAnisotropy: number
): SculptedAvatarController {
  const root = new THREE.Group();
  root.name = 'AriaSculptedAvatar';

  // Reusable textures list for disposal
  const textures: THREE.Texture[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  let skinTex = trackTex(createSkinAlbedoTexture(initialAppearance.skinTone, maxAnisotropy));
  const skinRoughTex = trackTex(createSkinRoughnessTexture());
  let irisTex = trackTex(createIrisTexture(initialAppearance.eyeColor, maxAnisotropy));
  let hairTex = trackTex(createHairTexture(initialAppearance.hairColor, maxAnisotropy));
  let fabricTex = trackTex(createFabricTexture(initialAppearance.outfitColor, maxAnisotropy));

  // Skin PBR material with soft satin sheen mimicking subsurface scatter
  const skinMat = new THREE.MeshPhysicalMaterial({
    map: skinTex,
    roughnessMap: skinRoughTex,
    roughness: 0.46,
    metalness: 0.0,
    sheen: 0.35,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color('#FFCCB8'),
    clearcoat: 0.08,
    clearcoatRoughness: 0.55,
  });
  materials.push(skinMat);

  const lipMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initialAppearance.lipTint),
    roughness: 0.28,
    metalness: 0.0,
    clearcoat: 0.48,
    clearcoatRoughness: 0.22,
    sheen: 0.2,
    sheenColor: new THREE.Color('#FFD2CC'),
  });
  materials.push(lipMat);

  const mouthInnerMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#38161A'),
    roughness: 0.85,
    metalness: 0.0,
  });
  materials.push(mouthInnerMat);

  const teethMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#F3EFEA'),
    roughness: 0.22,
    metalness: 0.0,
  });
  materials.push(teethMat);

  const eyeMat = new THREE.MeshStandardMaterial({
    map: irisTex,
    roughness: 0.14,
    metalness: 0.0,
  });
  materials.push(eyeMat);

  const corneaMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.16,
    roughness: 0.03,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    depthWrite: false,
  });
  materials.push(corneaMat);

  const lashMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#191312'),
    roughness: 0.65,
    metalness: 0.0,
  });
  materials.push(lashMat);

  const browMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialAppearance.hairColor).multiplyScalar(0.85),
    roughness: 0.72,
    metalness: 0.0,
  });
  materials.push(browMat);

  const hairMat = new THREE.MeshPhysicalMaterial({
    map: hairTex,
    roughness: 0.4,
    metalness: 0.05,
    sheen: 0.42,
    sheenRoughness: 0.48,
    sheenColor: new THREE.Color('#E8CFC0'),
    clearcoat: 0.16,
    clearcoatRoughness: 0.42,
  });
  materials.push(hairMat);

  const outfitMat = new THREE.MeshPhysicalMaterial({
    map: fabricTex,
    roughness: 0.86,
    metalness: 0.0,
    sheen: 0.35,
    sheenRoughness: 0.85,
    sheenColor: new THREE.Color('#A097A8'),
  });
  materials.push(outfitMat);

  const goldMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#DFBA84'),
    metalness: 0.94,
    roughness: 0.18,
    clearcoat: 0.4,
  });
  materials.push(goldMat);

  // =========================================================================
  // 1. UPPER TORSO & SHOULDERS (Breathing rig)
  // =========================================================================
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, -0.78, 0);
  root.add(torsoGroup);

  // Sculpted upper torso bust using LatheGeometry + gentle anatomical shoulder width
  const torsoProfile = [
    new THREE.Vector2(0.01, -0.62),
    new THREE.Vector2(0.46, -0.58),
    new THREE.Vector2(0.56, -0.32),
    new THREE.Vector2(0.62, -0.02),
    new THREE.Vector2(0.55, 0.12),
    new THREE.Vector2(0.24, 0.24),
    new THREE.Vector2(0.165, 0.32),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 48);
  torsoGeo.scale(1.18, 1.0, 0.56);
  torsoGeo.computeVertexNormals();
  geometries.push(torsoGeo);
  const torsoMesh = new THREE.Mesh(torsoGeo, outfitMat);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torsoGroup.add(torsoMesh);

  // Draped cashmere mock-neck collar ring
  const collarGeo = new THREE.CylinderGeometry(0.172, 0.195, 0.14, 36, 1, false);
  geometries.push(collarGeo);
  const collarMesh = new THREE.Mesh(collarGeo, outfitMat);
  collarMesh.position.set(0, 0.34, -0.01);
  collarMesh.castShadow = true;
  torsoGroup.add(collarMesh);

  // Subtle gold delicate pendant necklace resting over the knitwear
  const chainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.15, 0.3, 0.08),
    new THREE.Vector3(-0.08, 0.14, 0.26),
    new THREE.Vector3(0, 0.08, 0.305),
    new THREE.Vector3(0.08, 0.14, 0.26),
    new THREE.Vector3(0.15, 0.3, 0.08),
  ]);
  const chainGeo = new THREE.TubeGeometry(chainCurve, 28, 0.005, 8, false);
  geometries.push(chainGeo);
  const chainMesh = new THREE.Mesh(chainGeo, goldMat);
  torsoGroup.add(chainMesh);

  const pendantGeo = new THREE.OctahedronGeometry(0.024, 1);
  pendantGeo.scale(0.85, 1.3, 0.45);
  geometries.push(pendantGeo);
  const pendantMesh = new THREE.Mesh(pendantGeo, goldMat);
  pendantMesh.position.set(0, 0.06, 0.312);
  torsoGroup.add(pendantMesh);

  // Graceful sculpted neck
  const neckProfile = [
    new THREE.Vector2(0.158, 0.0),
    new THREE.Vector2(0.138, 0.16),
    new THREE.Vector2(0.132, 0.34),
    new THREE.Vector2(0.142, 0.48),
  ];
  const neckGeo = new THREE.LatheGeometry(neckProfile, 32);
  neckGeo.scale(0.95, 1, 1.02);
  geometries.push(neckGeo);
  const neckMesh = new THREE.Mesh(neckGeo, skinMat);
  neckMesh.position.set(0, 0.32, -0.02);
  neckMesh.castShadow = true;
  neckMesh.receiveShadow = true;
  torsoGroup.add(neckMesh);

  // =========================================================================
  // 2. HEAD & FACIAL ARTICULATION GROUP
  // =========================================================================
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.84, 0.01);
  torsoGroup.add(headPivot);

  const headGeo = createSculptedHeadGeometry();
  geometries.push(headGeo);
  const headMesh = new THREE.Mesh(headGeo, skinMat);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headPivot.add(headMesh);

  // Nose
  const noseGroup = createNoseGroup(skinMat);
  headPivot.add(noseGroup);

  // Ears + delicate gold hoops
  const earGeo = new THREE.SphereGeometry(0.068, 18, 16);
  earGeo.scale(0.38, 1.15, 0.65);
  geometries.push(earGeo);
  const hoopGeo = new THREE.TorusGeometry(0.036, 0.0055, 10, 24);
  geometries.push(hoopGeo);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.position.set(side * 0.355, -0.02, -0.02);
    ear.rotation.y = side * 0.25;
    headPivot.add(ear);

    const hoop = new THREE.Mesh(hoopGeo, goldMat);
    hoop.position.set(side * 0.362, -0.105, -0.01);
    hoop.rotation.y = Math.PI * 0.45;
    headPivot.add(hoop);
  }

  // =========================================================================
  // 3. REALISTIC EYES, EYELIDS, LASHES & EYEBROWS
  // =========================================================================
  const eyeGroups: THREE.Group[] = [];
  const upperEyelids: THREE.Mesh[] = [];
  const lowerEyelids: THREE.Mesh[] = [];
  const eyebrowGroups: { group: THREE.Group; side: number }[] = [];

  const eyeballGeo = new THREE.SphereGeometry(0.062, 28, 22);
  // Rotate UVs so texture center faces +Z
  eyeballGeo.rotateY(-Math.PI / 2);
  geometries.push(eyeballGeo);

  const corneaGeo = new THREE.SphereGeometry(0.0645, 24, 18);
  geometries.push(corneaGeo);

  const upperLidGeo = new THREE.SphereGeometry(
    0.067,
    24,
    16,
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.56
  );
  geometries.push(upperLidGeo);

  const lowerLidGeo = new THREE.SphereGeometry(
    0.0665,
    24,
    14,
    0,
    Math.PI * 2,
    Math.PI * 0.58,
    Math.PI * 0.42
  );
  geometries.push(lowerLidGeo);

  for (const side of [-1, 1]) {
    const socket = new THREE.Group();
    socket.position.set(side * 0.122, 0.055, 0.312);
    headPivot.add(socket);

    const eyePivot = new THREE.Group();
    socket.add(eyePivot);
    eyeGroups.push(eyePivot);

    const eyeball = new THREE.Mesh(eyeballGeo, eyeMat);
    eyePivot.add(eyeball);

    const cornea = new THREE.Mesh(corneaGeo, corneaMat);
    eyePivot.add(cornea);

    // Upper eyelid (rotates down on X to blink)
    const uLid = new THREE.Mesh(upperLidGeo, skinMat);
    uLid.rotation.x = -0.78;
    socket.add(uLid);
    upperEyelids.push(uLid);

    // Sculpted upper lash rim attached to upper eyelid
    const lashCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.058 * side, -0.008, 0.036),
      new THREE.Vector3(0, 0.008, 0.068),
      new THREE.Vector3(0.062 * side, -0.004, 0.042),
    ]);
    const lashGeo = new THREE.TubeGeometry(lashCurve, 14, 0.0055, 6, false);
    geometries.push(lashGeo);
    const lashMesh = new THREE.Mesh(lashGeo, lashMat);
    lashMesh.rotation.x = 0.78;
    uLid.add(lashMesh);

    // Lower eyelid (subtle squint rise on smile)
    const lLid = new THREE.Mesh(lowerLidGeo, skinMat);
    lLid.rotation.x = 0.22;
    socket.add(lLid);
    lowerEyelids.push(lLid);

    // Arched sculpted eyebrow
    const browGroup = new THREE.Group();
    browGroup.position.set(side * 0.125, 0.145, 0.358);
    headPivot.add(browGroup);

    const browCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-side * 0.072, -0.008, 0.015),
      new THREE.Vector3(-side * 0.01, 0.014, 0.018),
      new THREE.Vector3(side * 0.048, 0.016, 0.002),
      new THREE.Vector3(side * 0.088, -0.006, -0.028),
    ]);
    const browGeo = new THREE.TubeGeometry(browCurve, 16, 0.0085, 8, false);
    browGeo.scale(1, 0.72, 0.65);
    geometries.push(browGeo);
    const browMesh = new THREE.Mesh(browGeo, browMat);
    browGroup.add(browMesh);
    eyebrowGroups.push({ group: browGroup, side });
  }

  // =========================================================================
  // 4. ARTICULATED LIPS & SPEECH VISME MOUTH RIG
  // =========================================================================
  const mouthGroup = new THREE.Group();
  mouthGroup.position.set(0, -0.205, 0.345);
  headPivot.add(mouthGroup);

  // Dark inner oral cavity (scales with jaw opening)
  const cavityGeo = new THREE.SphereGeometry(0.062, 18, 14);
  cavityGeo.scale(1.35, 0.65, 0.55);
  geometries.push(cavityGeo);
  const mouthCavity = new THREE.Mesh(cavityGeo, mouthInnerMat);
  mouthCavity.position.set(0, -0.006, -0.016);
  mouthCavity.scale.set(1, 0.12, 1);
  mouthGroup.add(mouthCavity);

  // Subtle upper teeth arc (visible during smiles and open vowels)
  const teethGeo = new THREE.CylinderGeometry(0.056, 0.054, 0.022, 18, 1, true, -Math.PI * 0.34, Math.PI * 0.68);
  geometries.push(teethGeo);
  const teethMesh = new THREE.Mesh(teethGeo, teethMat);
  teethMesh.position.set(0, 0.004, -0.032);
  teethMesh.visible = false;
  mouthGroup.add(teethMesh);

  // Upper lip with Cupid's bow silhouette
  const upperLipBaseCurve = [
    new THREE.Vector3(-0.088, -0.005, -0.022),
    new THREE.Vector3(-0.044, 0.011, 0.016),
    new THREE.Vector3(-0.016, 0.017, 0.028),
    new THREE.Vector3(0, 0.011, 0.03),
    new THREE.Vector3(0.016, 0.017, 0.028),
    new THREE.Vector3(0.044, 0.011, 0.016),
    new THREE.Vector3(0.088, -0.005, -0.022),
  ];
  const upperLipGeo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(upperLipBaseCurve),
    24,
    0.014,
    10,
    false
  );
  upperLipGeo.scale(1, 0.85, 0.9);
  geometries.push(upperLipGeo);
  const upperLip = new THREE.Mesh(upperLipGeo, lipMat);
  mouthGroup.add(upperLip);

  // Fuller lower lip
  const lowerLipBaseCurve = [
    new THREE.Vector3(-0.084, -0.006, -0.02),
    new THREE.Vector3(-0.04, -0.022, 0.018),
    new THREE.Vector3(0, -0.028, 0.031),
    new THREE.Vector3(0.04, -0.022, 0.018),
    new THREE.Vector3(0.084, -0.006, -0.02),
  ];
  const lowerLipGeo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(lowerLipBaseCurve),
    24,
    0.018,
    10,
    false
  );
  lowerLipGeo.scale(1, 0.9, 0.95);
  geometries.push(lowerLipGeo);
  const lowerLip = new THREE.Mesh(lowerLipGeo, lipMat);
  mouthGroup.add(lowerLip);

  // Subtle sculpted hair
  const hairGroup = createHairGroup(hairMat);
  headPivot.add(hairGroup);

  // =========================================================================
  // 5. ANIMATION STATE (Zero-GC damped rig parameters)
  // =========================================================================
  const cur = {
    browInnerY: 0,
    browOuterY: 0,
    browTilt: 0,
    smile: 0.25,
    eyeSquint: 0.08,
    headTiltZ: 0.02,
    headNodX: 0,
    mouthPart: 0,
    lipOpen: 0,
    lipRound: 0,
    lipWide: 0,
    lookX: 0,
    lookY: 0,
  };

  let blinkTimer = 2.6;
  let blinkAmount = 0;
  let saccadeTimer = 1.4;
  let saccadeX = 0;
  let saccadeY = 0;

  const update = (dt: number, elapsed: number, input: AvatarFrameInput) => {
    const safeDt = Math.min(dt, 0.08);
    const pose = EMOTION_POSES[input.emotion] ?? EMOTION_POSES.warm;

    // Smoothly damp emotional target parameters
    const emoSpeed = 5.5;
    cur.browInnerY = THREE.MathUtils.damp(cur.browInnerY, pose.browInnerY, emoSpeed, safeDt);
    cur.browOuterY = THREE.MathUtils.damp(cur.browOuterY, pose.browOuterY, emoSpeed, safeDt);
    cur.browTilt = THREE.MathUtils.damp(cur.browTilt, pose.browTilt, emoSpeed, safeDt);
    cur.smile = THREE.MathUtils.damp(cur.smile, pose.smile, emoSpeed, safeDt);
    cur.eyeSquint = THREE.MathUtils.damp(cur.eyeSquint, pose.eyeSquint, emoSpeed, safeDt);
    cur.headTiltZ = THREE.MathUtils.damp(cur.headTiltZ, pose.headTiltZ, 3.2, safeDt);
    cur.headNodX = THREE.MathUtils.damp(cur.headNodX, pose.headNodX, 3.2, safeDt);
    cur.mouthPart = THREE.MathUtils.damp(cur.mouthPart, pose.mouthPart, 6.0, safeDt);

    // Responsive lip-sync damping (fast attack, smooth release)
    const lipAttack = input.lipOpen > cur.lipOpen ? 22 : 12;
    cur.lipOpen = THREE.MathUtils.damp(cur.lipOpen, input.lipOpen, lipAttack, safeDt);
    cur.lipRound = THREE.MathUtils.damp(cur.lipRound, input.lipRound, 14, safeDt);
    cur.lipWide = THREE.MathUtils.damp(cur.lipWide, input.lipWide, 14, safeDt);

    // Natural organic micro-saccades
    saccadeTimer -= safeDt;
    if (saccadeTimer <= 0) {
      saccadeTimer = 1.2 + Math.random() * 2.4;
      saccadeX = (Math.random() - 0.5) * 0.14;
      saccadeY = (Math.random() - 0.5) * 0.08;
    }

    const targetLookX = THREE.MathUtils.clamp(input.lookX * 0.22 + saccadeX, -0.34, 0.34);
    const targetLookY = THREE.MathUtils.clamp(input.lookY * 0.15 + saccadeY, -0.22, 0.22);
    cur.lookX = THREE.MathUtils.damp(cur.lookX, targetLookX, 8, safeDt);
    cur.lookY = THREE.MathUtils.damp(cur.lookY, targetLookY, 8, safeDt);

    // Natural periodic blinking
    blinkTimer -= safeDt;
    if (blinkTimer <= 0) {
      blinkTimer = 2.4 + Math.random() * 3.8;
    }
    const blinkPhase = blinkTimer < 0.16 ? Math.sin((blinkTimer / 0.16) * Math.PI) : 0;
    blinkAmount = THREE.MathUtils.damp(blinkAmount, blinkPhase, 30, safeDt);

    // 1. Subtle breathing & idle posture
    const breath = Math.sin(elapsed * 1.45) * 0.012;
    torsoGroup.position.y = -0.78 + breath;
    torsoGroup.scale.set(1 + breath * 0.5, 1 + breath * 0.35, 1 + breath * 0.7);

    // 2. Expressive head motion (breathing sway + speaking emphasis + listening lean)
    const speakNod = input.isSpeaking ? Math.sin(elapsed * 5.2) * 0.025 * (0.3 + cur.lipOpen) : 0;
    const speakYaw = input.isSpeaking ? Math.sin(elapsed * 2.1) * 0.035 : 0;
    const listenTilt = input.isListening ? 0.05 : 0;

    headPivot.rotation.x =
      cur.headNodX +
      Math.sin(elapsed * 0.9) * 0.018 +
      speakNod -
      cur.lookY * 0.22;
    headPivot.rotation.y =
      Math.sin(elapsed * 0.55) * 0.042 +
      speakYaw +
      cur.lookX * 0.35;
    headPivot.rotation.z =
      cur.headTiltZ +
      listenTilt +
      Math.sin(elapsed * 0.72) * 0.016;

    // 3. Eye gaze & eyelids
    for (let i = 0; i < eyeGroups.length; i++) {
      eyeGroups[i].rotation.y = cur.lookX;
      eyeGroups[i].rotation.x = -cur.lookY;
      // Upper lid: open at -0.78, closed at +0.16
      upperEyelids[i].rotation.x = THREE.MathUtils.lerp(
        -0.78 + cur.eyeSquint * 0.22,
        0.16,
        blinkAmount
      );
      // Lower lid rises gently on warm/happy smile
      lowerEyelids[i].rotation.x = 0.24 - cur.eyeSquint * 0.36;
    }

    // 4. Eyebrow articulation
    for (const { group, side } of eyebrowGroups) {
      const speakBrow = input.isSpeaking ? cur.lipOpen * 0.008 : 0;
      group.position.y = 0.145 + (cur.browInnerY + cur.browOuterY) * 0.5 + speakBrow;
      group.rotation.z = side * (cur.browTilt + (cur.browOuterY - cur.browInnerY) * 1.6);
    }

    // 5. Lip-sync & smile mouth kinematics
    const totalOpen = THREE.MathUtils.clamp(cur.mouthPart * 0.45 + cur.lipOpen * 0.95, 0, 1);
    const widthScale = THREE.MathUtils.clamp(
      1 + cur.smile * 0.18 + cur.lipWide * 0.14 - cur.lipRound * 0.28,
      0.68,
      1.28
    );

    mouthGroup.scale.x = widthScale;

    // Upper lip lifts subtly on smile & vowels
    upperLip.position.y = cur.smile * 0.008 + totalOpen * 0.011;
    upperLip.rotation.z = 0;
    upperLip.scale.y = 0.85 + cur.lipRound * 0.22;

    // Lower lip drops realistically with jaw opening
    lowerLip.position.y = -totalOpen * 0.056 + cur.smile * 0.004;
    lowerLip.position.z = -totalOpen * 0.012 + cur.lipRound * 0.014;
    lowerLip.scale.y = 0.9 + totalOpen * 0.18;

    // Inner oral cavity & upper teeth reveal
    mouthCavity.position.y = -0.008 - totalOpen * 0.022;
    mouthCavity.scale.set(
      0.86 - cur.lipRound * 0.15,
      0.1 + totalOpen * 1.15,
      1
    );
    teethMesh.visible = totalOpen > 0.12 || cur.smile > 0.52;
    teethMesh.position.y = 0.005 + cur.smile * 0.004;

    // Subtle secondary hair motion
    hairGroup.rotation.z = Math.sin(elapsed * 1.1) * 0.008 - headPivot.rotation.z * 0.12;
  };

  const updateAppearance = (appearance: AvatarAppearance) => {
    const nextSkin = trackTex(createSkinAlbedoTexture(appearance.skinTone, maxAnisotropy));
    skinMat.map = nextSkin;
    skinMat.needsUpdate = true;

    const nextIris = trackTex(createIrisTexture(appearance.eyeColor, maxAnisotropy));
    eyeMat.map = nextIris;
    eyeMat.needsUpdate = true;

    const nextHair = trackTex(createHairTexture(appearance.hairColor, maxAnisotropy));
    hairMat.map = nextHair;
    hairMat.needsUpdate = true;
    browMat.color.set(appearance.hairColor).multiplyScalar(0.85);

    lipMat.color.set(appearance.lipTint);

    const nextFabric = trackTex(createFabricTexture(appearance.outfitColor, maxAnisotropy));
    outfitMat.map = nextFabric;
    outfitMat.needsUpdate = true;
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
  };

  return { root, update, updateAppearance, dispose };
}
