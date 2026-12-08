'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRM, VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Sun,
  Upload,
} from 'lucide-react';
import {
  AvatarAppearance,
  CameraPreset,
  Emotion,
  EMOTIONS,
  LightingPreset,
} from '@/lib/types';
import { VisemeSample } from '@/lib/audioEngine';
import {
  createSculptedAvatar,
  SculptedAvatarController,
} from './sculptedAvatar';

interface AvatarViewportProps {
  companionName: string;
  appearance: AvatarAppearance;
  emotion: Emotion;
  onSelectEmotion: (emotion: Emotion) => void;
  isSpeaking: boolean;
  isListening: boolean;
  getVisemeSample: () => VisemeSample;
}

const CAMERA_PRESETS: Record<
  CameraPreset,
  { label: string; pos: [number, number, number]; target: [number, number, number] }
> = {
  portrait: { label: 'Portrait', pos: [0, 0.14, 2.05], target: [0, 0.04, 0] },
  closeup: { label: 'Close-up', pos: [0, 0.16, 1.38], target: [0, 0.1, 0] },
  bust: { label: 'Bust', pos: [0.32, 0.12, 2.55], target: [0, -0.14, 0] },
};

const LIGHTING_PRESETS: Record<
  LightingPreset,
  {
    label: string;
    bg: number;
    keyColor: number;
    keyIntensity: number;
    fillSky: number;
    fillGround: number;
    fillIntensity: number;
    rimColor: number;
    rimIntensity: number;
  }
> = {
  warm_studio: {
    label: 'Warm Studio',
    bg: 0x0e0d12,
    keyColor: 0xffe4cc,
    keyIntensity: 2.35,
    fillSky: 0xbfd4f5,
    fillGround: 0x2b1e1c,
    fillIntensity: 0.9,
    rimColor: 0xffc69d,
    rimIntensity: 1.55,
  },
  golden_hour: {
    label: 'Golden Hour',
    bg: 0x130e0e,
    keyColor: 0xffbe86,
    keyIntensity: 2.7,
    fillSky: 0x9aa9d4,
    fillGround: 0x3b211a,
    fillIntensity: 0.78,
    rimColor: 0xff9d66,
    rimIntensity: 1.9,
  },
  midnight_loft: {
    label: 'Midnight Loft',
    bg: 0x090b12,
    keyColor: 0xdce7ff,
    keyIntensity: 1.95,
    fillSky: 0x7a96cc,
    fillGround: 0x181524,
    fillIntensity: 0.85,
    rimColor: 0xe6ad8a,
    rimIntensity: 1.85,
  },
};

export default function AvatarViewport({
  companionName,
  appearance,
  emotion,
  onSelectEmotion,
  isSpeaking,
  isListening,
  getVisemeSample,
}: AvatarViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('portrait');
  const [lightingPreset, setLightingPreset] = useState<LightingPreset>('warm_studio');
  const [dockExpanded, setDockExpanded] = useState(true);
  const [vrmFileName, setVrmFileName] = useState<string | null>(null);
  const [vrmStatus, setVrmStatus] = useState<string | null>(null);
  const [webglLost, setWebglLost] = useState(false);

  // Mutable refs read inside the WebGL animation loop so React updates never tear down the canvas
  const stateRef = useRef({
    emotion,
    isSpeaking,
    isListening,
    getVisemeSample,
    lightingPreset,
  });

  useEffect(() => {
    stateRef.current = {
      emotion,
      isSpeaking,
      isListening,
      getVisemeSample,
      lightingPreset,
    };
  }, [emotion, isSpeaking, isListening, getVisemeSample, lightingPreset]);

  const avatarCtrlRef = useRef<SculptedAvatarController | null>(null);
  const vrmRef = useRef<VRM | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraTargetRef = useRef<{
    pos: THREE.Vector3;
    target: THREE.Vector3;
    active: boolean;
  }>({
    pos: new THREE.Vector3(...CAMERA_PRESETS.portrait.pos),
    target: new THREE.Vector3(...CAMERA_PRESETS.portrait.target),
    active: false,
  });
  const lightsRef = useRef<{
    key: THREE.DirectionalLight;
    hemi: THREE.HemisphereLight;
    rim: THREE.SpotLight;
  } | null>(null);

  // Update sculpted avatar appearance materials live when user customizes persona
  useEffect(() => {
    avatarCtrlRef.current?.updateAppearance(appearance);
  }, [appearance]);

  // Apply lighting preset smoothly
  useEffect(() => {
    const lights = lightsRef.current;
    const scene = sceneRef.current;
    if (!lights || !scene) return;
    const preset = LIGHTING_PRESETS[lightingPreset];
    scene.background = new THREE.Color(preset.bg);
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.setHex(preset.bg);
    }
    lights.key.color.setHex(preset.keyColor);
    lights.key.intensity = preset.keyIntensity;
    lights.hemi.color.setHex(preset.fillSky);
    lights.hemi.groundColor.setHex(preset.fillGround);
    lights.hemi.intensity = preset.fillIntensity;
    lights.rim.color.setHex(preset.rimColor);
    lights.rim.intensity = preset.rimIntensity;
  }, [lightingPreset]);

  // Trigger camera preset glide
  const applyCameraPreset = (presetKey: CameraPreset) => {
    setCameraPreset(presetKey);
    const p = CAMERA_PRESETS[presetKey];
    const yOffset = vrmRef.current ? 1.32 : 0;
    cameraTargetRef.current.pos.set(p.pos[0], p.pos[1] + yOffset, p.pos[2]);
    cameraTargetRef.current.target.set(p.target[0], p.target[1] + yOffset, p.target[2]);
    cameraTargetRef.current.active = true;
  };

  // Load user-uploaded .VRM avatar via @pixiv/three-vrm
  const handleVrmFile = async (file: File) => {
    const scene = sceneRef.current;
    if (!scene) return;
    setVrmStatus('Loading VRM avatar...');
    const url = URL.createObjectURL(file);

    try {
      const loader = new GLTFLoader();
      loader.register((parser) => new VRMLoaderPlugin(parser));
      const gltf = await loader.loadAsync(url);
      const vrm = gltf.userData.vrm as VRM | undefined;

      if (!vrm) {
        setVrmStatus('File is not a valid VRM model.');
        URL.revokeObjectURL(url);
        return;
      }

      VRMUtils.removeUnnecessaryVertices(gltf.scene);
      VRMUtils.removeUnnecessaryJoints(gltf.scene);

      // Remove previous VRM if any
      if (vrmRef.current) {
        scene.remove(vrmRef.current.scene);
        VRMUtils.deepDispose(vrmRef.current.scene);
      }

      vrm.scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });

      // Face camera (+Z)
      VRMUtils.rotateVRM0(vrm);
      scene.add(vrm.scene);
      vrmRef.current = vrm;

      // Hide built-in sculpted bust while custom VRM is active
      if (avatarCtrlRef.current) {
        avatarCtrlRef.current.root.visible = false;
      }

      // Frame camera on VRM head
      const headNode = vrm.humanoid?.getNormalizedBoneNode('head');
      const headPos = new THREE.Vector3(0, 1.45, 0);
      if (headNode) {
        headNode.getWorldPosition(headPos);
      }
      cameraTargetRef.current.pos.set(0, headPos.y + 0.04, 1.25);
      cameraTargetRef.current.target.set(0, headPos.y - 0.04, 0);
      cameraTargetRef.current.active = true;

      setVrmFileName(file.name);
      setVrmStatus(null);
    } catch {
      setVrmStatus('Could not parse VRM file. Ensure it is a valid .vrm (0.x or 1.0).');
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const restoreBuiltInAvatar = () => {
    const scene = sceneRef.current;
    if (scene && vrmRef.current) {
      scene.remove(vrmRef.current.scene);
      VRMUtils.deepDispose(vrmRef.current.scene);
      vrmRef.current = null;
    }
    if (avatarCtrlRef.current) {
      avatarCtrlRef.current.root.visible = true;
    }
    setVrmFileName(null);
    setVrmStatus(null);
    const p = CAMERA_PRESETS[cameraPreset];
    cameraTargetRef.current.pos.set(...p.pos);
    cameraTargetRef.current.target.set(...p.target);
    cameraTargetRef.current.active = true;
  };

  // Mount Three.js WebGL scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Software WebGL detection via GPU renderer string
    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      queueMicrotask(() => setWebglLost(true));
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 640, container.clientHeight || 480);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const handleContextRestored = () => {
      setWebglLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    const initialLight = LIGHTING_PRESETS[stateRef.current.lightingPreset];
    scene.background = new THREE.Color(initialLight.bg);
    scene.fog = new THREE.FogExp2(initialLight.bg, 0.14);
    sceneRef.current = scene;

    // Mandatory procedural RoomEnvironment for PBR skin, cornea, and gold jewelry reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.55;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      34,
      (container.clientWidth || 640) / Math.max(1, container.clientHeight || 480),
      0.1,
      40
    );
    camera.position.set(...CAMERA_PRESETS.portrait.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.portrait.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 0.95;
    controls.maxDistance = 3.8;
    controls.minPolarAngle = Math.PI * 0.25;
    controls.maxPolarAngle = Math.PI * 0.65;
    controls.minAzimuthAngle = -Math.PI * 0.48;
    controls.maxAzimuthAngle = Math.PI * 0.48;

    const onControlStart = () => {
      cameraTargetRef.current.active = false;
    };
    controls.addEventListener('start', onControlStart);

    // 3-Point Studio Portrait Lighting Rig
    const hemiLight = new THREE.HemisphereLight(
      initialLight.fillSky,
      initialLight.fillGround,
      initialLight.fillIntensity
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(
      initialLight.keyColor,
      initialLight.keyIntensity
    );
    keyLight.position.set(1.8, 2.2, 2.6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 10;
    keyLight.shadow.camera.left = -2;
    keyLight.shadow.camera.right = 2;
    keyLight.shadow.camera.top = 2;
    keyLight.shadow.camera.bottom = -2;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.SpotLight(
      initialLight.rimColor,
      initialLight.rimIntensity,
      10,
      Math.PI / 3,
      0.7,
      1
    );
    rimLight.position.set(-1.9, 1.8, -1.6);
    scene.add(rimLight);

    // Subtle softbox catchlight panel for hardware GPU users
    let softbox: THREE.RectAreaLight | null = null;
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      softbox = new THREE.RectAreaLight(0xfff1e6, 1.35, 1.8, 1.2);
      softbox.position.set(-1.5, 0.9, 1.9);
      softbox.lookAt(0, 0.1, 0);
      scene.add(softbox);
    }

    lightsRef.current = { key: keyLight, hemi: hemiLight, rim: rimLight };

    // Architectural studio cyclorama backdrop curve (soft depth, zero harsh void)
    const backdropGeo = new THREE.CylinderGeometry(5.2, 5.2, 6, 36, 1, true, Math.PI * 0.65, Math.PI * 0.7);
    const backdropMat = new THREE.MeshStandardMaterial({
      color: 0x16141c,
      roughness: 0.92,
      metalness: 0.0,
      side: THREE.BackSide,
    });
    const backdrop = new THREE.Mesh(backdropGeo, backdropMat);
    backdrop.position.set(0, 0, -0.8);
    scene.add(backdrop);

    // Subtle warm studio halo ring behind portrait
    const haloGeo = new THREE.RingGeometry(0.88, 0.895, 64);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xd99372,
      transparent: true,
      opacity: 0.12,
      side: THREE.DoubleSide,
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.position.set(0, 0.08, -1.15);
    scene.add(halo);

    // Sculpted 3D portrait avatar
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const sculpted = createSculptedAvatar(appearance, maxAniso);
    scene.add(sculpted.root);
    avatarCtrlRef.current = sculpted;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Track normalized pointer coordinates for organic eye contact
    const pointer = { x: 0, y: 0 };
    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    // Responsive ResizeObserver
    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    // Animation loop with software WebGL fence-sync pacing (Three.js skill §2.3)
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;
    let vrmBlinkTimer = 3.0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function updateActiveVrm(vrm: VRM, dt: number, elapsed: number, viseme: VisemeSample) {
      const em = vrm.expressionManager;
      const emo = stateRef.current.emotion;
      if (em) {
        const targets: Record<string, number> = {
          happy: emo === 'happy' ? 0.85 : emo === 'warm' ? 0.45 : emo === 'playful' ? 0.6 : 0,
          relaxed: emo === 'warm' || emo === 'thoughtful' ? 0.5 : 0,
          surprised: emo === 'surprised' ? 0.8 : emo === 'curious' ? 0.25 : 0,
          sad: emo === 'empathetic' ? 0.45 : 0,
          aa: viseme.open,
          oh: viseme.round * 0.7,
          ee: viseme.wide * 0.6,
        };
        for (const [k, val] of Object.entries(targets)) {
          const curVal = em.getValue(k) ?? 0;
          em.setValue(k, THREE.MathUtils.damp(curVal, val, 10, dt));
        }

        // Periodic VRM blink
        vrmBlinkTimer -= dt;
        if (vrmBlinkTimer <= 0) vrmBlinkTimer = 2.6 + Math.random() * 3.2;
        const b = vrmBlinkTimer < 0.14 ? Math.sin((vrmBlinkTimer / 0.14) * Math.PI) : 0;
        em.setValue('blink', b);
      }

      // Subtle breathing & head expression on VRM humanoid bones
      const head = vrm.humanoid?.getNormalizedBoneNode('head');
      if (head) {
        head.rotation.y = THREE.MathUtils.damp(
          head.rotation.y,
          Math.sin(elapsed * 0.6) * 0.06 + pointer.x * 0.12,
          4,
          dt
        );
        head.rotation.x = THREE.MathUtils.damp(
          head.rotation.x,
          Math.sin(elapsed * 1.1) * 0.03 - pointer.y * 0.08,
          4,
          dt
        );
      }
      const chest = vrm.humanoid?.getNormalizedBoneNode('chest');
      if (chest) {
        chest.rotation.x = Math.sin(elapsed * 1.45) * 0.025;
      }

      vrm.update(dt);
    }

    function tick() {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      // Smooth damped camera preset transitions
      if (cameraTargetRef.current.active) {
        const camT = cameraTargetRef.current;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, camT.pos.x, 5.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, camT.pos.y, 5.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, camT.pos.z, 5.5, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, camT.target.x, 5.5, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, camT.target.y, 5.5, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, camT.target.z, 5.5, dt);

        if (
          camera.position.distanceTo(camT.pos) < 0.008 &&
          controls.target.distanceTo(camT.target) < 0.008
        ) {
          camT.active = false;
        }
      }

      controls.update();

      const viseme = stateRef.current.getVisemeSample();

      if (vrmRef.current) {
        updateActiveVrm(vrmRef.current, dt, elapsed, viseme);
      } else {
        sculpted.update(dt, elapsed, {
          emotion: stateRef.current.emotion,
          lipOpen: viseme.open,
          lipRound: viseme.round,
          lipWide: viseme.wide,
          lookX: pointer.x,
          lookY: pointer.y,
          isSpeaking: stateRef.current.isSpeaking,
          isListening: stateRef.current.isListening,
        });
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      sculpted.dispose();
      backdropGeo.dispose();
      backdropMat.dispose();
      haloGeo.dispose();
      haloMat.dispose();
      envTex.dispose();
      if (vrmRef.current) {
        VRMUtils.deepDispose(vrmRef.current.scene);
      }
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.name.toLowerCase().endsWith('.vrm')) {
      handleVrmFile(file);
    }
  };

  return (
    <div
      className="relative w-full h-full overflow-hidden bg-[#0E0D12] select-none"
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
    >
      {/* Dedicated isolated WebGL canvas container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Graceful fallback if WebGL context is unavailable */}
      {webglLost && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#0E0D12] text-center p-8">
          <p className="font-display text-3xl text-[#F2EEE9]">{companionName}</p>
          <p className="mt-2 text-sm text-[#A59D96] max-w-sm">
            3D WebGL context was interrupted. Reload the studio or enable hardware acceleration to restore the real-time avatar viewport.
          </p>
        </div>
      )}

      {/* Minimal Top-Left Portrait Caption (clean unboxed metadata, zero pills) */}
      <div className="pointer-events-none absolute top-5 left-6 z-10">
        <h2 className="font-display text-2xl font-medium tracking-wide text-[#F6F1EC]">
          {companionName}
        </h2>
        <div className="mt-0.5 flex items-center gap-2 text-xs text-[#A59D96]">
          <span className="capitalize">{emotion}</span>
          <span aria-hidden="true">·</span>
          <span>
            {isSpeaking
              ? 'Speaking'
              : isListening
              ? 'Listening'
              : vrmFileName
              ? `VRM: ${vrmFileName}`
              : 'Sculpted 3D Portrait'}
          </span>
        </div>
      </div>

      {/* VRM status message if loading or error */}
      {vrmStatus && (
        <div className="absolute top-5 right-6 z-10 rounded-lg border border-white/10 bg-[#141318]/95 px-3 py-1.5 text-xs text-[#E8CFC0]">
          {vrmStatus}
        </div>
      )}

      {/* Hidden VRM File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".vrm"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleVrmFile(f);
          e.target.value = '';
        }}
      />

      {/* Unified Collapsible Bottom Control Dock (Zero backdrop-blur over WebGL, zero side occlusion) */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center w-[min(680px,92%)]">
        <button
          type="button"
          onClick={() => setDockExpanded((v) => !v)}
          className="mb-1.5 inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-[#141318]/92 px-3 py-1 text-[11px] font-medium text-[#BFB7B0] hover:text-[#F6F1EC] hover:border-white/20 transition-colors whitespace-nowrap"
        >
          {dockExpanded ? (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              Hide Studio Controls
            </>
          ) : (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              Show Studio Controls
            </>
          )}
        </button>

        {dockExpanded && (
          <div className="w-full rounded-xl border border-white/10 bg-[#141318]/94 px-4 py-3 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Camera Presets */}
              <div className="flex items-center gap-1.5">
                <Camera className="w-3.5 h-3.5 text-[#8E8680] mr-1 shrink-0" />
                {(Object.keys(CAMERA_PRESETS) as CameraPreset[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => applyCameraPreset(key)}
                    className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap ${
                      cameraPreset === key
                        ? 'bg-[#D99372] text-[#0E0D12] font-semibold'
                        : 'text-[#BDB5AE] hover:text-[#F6F1EC] hover:bg-white/5'
                    }`}
                  >
                    {CAMERA_PRESETS[key].label}
                  </button>
                ))}
              </div>

              {/* Lighting Moods */}
              <div className="flex items-center gap-1.5">
                <Sun className="w-3.5 h-3.5 text-[#8E8680] mr-1 shrink-0" />
                {(Object.keys(LIGHTING_PRESETS) as LightingPreset[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setLightingPreset(key)}
                    className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap ${
                      lightingPreset === key
                        ? 'bg-white/14 text-[#F6F1EC] font-medium'
                        : 'text-[#BDB5AE] hover:text-[#F6F1EC] hover:bg-white/5'
                    }`}
                  >
                    {LIGHTING_PRESETS[key].label}
                  </button>
                ))}
              </div>

              {/* VRM Loader / Reset */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-md border border-white/12 text-[#E8CFC0] hover:bg-white/6 transition-colors whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Load VRM
                </button>
                {vrmFileName && (
                  <button
                    type="button"
                    onClick={restoreBuiltInAvatar}
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded-md text-[#A59D96] hover:text-[#F6F1EC] hover:bg-white/5 transition-colors whitespace-nowrap"
                    title="Restore built-in 3D sculpted portrait"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset
                  </button>
                )}
              </div>
            </div>

            {/* Expression Preview Strip */}
            <div className="mt-2.5 pt-2.5 border-t border-white/8 flex items-center gap-1 overflow-x-auto">
              <span className="text-[11px] text-[#8E8680] mr-2 whitespace-nowrap shrink-0">
                Expression
              </span>
              {EMOTIONS.map((emo) => (
                <button
                  key={emo}
                  type="button"
                  onClick={() => onSelectEmotion(emo)}
                  className={`px-2 py-1 text-[11px] capitalize rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    emotion === emo
                      ? 'bg-[#D99372]/20 text-[#F2C3AA] font-medium'
                      : 'text-[#9F9790] hover:text-[#F6F1EC] hover:bg-white/5'
                  }`}
                >
                  {emo}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
