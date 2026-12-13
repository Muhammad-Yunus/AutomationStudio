import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { PlcRuntimeSnapshot } from '../engine/ladderTypes.ts';
import type {
  FactoryPlantExtension,
  FactoryPlantInstance,
  FactoryPlantTelemetry,
} from '../factory/factoryTypes.ts';

interface Factory3DViewportProps {
  extension: FactoryPlantExtension;
  snapshot: PlcRuntimeSnapshot;
  tagMap: Record<string, string>;
  cameraPresetId: string;
  presetTrigger: number;
  spawnTrigger: number;
  resetTrigger: number;
  onSensorUpdate: (address: string, active: boolean) => void;
  onDirectInputAction?: (address: string, mode: 'momentary_no' | 'momentary_nc' | 'toggle', pressed: boolean) => void;
  onAnalogUpdate?: (address: string, value: number) => void;
  onTelemetryUpdate: (telemetry: FactoryPlantTelemetry) => void;
}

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

export const Factory3DViewport: React.FC<Factory3DViewportProps> = ({
  extension,
  snapshot,
  tagMap,
  cameraPresetId,
  presetTrigger,
  spawnTrigger,
  resetTrigger,
  onSensorUpdate,
  onDirectInputAction,
  onAnalogUpdate,
  onTelemetryUpdate,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;

  const tagMapRef = useRef(tagMap);
  tagMapRef.current = tagMap;

  const callbacksRef = useRef({ onSensorUpdate, onDirectInputAction, onAnalogUpdate, onTelemetryUpdate });
  callbacksRef.current = { onSensorUpdate, onDirectInputAction, onAnalogUpdate, onTelemetryUpdate };

  const sceneRef = useRef<THREE.Scene | null>(null);
  const plantRef = useRef<FactoryPlantInstance | null>(null);
  const cameraGoalRef = useRef<{ active: boolean; pos: THREE.Vector3; target: THREE.Vector3 }>({
    active: false,
    pos: new THREE.Vector3(0.5, 5.4, 9.2),
    target: new THREE.Vector3(0.2, 0.9, 0),
  });

  // Update camera preset
  useEffect(() => {
    const preset = extension.cameraPresets.find((p) => p.id === cameraPresetId) || extension.cameraPresets[0];
    if (preset) {
      cameraGoalRef.current.pos.set(...preset.position);
      cameraGoalRef.current.target.set(...preset.target);
      cameraGoalRef.current.active = true;
    }
  }, [extension, cameraPresetId, presetTrigger]);

  // Swap Factory Extension dynamically
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (plantRef.current) {
      scene.remove(plantRef.current.group);
      plantRef.current.dispose();
    }
    plantRef.current = extension.buildScene(scene);
  }, [extension]);

  // Handle manual "+ Box" spawn
  useEffect(() => {
    if (spawnTrigger > 0) {
      plantRef.current?.spawnWorkpiece();
    }
  }, [spawnTrigger]);

  // Handle reset
  useEffect(() => {
    if (resetTrigger > 0) {
      plantRef.current?.resetPlant();
    }
  }, [resetTrigger]);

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
      setWebglError('3D Factory viewport unavailable.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(container.clientWidth, 100);
    const height = Math.max(container.clientHeight, 100);
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('3D plant context paused.');
    };
    const handleContextRestored = () => setWebglError(null);
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf8fafc);
    scene.fog = new THREE.Fog(0xf8fafc, 16, 40);
    sceneRef.current = scene;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const hemi = new THREE.HemisphereLight(0xf8fafc, 0xcbd5e1, 0.9);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfffbeb, 1.35);
    key.position.set(8, 12, 8);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -9;
    key.shadow.camera.right = 9;
    key.shadow.camera.top = 9;
    key.shadow.camera.bottom = -9;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    scene.add(key);

    const rim = new THREE.DirectionalLight(0xe0f2fe, 0.5);
    rim.position.set(-7, 6, -6);
    scene.add(rim);

    const initialPreset = extension.cameraPresets[0];
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 80);
    camera.position.set(...initialPreset.position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 1.6;
    controls.maxDistance = 18;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.target.set(...initialPreset.target);
    controls.update();

    controls.addEventListener('start', () => {
      cameraGoalRef.current.active = false;
    });

    plantRef.current = extension.buildScene(scene);

    // Direct 3D raycast interaction for pushbuttons/switches
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let activeMomentary: { address: string; mode: 'momentary_no' | 'momentary_nc' | 'toggle' } | null = null;
    let lastHoverTime = 0;

    const findInteractiveHit = (clientX: number, clientY: number) => {
      if (!plantRef.current) return null;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(plantRef.current.group.children, true);
      for (const hit of hits) {
        let cur: THREE.Object3D | null = hit.object;
        while (cur) {
          if (cur.userData?.interactivePlcAddress) {
            return {
              address: String(cur.userData.interactivePlcAddress),
              mode: (cur.userData.interactiveMode || 'momentary_no') as 'momentary_no' | 'momentary_nc' | 'toggle',
            };
          }
          cur = cur.parent;
        }
      }
      return null;
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const hit = findInteractiveHit(e.clientX, e.clientY);
      if (!hit) return;
      e.stopImmediatePropagation();
      controls.enabled = false;
      activeMomentary = hit;
      callbacksRef.current.onDirectInputAction?.(hit.address, hit.mode, true);
    };

    const handlePointerUp = () => {
      if (activeMomentary) {
        if (activeMomentary.mode !== 'toggle') {
          callbacksRef.current.onDirectInputAction?.(activeMomentary.address, activeMomentary.mode, false);
        }
        activeMomentary = null;
      }
      controls.enabled = true;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverTime < 45) return;
      lastHoverTime = now;
      if (activeMomentary) return;
      const hit = findInteractiveHit(e.clientX, e.clientY);
      renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown, true);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let disposed = false;
    let lastTelemetryPush = 0;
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

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.06);

      if (cameraGoalRef.current.active) {
        const factor = isSoftwareGl ? 1 : 1 - Math.exp(-8 * Math.max(dt, 0.016));
        camera.position.lerp(cameraGoalRef.current.pos, factor);
        controls.target.lerp(cameraGoalRef.current.target, factor);
        if (
          camera.position.distanceTo(cameraGoalRef.current.pos) < 0.03 &&
          controls.target.distanceTo(cameraGoalRef.current.target) < 0.03
        ) {
          camera.position.copy(cameraGoalRef.current.pos);
          controls.target.copy(cameraGoalRef.current.target);
          cameraGoalRef.current.active = false;
        }
      }

      controls.update();

      if (plantRef.current) {
        const snap = snapshotRef.current;
        const telemetry = plantRef.current.step(dt, {
          plcOutputs: snap.bits,
          plcRegisters: snap.registers,
          plcRunning: snap.running,
          tagMap: tagMapRef.current,
          setSensorInput: callbacksRef.current.onSensorUpdate,
          setAnalogInput: callbacksRef.current.onAnalogUpdate,
        });

        const now = performance.now();
        if (now - lastTelemetryPush > 180) {
          lastTelemetryPush = now;
          callbacksRef.current.onTelemetryUpdate(telemetry);
        }
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (isSoftwareGl) frameId = window.setTimeout(tick, 40);
    else frameId = requestAnimationFrame(tick);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || disposed) return;
      const w = Math.max(entry.contentRect.width, 100);
      const h = Math.max(entry.contentRect.height, 100);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown, true);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      plantRef.current?.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, []);

  if (webglError) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#F8FAFC] text-[#475569] text-xs font-mono p-4 text-center">
        {webglError}
      </div>
    );
  }

  return <div ref={mountRef} data-capture-target="factory-3d" className="w-full h-full relative select-none overflow-hidden" />;
};
