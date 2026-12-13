import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { PlcHardwareProfile } from '../engine/plcProfiles.ts';
import type { PlcRuntimeSnapshot } from '../engine/ladderTypes.ts';
import { buildPlc3DModel, type Plc3DModelHandle } from '../plc3d/PlcFx5uBuilder.ts';

export type PlcCameraPresetKey = 'iso' | 'topX' | 'botY' | 'leds';

interface Plc3DViewportProps {
  profile: PlcHardwareProfile;
  snapshot: PlcRuntimeSnapshot;
  selectedAddress: string | null;
  cameraPreset: PlcCameraPresetKey;
  presetTrigger: number;
  onSelectTerminal: (address: string) => void;
  onToggleRunStop: () => void;
}

const CAMERA_PRESETS: Record<PlcCameraPresetKey, { pos: [number, number, number]; target: [number, number, number] }> = {
  iso: { pos: [0.35, 4.3, 5.2], target: [0.05, 0.2, 0.05] },
  topX: { pos: [0.55, 5.1, 1.35], target: [0.55, 0.85, -1.28] },
  botY: { pos: [0.55, 3.6, 4.7], target: [0.55, 0.65, 1.32] },
  leds: { pos: [0.85, 5.5, 0.9], target: [0.85, 1.2, 0.0] },
};

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const Plc3DViewport: React.FC<Plc3DViewportProps> = ({
  profile,
  snapshot,
  selectedAddress,
  cameraPreset,
  presetTrigger,
  onSelectTerminal,
  onToggleRunStop,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;

  const selectedRef = useRef(selectedAddress);
  selectedRef.current = selectedAddress;

  const callbacksRef = useRef({ onSelectTerminal, onToggleRunStop });
  callbacksRef.current = { onSelectTerminal, onToggleRunStop };

  const sceneRef = useRef<THREE.Scene | null>(null);
  const modelRef = useRef<Plc3DModelHandle | null>(null);
  const maxAnisoRef = useRef(4);
  const requestRenderRef = useRef<() => void>(() => {});
  const cameraGoalRef = useRef<{ active: boolean; pos: THREE.Vector3; target: THREE.Vector3 }>({
    active: false,
    pos: new THREE.Vector3(...CAMERA_PRESETS.iso.pos),
    target: new THREE.Vector3(...CAMERA_PRESETS.iso.target),
  });

  // Trigger camera transition when preset changes
  useEffect(() => {
    const p = CAMERA_PRESETS[cameraPreset];
    cameraGoalRef.current.pos.set(...p.pos);
    cameraGoalRef.current.target.set(...p.target);
    cameraGoalRef.current.active = true;
    requestRenderRef.current();
  }, [cameraPreset, presetTrigger]);

  // Rebuild 3D PLC hardware when profile changes
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (modelRef.current) {
      scene.remove(modelRef.current.root);
      modelRef.current.dispose();
    }
    const handle = buildPlc3DModel(profile, maxAnisoRef.current);
    modelRef.current = handle;
    scene.add(handle.root);
    requestRenderRef.current();
  }, [profile]);

  // Trigger render whenever PLC state or selection updates
  useEffect(() => {
    requestRenderRef.current();
  }, [snapshot, selectedAddress]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
    } catch {
      setWebglError('WebGL viewport unavailable in this browser context.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    maxAnisoRef.current = renderer.capabilities.getMaxAnisotropy();

    const width = Math.max(container.clientWidth, 100);
    const height = Math.max(container.clientHeight, 100);
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('3D graphics context paused.');
    };
    const handleContextRestored = () => {
      setWebglError(null);
      requestRenderRef.current();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf8fafc);
    scene.fog = new THREE.Fog(0xf8fafc, 18, 42);
    sceneRef.current = scene;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // Subtle studio floor grid under lying-flat PLC
    const gridHelper = new THREE.GridHelper(24, 24, 0xcbd5e1, 0xe2e8f0);
    gridHelper.position.y = -1.92;
    scene.add(gridHelper);

    // Three-point studio lighting
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x94a3b8, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.4);
    keyLight.position.set(6, 9, 8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -6;
    keyLight.shadow.camera.right = 6;
    keyLight.shadow.camera.top = 6;
    keyLight.shadow.camera.bottom = -6;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 0.65);
    rimLight.position.set(-6, 4, -6);
    scene.add(rimLight);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 80);
    camera.position.set(...CAMERA_PRESETS.iso.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 3.2;
    controls.maxDistance = 14;
    controls.maxPolarAngle = Math.PI * 0.58;
    controls.minPolarAngle = 0.05;
    controls.target.set(...CAMERA_PRESETS.iso.target);
    controls.update();

    controls.addEventListener('start', () => {
      cameraGoalRef.current.active = false;
    });
    controls.addEventListener('change', () => {
      requestRenderRef.current();
    });

    // Build initial FX5U model
    const handle = buildPlc3DModel(profile, maxAnisoRef.current);
    modelRef.current = handle;
    scene.add(handle.root);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycasting for clicking screw terminals & run switch
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };

    const onPointerDown = (ev: PointerEvent) => {
      downPos = { x: ev.clientX, y: ev.clientY };
    };

    const onPointerUp = (ev: PointerEvent) => {
      const dist = Math.hypot(ev.clientX - downPos.x, ev.clientY - downPos.y);
      if (dist > 6 || !modelRef.current) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const hits = raycaster.intersectObjects(modelRef.current.clickables, false);
      if (hits.length > 0) {
        const data = hits[0].object.userData;
        if (data?.type === 'terminal' && data.address) {
          callbacksRef.current.onSelectTerminal(data.address);
        } else if (data?.type === 'run-switch') {
          callbacksRef.current.onToggleRunStop();
        }
      }
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (!modelRef.current) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(modelRef.current.clickables, false);
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    // On-demand render scheduler with software-WebGL pacing
    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (sync && state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const dt = Math.min(clock.getDelta(), 0.05);
        const elapsed = clock.getElapsedTime();

        if (cameraGoalRef.current.active) {
          const factor = isSoftwareGl ? 1 : 1 - Math.exp(-9 * Math.max(dt, 0.016));
          camera.position.lerp(cameraGoalRef.current.pos, factor);
          controls.target.lerp(cameraGoalRef.current.target, factor);
          if (
            camera.position.distanceTo(cameraGoalRef.current.pos) < 0.02 &&
            controls.target.distanceTo(cameraGoalRef.current.target) < 0.02
          ) {
            camera.position.copy(cameraGoalRef.current.pos);
            controls.target.copy(cameraGoalRef.current.target);
            cameraGoalRef.current.active = false;
          } else {
            renderDirty = true;
          }
        }

        controls.update();

        if (modelRef.current) {
          const snap = snapshotRef.current;
          modelRef.current.updateState({
            running: snap.running,
            faultActive: snap.faultActive,
            commsActive: snap.commsActive,
            bits: snap.bits,
            selectedAddress: selectedRef.current,
            elapsedSec: elapsed,
          });
        }

        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    requestRenderRef.current = requestRender;
    requestRender();

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || disposed) return;
      const w = Math.max(entry.contentRect.width, 100);
      const h = Math.max(entry.contentRect.height, 100);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      modelRef.current?.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, []);

  if (webglError) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#F8FAFC] text-[#475569] text-xs font-mono p-4 text-center">
        <div>
          <p className="font-semibold text-[#0F172A] mb-1">3D PLC Twin Standby</p>
          <p>{webglError}</p>
        </div>
      </div>
    );
  }

  return <div ref={mountRef} data-capture-target="plc-3d" className="w-full h-full relative select-none overflow-hidden" />;
};
