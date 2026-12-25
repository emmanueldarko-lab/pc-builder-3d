import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { Html, Line, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { useSim } from "../stores/simulationStore";
import type { Component, InstalledInfo } from "../types";
import {
  ANCHOR_CAMERA, ANCHORS, CAMERA_PRESETS, CASE, CATEGORY_COLORS, CPU_SOCKET, DIMM_Z, FAN_MOUNTS, M2_Z,
  availableSlots, componentBox, componentPorts, heldBox, mbBottom, mbCenter, portPositionFor, slotPosition,
} from "./layout";

// ---------------------------------------------------------------------------
// Cable type table (mirror of backend CABLES)
// ---------------------------------------------------------------------------
export const CABLE_DEFS: Record<string, { a: string; b: string; label: string; internal: boolean }> = {
  atx24: { a: "atx24", b: "atx24", label: "24-pin ATX motherboard power", internal: true },
  eps8: { a: "eps8", b: "eps8", label: "8-pin EPS CPU power", internal: true },
  pcie8: { a: "pcie8", b: "pcie8", label: "PCIe 8-pin GPU power", internal: true },
  "12v2x6": { a: "12v2x6", b: "12v2x6", label: "12V-2x6 GPU power", internal: true },
  sata_power: { a: "sata_power", b: "sata_power", label: "SATA power", internal: true },
  sata_data: { a: "sata_data", b: "sata_data", label: "SATA data", internal: true },
  fp_power: { a: "front_panel", b: "front_panel", label: "Front panel power switch", internal: true },
  fp_reset: { a: "front_panel", b: "front_panel", label: "Front panel reset switch", internal: true },
  fp_power_led: { a: "front_panel", b: "front_panel", label: "Front panel power LED", internal: true },
  fp_hdd_led: { a: "front_panel", b: "front_panel", label: "Front panel storage LED", internal: true },
  cpu_fan: { a: "cooler_fan", b: "cpu_fan", label: "CPU fan connector", internal: true },
  pump: { a: "pump", b: "fan_header", label: "AIO pump connector", internal: true },
  case_fan: { a: "fan", b: "fan_header", label: "Case fan connector", internal: true },
  front_usb: { a: "front_usb", b: "usb3", label: "Front USB 3.0 header", internal: true },
  front_audio: { a: "front_audio", b: "audio_header", label: "Front HD audio header", internal: true },
  hdmi: { a: "display_out_hdmi", b: "display_in_hdmi", label: "HDMI display cable", internal: false },
  displayport: { a: "display_out_dp", b: "display_in_dp", label: "DisplayPort cable", internal: false },
  usb: { a: "usb_device", b: "usb_host", label: "USB peripheral cable", internal: false },
  audio_35mm: { a: "audio_out_35mm", b: "audio_in_35mm", label: "3.5mm audio cable", internal: false },
  ethernet: { a: "ethernet", b: "ethernet", label: "Ethernet cable", internal: false },
};

/** Human-readable connector names used on the in-scene port markers. */
export const PORT_LABEL: Record<string, string> = {
  atx24: "24-pin ATX", eps8: "CPU 8-pin EPS", pcie8: "PCIe 8-pin", "12v2x6": "12V-2x6", sata_power: "SATA power", sata_data: "SATA data",
  front_panel: "Front panel header", cooler_fan: "Cooler fan connector", cpu_fan: "CPU_FAN header", pump: "AIO pump", fan_header: "Fan header", fan: "Fan connector",
  front_usb: "Front USB", usb3: "USB 3 header", front_audio: "Front audio", audio_header: "HD audio header",
  usb_device: "USB plug", usb_host: "USB port", audio_out_35mm: "3.5mm jack", audio_in_35mm: "3.5mm input", ethernet: "Ethernet",
  display_out_hdmi: "HDMI output", display_out_dp: "DisplayPort output", display_in_hdmi: "HDMI input", display_in_dp: "DisplayPort input",
};

function distYZ(a: [number, number, number], b: [number, number, number]) {
  return Math.hypot(a[1] - b[1], a[2] - b[2]);
}

// ---------------------------------------------------------------------------
// Camera rig with preset / anchor transitions
// ---------------------------------------------------------------------------
function CaseInteriorLight() {
  const open = useSim((s) => s.payload?.state.caseOpen ?? true);
  if (!open) return null;
  return <pointLight position={[-3, 29, 8]} intensity={220} distance={52} decay={1.6} color="#e2e8f0" />;
}

function CameraRig() {
  const controls = useRef<any>(null);
  const { camera } = useThree();
  const preset = useSim((s) => s.cameraPreset);
  const focusAnchor = useSim((s) => s.focusAnchor);
  const focusNonce = useSim((s) => s.focusNonce);
  const desired = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 }>({ pos: new THREE.Vector3(-66, 50, 64), target: new THREE.Vector3(-2, 21, 0) });
  const animating = useRef(false);

  useEffect(() => {
    const cfg = (focusAnchor && ANCHOR_CAMERA[focusAnchor]) || CAMERA_PRESETS[preset] || CAMERA_PRESETS.default;
    desired.current = { pos: new THREE.Vector3(...cfg.position), target: new THREE.Vector3(...cfg.target) };
    animating.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset, focusAnchor, focusNonce]);

  useFrame((_, delta) => {
    if (!animating.current || !controls.current) return;
    const k = Math.min(1, delta * 5.5);
    camera.position.lerp(desired.current.pos, k);
    controls.current.target.lerp(desired.current.target, k);
    controls.current.update();
    if (camera.position.distanceTo(desired.current.pos) < 0.4 && controls.current.target.distanceTo(desired.current.target) < 0.3) {
      animating.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={12}
      maxDistance={190}
      maxPolarAngle={Math.PI * 0.86}
      target={[-2, 21, 0]}
    />
  );
}

// ---------------------------------------------------------------------------
// Basic box part
// ---------------------------------------------------------------------------
function BoxMesh({ size, color, position, rotation, emissive, emissiveIntensity, opacity, onClick, onPointerOver, onPointerOut }: {
  size: [number, number, number]; color: string; position: [number, number, number]; rotation?: [number, number, number];
  emissive?: string; emissiveIntensity?: number; opacity?: number;
  onClick?: (e: ThreeEvent<MouseEvent>) => void; onPointerOver?: (e: ThreeEvent<PointerEvent>) => void; onPointerOut?: (e: ThreeEvent<PointerEvent>) => void;
}) {
  return (
    <mesh position={position} rotation={rotation as any} onClick={onClick} onPointerOver={onPointerOver} onPointerOut={onPointerOut} castShadow={false}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={color}
        metalness={0.45}
        roughness={0.42}
        emissive={emissive || "#000000"}
        emissiveIntensity={emissiveIntensity ?? 0}
        transparent={opacity !== undefined && opacity < 1}
        opacity={opacity ?? 1}
      />
    </mesh>
  );
}

// ---------------------------------------------------------------------------
// Computer case
// ---------------------------------------------------------------------------
function CaseModel({ installed, hasCase }: { installed: Record<string, InstalledInfo>; hasCase: boolean }) {
  const caseOpen = useSim((s) => s.payload?.state.caseOpen ?? true);
  const transparent = useSim((s) => s.transparent);
  const setCaseOpen = useSim((s) => s.setCaseOpen);
  const runPost = useSim((s) => s.runPost);
  const busy = useSim((s) => s.busy);
  const post = useSim((s) => s.post);
  const powerSwitch = useSim((s) => s.payload?.state.powerSwitch ?? true);
  const setPowerSwitch = useSim((s) => s.setPowerSwitch);
  const activeCable = useSim((s) => s.activeCable);
  const guideCable = useSim((s) => s.guideCable);
  // While wiring, the front-panel buttons must not swallow clicks meant for the glowing port markers.
  const passThrough = !!activeCable || !!guideCable;
  const [hoverPower, setHoverPower] = useState(false);

  const edges = useMemo(() => {
    const geo = new THREE.BoxGeometry(CASE.w, CASE.h, CASE.d);
    return new THREE.EdgesGeometry(geo);
  }, []);

  useEffect(() => () => { edges.dispose(); }, [edges]);

  const frameColor = "#5d769a";
  const ledColor = post?.result === "FAILED" ? "#f43f5e" : post?.result ? "#34d399" : "#22d3ee";
  const panelOpacity = transparent ? 0.12 : 0.28;

  return (
    <group>
      {/* Structural frame */}
      <lineSegments geometry={edges} position={[0, 22.5, 0]}>
        <lineBasicMaterial color={frameColor} />
      </lineSegments>
      {/* Interior floor / tray / top / rear / front */}
      <BoxMesh size={[CASE.w, 0.3, CASE.d]} position={[0, 0.15, 0]} color="#141c2c" />
      <BoxMesh size={[0.3, CASE.h, CASE.d]} position={[10.35, 22.5, 0]} color="#162033" />
      <BoxMesh size={[CASE.w, 0.3, CASE.d]} position={[0, 44.85, 0]} color="#141c2c" />
      <BoxMesh size={[CASE.w, CASE.h, 0.3]} position={[0, 22.5, 22.35]} color="#131b2b" />
      <BoxMesh size={[CASE.w, CASE.h, 0.3]} position={[0, 22.5, -22.35]} color="#1d2c48" />
      {/* Front mesh grille hint */}
      <BoxMesh size={[CASE.w - 2, 30, 0.1]} position={[0, 22, -22.6]} color="#0f1a2e" opacity={0.7} />

      {/* Left side panel: slides away when opened */}
      {hasCase && (
        <group position={[caseOpen ? -34 : -10.55, 22.5, 0]}>
          <mesh rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[CASE.d, CASE.h]} />
            <meshPhysicalMaterial
              color={transparent ? "#9ad9ff" : "#7dd3fc"}
              transparent
              opacity={caseOpen ? 0.18 : panelOpacity}
              roughness={0.08}
              metalness={0.1}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      )}

      {/* Power button on the front top */}
      {hasCase && (
        <group
          position={[3.2, 42.6, -22.75]}
          onClick={(e) => { if (passThrough) return; e.stopPropagation(); if (!busy) runPost(); }}
          onPointerOver={(e) => { if (passThrough) return; e.stopPropagation(); setHoverPower(true); document.body.style.cursor = "pointer"; }}
          onPointerOut={() => { setHoverPower(false); document.body.style.cursor = "auto"; }}
        >
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[1.15, 1.15, 0.5, 24]} />
            <meshStandardMaterial color={hoverPower ? "#fde68a" : "#334155"} emissive={ledColor} emissiveIntensity={hoverPower ? 1.4 : 0.55} metalness={0.6} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0, -0.32]} rotation={[Math.PI / 2, 0, 0]}>
            <ringGeometry args={[1.25, 1.6, 28]} />
            <meshBasicMaterial color={ledColor} transparent opacity={0.85} />
          </mesh>
        </group>
      )}
      {/* Front panel LEDs / power switch indicator */}
      {hasCase && (
        <mesh position={[6.2, 42.6, -22.62]}>
          <circleGeometry args={[0.45, 16]} />
          <meshBasicMaterial color={powerSwitch ? "#34d399" : "#475569"} />
        </mesh>
      )}
      {hasCase && (
        <mesh
          position={[8.2, 42.6, -22.62]}
          onClick={(e) => { if (passThrough) return; e.stopPropagation(); setPowerSwitch(!powerSwitch); }}
          onPointerOver={(e) => { if (passThrough) return; e.stopPropagation(); document.body.style.cursor = "pointer"; }}
          onPointerOut={() => { document.body.style.cursor = "auto"; }}
        >
          <circleGeometry args={[0.6, 16]} />
          <meshBasicMaterial color={powerSwitch ? "#f59e0b" : "#334155"} />
        </mesh>
      )}
    </group>
  );
}

// ---------------------------------------------------------------------------
// Motherboard with sockets/slots drawn
// ---------------------------------------------------------------------------
function MotherboardModel({ comp }: { comp: Component }) {
  const center = mbCenter(comp);
  const size = [0.32, 38.5 - mbBottom(comp), 24.4] as [number, number, number];
  const selectedId = useSim((s) => s.selectedId);
  const select = useSim((s) => s.select);
  const transparentMb = useSim((s) => s.transparentMb);
  const activeCable = useSim((s) => s.activeCable);
  const guideCable = useSim((s) => s.guideCable);
  const selected = selectedId === comp.id;
  return (
    <group>
      <BoxMesh
        size={size}
        position={center}
        color="#14532d"
        opacity={transparentMb ? 0.22 : 1}
        emissive={selected ? "#22d3ee" : "#000000"}
        emissiveIntensity={selected ? 0.25 : 0}
        onClick={(e) => { if (activeCable || guideCable) return; e.stopPropagation(); select(comp.id); }}
      />
      {/* CPU socket plate */}
      <BoxMesh size={[0.4, 5.6, 5.6]} position={[9.12, 32, 13.5]} color="#1e293b" />
      {/* DIMM slot strips */}
      {Object.entries(DIMM_Z).map(([slot, z]) => (
        <BoxMesh key={slot} size={[0.45, 13.8, 0.6]} position={[9.12, 32.1, z]} color="#334155" />
      ))}
      {/* PCIe x16 slot */}
      <BoxMesh size={[0.5, 1.1, 9]} position={[9.12, 17, 11]} color="#1f2937" />
      {/* M.2 slots */}
      {Object.entries(M2_Z).map(([slot, z]) => (
        <BoxMesh key={slot} size={[0.4, 8.4, 2.4]} position={[9.12, 23.5, z]} color="#0f172a" />
      ))}
      {/* Chipset heatsink */}
      <BoxMesh size={[0.7, 4.5, 4.5]} position={[9.05, 15, 4]} color="#334155" />
    </group>
  );
}

// ---------------------------------------------------------------------------
// Installed component mesh
// ---------------------------------------------------------------------------
function InstalledPart({ comp, info, mb }: { comp: Component; info: InstalledInfo; mb?: Component | null }) {
  const box = componentBox(comp, info, mb);
  const selectedId = useSim((s) => s.selectedId);
  const select = useSim((s) => s.select);
  const exploded = useSim((s) => s.exploded);
  const held = useSim((s) => s.held);
  const activeCable = useSim((s) => s.activeCable);
  const guideCable = useSim((s) => s.guideCable);
  const selected = selectedId === comp.id;

  let offset: [number, number, number] = [0, 0, 0];
  if (exploded) {
    if (["cpu", "cooler", "ram"].includes(comp.category)) offset = [-10, 0, 0];
    else if (comp.category === "gpu") offset = [-8, -2, 0];
    else if (comp.category === "psu") offset = [-7, 0, 0];
    else if (comp.category === "storage") offset = [-5, 0, 0];
    else if (comp.category === "motherboard") offset = [0, 0, 0];
  }
  const pos: [number, number, number] = [box.position[0] + offset[0], box.position[1] + offset[1], box.position[2] + offset[2]];

  // Do not swallow clicks while the user is holding a component (drop catcher handles it).
  // In cable mode the click must pass through to the glowing port marker that may sit behind this part.
  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (held || activeCable || guideCable) return;
    e.stopPropagation();
    select(comp.id);
  };

  if (comp.category === "cooler" && comp.specs?.type === "liquid") {
    const rad = Number(comp.specs?.radiator_size_mm || 240) / 10;
    return (
      <group onClick={handleClick}>
        <BoxMesh size={[2.4, 6, 6]} position={pos} color={CATEGORY_COLORS.cooler} emissive={selected ? "#22d3ee" : "#000"} emissiveIntensity={selected ? 0.4 : 0} />
        <BoxMesh size={[12, 2.8, rad]} position={[-2 + offset[0], 41.6, 2]} color="#475569" emissive={selected ? "#22d3ee" : "#000"} emissiveIntensity={selected ? 0.3 : 0} />
        <BoxMesh size={[0.6, 12, 12]} position={[-8.4 + offset[0], 41.6, 2]} color="#334155" opacity={0.7} />
      </group>
    );
  }
  if (comp.category === "fan") {
    return (
      <group onClick={handleClick}>
        <mesh position={pos} rotation={comp.specs?.size_mm === 140 ? [0, 0, 0] : [0, 0, 0]}>
          <boxGeometry args={box.size} />
          <meshStandardMaterial color={selected ? "#38bdf8" : CATEGORY_COLORS.fan} emissive={selected ? "#22d3ee" : "#000"} emissiveIntensity={selected ? 0.5 : 0} transparent opacity={0.85} />
        </mesh>
        <mesh position={[pos[0], pos[1], pos[2]]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[4.6, 0.5, 8, 24]} />
          <meshStandardMaterial color="#0c4a6e" />
        </mesh>
      </group>
    );
  }
  if (comp.category === "monitor") {
    return (
      <group onClick={handleClick}>
        <BoxMesh size={box.size} position={pos} color={selected ? "#1e3a8a" : "#0b1220"} emissive={selected ? "#22d3ee" : "#0e7490"} emissiveIntensity={selected ? 0.5 : 0.35} />
        {/* screen */}
        <mesh position={[pos[0] - 1.05, pos[1], pos[2]]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[43, 25]} />
          <meshBasicMaterial color={useSim.getState().post ? "#0ea5e9" : "#0f172a"} transparent opacity={0.92} />
        </mesh>
        <BoxMesh size={[3, 6, 3]} position={[pos[0], 3, pos[2]]} color="#1e293b" />
        <BoxMesh size={[10, 0.8, 18]} position={[pos[0], 0.4, pos[2]]} color="#1e293b" />
      </group>
    );
  }
  if (comp.category === "ram") {
    const modules = Math.max(1, Number(comp.specs?.modules || 1));
    const z0 = box.position[2];
    const slots = Object.keys(DIMM_Z);
    const idx = slots.indexOf(info.slot);
    const sticks = [0, 1].slice(0, modules).map((i) => {
      const slotName = slots[Math.min(slots.length - 1, idx + i)] || info.slot;
      return DIMM_Z[slotName] ?? z0;
    });
    return (
      <group onClick={handleClick}>
        {sticks.map((z, i) => (
          <group key={i}>
            <BoxMesh size={[3.3, 13.3, 0.85]} position={[pos[0], pos[1], z]} color={CATEGORY_COLORS.ram} emissive={selected ? "#22d3ee" : "#000"} emissiveIntensity={selected ? 0.4 : 0} />
            <BoxMesh size={[0.4, 13.8, 1.0]} position={[9.0, pos[1], z]} color="#a78bfa" opacity={0.85} />
          </group>
        ))}
      </group>
    );
  }
  return (
    <group onClick={handleClick}>
      <BoxMesh
        size={box.size}
        position={pos}
        color={box.color}
        emissive={selected ? "#22d3ee" : "#000000"}
        emissiveIntensity={selected ? 0.4 : 0}
        onPointerOver={(e) => { if (!held) { e.stopPropagation(); document.body.style.cursor = "pointer"; } }}
        onPointerOut={() => { document.body.style.cursor = "auto"; }}
      />
      {comp.category === "cpu" && <BoxMesh size={[0.15, 3.2, 3.2]} position={[pos[0] - 0.32, pos[1], pos[2]]} color="#e2e8f0" />}
      {comp.category === "gpu" && (
        <>
          <BoxMesh size={[11.4, box.size[1] + 0.3, box.size[2] * 0.94]} position={[pos[0], pos[1], pos[2]]} color="#111827" />
          <mesh position={[pos[0] + 3, pos[1], pos[2] - box.size[2] * 0.2]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[4, 4, 11.2, 20]} />
            <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.3} />
          </mesh>
        </>
      )}
      {comp.category === "psu" && <BoxMesh size={[1.2, 5, 9]} position={[pos[0] - 4.2, pos[1], pos[2] - 2]} color="#0f172a" />}
    </group>
  );
}

// ---------------------------------------------------------------------------
// Held component following the pointer + slot hints
// ---------------------------------------------------------------------------
function HeldComponent() {
  const held = useSim((s) => s.held);
  const heldPos = useSim((s) => s.heldPos);
  const catalog = useSim((s) => s.catalog);
  const payload = useSim((s) => s.payload);
  const exploded = useSim((s) => s.exploded);
  if (!held || !payload) return null;
  const comp = catalog.find((c) => c.id === held.componentId);
  if (!comp) return null;
  const { size, color } = heldBox(comp);
  const rotX = (held.rotation * Math.PI) / 180;
  const validSlots = availableSlots(comp.category, payload.state.installed, catalog).filter((slot) => {
    const occ = Object.entries(payload.state.installed).find(([, info]) => info.slot === slot);
    return !occ || occ[0] === comp.id;
  });
  const advanced = payload.state.advanced;
  const nearest = validSlots
    .map((slot) => ({ slot, pos: slotPosition(comp.category, slot, comp, undefined) }))
    .sort((a, b) => distYZ(heldPos, a.pos) - distYZ(heldPos, b.pos))[0];
  const radius = advanced.snapping && payload.build.mode === "advanced" ? 12 : 4.5;
  const inRange = nearest && distYZ(heldPos, nearest.pos) <= radius;

  return (
    <group>
      <group position={heldPos} rotation={[rotX, 0, 0]}>
        <mesh>
          <boxGeometry args={size} />
          <meshStandardMaterial color={color} emissive={inRange ? "#22d3ee" : "#f59e0b"} emissiveIntensity={0.55} transparent opacity={0.88} metalness={0.4} roughness={0.35} />
        </mesh>
        <mesh>
          <boxGeometry args={[size[0] * 1.03, size[1] * 1.03, size[2] * 1.03]} />
          <meshBasicMaterial color={inRange ? "#22d3ee" : "#f59e0b"} wireframe transparent opacity={0.6} />
        </mesh>
      </group>
      {/* Guidance rings at every valid mounting point (both modes: highlights never install by themselves) */}
      {validSlots.map((slot) => {
        const p = slotPosition(comp.category, slot, comp, undefined);
        const isNearest = nearest?.slot === slot;
        return (
          <mesh key={slot} position={p} rotation={[0, Math.PI / 2, 0]}>
            <ringGeometry args={[isNearest ? 2.4 : 1.4, isNearest ? 3.1 : 1.9, 32]} />
            <meshBasicMaterial color={isNearest ? "#22d3ee" : "#f59e0b"} transparent opacity={isNearest ? (inRange ? 1 : 0.65) : 0.3} side={THREE.DoubleSide} />
          </mesh>
        );
      })}
      {/* Placement ghost preview at the nearest slot */}
      {inRange && nearest && (() => {
        const gp = slotPosition(comp.category, nearest.slot, comp, undefined);
        return (
          <mesh position={gp} rotation={[0, 0, 0]}>
            <boxGeometry args={[size[0] * 0.98, size[1] * 0.98, size[2] * 0.98]} />
            <meshBasicMaterial color="#22d3ee" transparent opacity={0.16} />
          </mesh>
        );
      })()}
    </group>
  );
}

// ---------------------------------------------------------------------------
// Drop catcher: tracks pointer and handles drop while holding a component
// ---------------------------------------------------------------------------
function DropCatcher() {
  const held = useSim((s) => s.held);
  const payload = useSim((s) => s.payload);
  const catalog = useSim((s) => s.catalog);
  const heldPos = useSim((s) => s.heldPos);
  const setHeldPos = useSim((s) => s.setHeldPos);
  const install = useSim((s) => s.install);
  const setNotice = useSim((s) => s.setNotice);
  const busy = useSim((s) => s.busy);

  if (!held || !payload) return null;
  const comp = catalog.find((c) => c.id === held.componentId);
  if (!comp) return null;
  const isExternal = ["monitor", "keyboard", "mouse", "speaker", "network", "usb_storage"].includes(comp.category);
  const planeX = isExternal ? -53 : 7.5;

  const rayPoint = (ray: THREE.Ray): [number, number, number] | null => {
    if (Math.abs(ray.direction.x) < 1e-5) return null;
    const t = (planeX - ray.origin.x) / ray.direction.x;
    if (t < 0) return null;
    const p = ray.origin.clone().add(ray.direction.clone().multiplyScalar(t));
    const y = isExternal ? Math.max(1, Math.min(42, p.y)) : Math.max(2, Math.min(44, p.y));
    const z = isExternal ? Math.max(-24, Math.min(28, p.z)) : Math.max(-21, Math.min(21, p.z));
    return [planeX, y, z];
  };

  const onMove = (e: ThreeEvent<PointerEvent>) => {
    const p = rayPoint(e.ray);
    if (p) setHeldPos(p);
  };

  const onDrop = (e: ThreeEvent<MouseEvent>) => {
    if (busy) return;
    e.stopPropagation();
    const installed = payload.state.installed;
    const validSlots = availableSlots(comp.category, installed, catalog).filter((slot) => {
      if (slot === "external") return true; // each external peripheral category has its own desk position
      const occ = Object.entries(installed).find(([, info]) => info.slot === slot);
      return !occ || occ[0] === comp.id;
    });
    if (!validSlots.length) {
      setNotice({ kind: "warn", text: `There is no available mounting point for ${comp.name}. Install the required components first.` });
      return;
    }
    const advanced = payload.state.advanced;
    const isAdvanced = payload.build.mode === "advanced";
    // Click-to-place: intersect the pointer ray with each mounting point's own depth plane
    // (the held part rides a plane slightly in front of the slot, so a raw 3D ray distance
    // would reject a pointer that is visually right on the target). The closest mounting
    // point within tolerance wins. Orientation is never corrected here — the backend still
    // rejects a mis-oriented part.
    const clickRadius = isAdvanced && advanced.snapping ? 9 : 6;
    let hit: { slot: string; d: number } | null = null;
    for (const slot of validSlots) {
      const p = slotPosition(comp.category, slot, comp, undefined);
      if (Math.abs(e.ray.direction.x) < 1e-4) continue;
      const t = (p[0] - e.ray.origin.x) / e.ray.direction.x;
      if (t <= 0) continue;
      const hx = e.ray.origin.y + e.ray.direction.y * t;
      const hz = e.ray.origin.z + e.ray.direction.z * t;
      const d = Math.hypot(hx - p[1], hz - p[2]);
      if (d <= clickRadius && (!hit || d < hit.d)) hit = { slot, d };
    }
    if (hit) {
      const effectiveRotation = isAdvanced && advanced.alignment ? 0 : held.rotation;
      void install(comp.id, hit.slot, effectiveRotation);
      return;
    }
    const p = rayPoint(e.ray) || heldPos;
    setHeldPos(p);
    const nearest = validSlots
      .map((slot) => ({ slot, pos: slotPosition(comp.category, slot, comp, undefined) }))
      .sort((a, b) => distYZ(p, a.pos) - distYZ(p, b.pos))[0];
    const radius = isAdvanced && advanced.snapping ? 12 : 4.5;
    const d = distYZ(p, nearest.pos);
    if (d > radius) {
      setNotice({
        kind: "info",
        text: isAdvanced && advanced.guidance
          ? `Move ${comp.name} closer to the highlighted mounting point and click to install.`
          : `The component is not positioned over a mounting point. Move it closer and try again.`,
      });
      return;
    }
    const effectiveRotation = isAdvanced && advanced.alignment ? 0 : held.rotation;
    void install(comp.id, nearest.slot, effectiveRotation);
  };

  return (
    <mesh position={[-14, 22, 0]} rotation={[0, -Math.PI / 2, 0]} onPointerMove={onMove} onClick={onDrop}>
      <planeGeometry args={[260, 260]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}

// ---------------------------------------------------------------------------
// Cables: rendered curves + port markers for the active cable
// ---------------------------------------------------------------------------
function CablesLayer() {
  const payload = useSim((s) => s.payload);
  const catalog = useSim((s) => s.catalog);
  const activeCable = useSim((s) => s.activeCable);
  const cableFrom = useSim((s) => s.cableFrom);
  const setCableFrom = useSim((s) => s.setCableFrom);
  const connect = useSim((s) => s.connect);
  const busy = useSim((s) => s.busy);
  if (!payload) return null;
  const installed = payload.state.installed;
  const byId = (id: string) => catalog.find((c) => c.id === id);

  const curves: { id: string; points: [number, number, number][]; color: string }[] = [];
  const usedIndex: Record<string, number> = {};
  for (const conn of payload.state.connections) {
    const def = CABLE_DEFS[conn.type];
    const fromComp = byId(conn.from);
    const toComp = byId(conn.to);
    if (!def || !fromComp || !toComp) continue;
    const fromPorts = componentPorts(fromComp);
    const toPorts = componentPorts(toComp);
    let pf: string | null = null;
    let pt: string | null = null;
    if (fromPorts[def.a] && toPorts[def.b]) { pf = def.a; pt = def.b; }
    else if (fromPorts[def.b] && toPorts[def.a]) { pf = def.b; pt = def.a; }
    if (!pf || !pt) continue;
    const key = `${conn.type}:${conn.from}:${conn.to}`;
    const idx = usedIndex[key] || 0;
    usedIndex[key] = idx + 1;
    const a = portPositionFor(fromComp, installed[conn.from], pf, idx);
    const b = portPositionFor(toComp, installed[conn.to], pt, idx);
    if (!a || !b) continue;
    const mid = new THREE.Vector3((a[0] + b[0]) / 2 - 4 - idx, (a[1] + b[1]) / 2 + 3, (a[2] + b[2]) / 2);
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(...a), mid, new THREE.Vector3(...b));
    const pts = curve.getPoints(24).map((p) => [p.x, p.y, p.z] as [number, number, number]);
    const color = def.internal ? (conn.type.includes("12v") || conn.type.includes("pcie") || conn.type.includes("atx") || conn.type.includes("eps") ? "#f59e0b" : "#38bdf8") : "#a78bfa";
    curves.push({ id: conn.id, points: pts, color });
  }

  // Port markers for the active cable type
  const markers: { key: string; comp: Component; port: string; pos: [number, number, number]; index: number; label: string }[] = [];
  if (activeCable && CABLE_DEFS[activeCable]) {
    const def = CABLE_DEFS[activeCable];
    for (const [cid, info] of Object.entries(installed)) {
      const comp = byId(cid);
      if (!comp) continue;
      const ports = componentPorts(comp);
      for (const port of [def.a, def.b]) {
        const count = ports[port] || 0;
        for (let i = 0; i < Math.min(count, 4); i++) {
          const pos = portPositionFor(comp, info, port, i);
          if (!pos) continue;
          markers.push({ key: `${cid}:${port}:${i}`, comp, port, pos, index: i, label: PORT_LABEL[port] || port });
        }
      }
    }
  }

  return (
    <group>
      {curves.map((c) => (
        <Line key={c.id} points={c.points} color={c.color} lineWidth={2.2} transparent opacity={0.9} />
      ))}
      {markers.map((m) => {
        const isSource = cableFrom && cableFrom.componentId === m.comp.id && cableFrom.port === m.port;
        const color = isSource ? "#f59e0b" : "#22d3ee";
        const click = (e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          if (busy || !activeCable) return;
          if (!cableFrom) {
            setCableFrom({ componentId: m.comp.id, port: m.port });
          } else if (cableFrom.componentId === m.comp.id && cableFrom.port === m.port) {
            setCableFrom(null);
          } else {
            void connect(activeCable, cableFrom.componentId, m.comp.id, cableFrom.port, m.port);
          }
        };
        return (
          <group key={m.key} position={m.pos}>
            {/* Halo + core are drawn on top of the case geometry so a hidden header is still visible */}
            <mesh renderOrder={998} raycast={() => null}>
              <sphereGeometry args={[1.7, 16, 16]} />
              <meshBasicMaterial color={color} transparent opacity={0.3} depthTest={false} depthWrite={false} />
            </mesh>
            <mesh renderOrder={999} raycast={() => null}>
              <sphereGeometry args={[isSource ? 1.05 : 0.95, 16, 16]} />
              <meshBasicMaterial color={color} depthTest={false} depthWrite={false} toneMapped={false} />
            </mesh>
            {/* Generous invisible hit sphere so the connector is easy to click */}
            <mesh
              renderOrder={1000}
              onClick={click}
              onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = "pointer"; }}
              onPointerOut={() => { document.body.style.cursor = "auto"; }}
            >
              <sphereGeometry args={[3.4, 12, 12]} />
              <meshBasicMaterial transparent opacity={0} depthTest={false} depthWrite={false} />
            </mesh>
            <Html center position={[0, 2.8, 0]} zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
              <div
                className="whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[10px] font-semibold shadow"
                style={{ borderColor: isSource ? "rgba(245,158,11,0.7)" : "rgba(34,211,238,0.7)", background: "rgba(2,6,23,0.9)", color: isSource ? "#fde68a" : "#a5f3fc" }}
              >
                {m.label}{isSource ? " · selected" : ""}
              </div>
            </Html>
          </group>
        );
      })}
    </group>
  );
}

// ---------------------------------------------------------------------------
// Highlight beacon for located diagnostics
// ---------------------------------------------------------------------------
function FocusBeacon() {
  const anchor = useSim((s) => s.focusAnchor);
  const nonce = useSim((s) => s.focusNonce);
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (ref.current) {
      const s = 1 + Math.sin(clock.getElapsedTime() * 4) * 0.25;
      ref.current.scale.setScalar(s);
    }
  });
  if (!anchor || !ANCHORS[anchor]) return null;
  return (
    <group position={ANCHORS[anchor]} key={`${anchor}-${nonce}`}>
      <mesh ref={ref}>
        <sphereGeometry args={[1.8, 20, 20]} />
        <meshBasicMaterial color="#f43f5e" transparent opacity={0.35} />
      </mesh>
      <pointLight color="#f43f5e" intensity={30} distance={26} />
    </group>
  );
}

// ---------------------------------------------------------------------------
// Guided-workshop highlight: beacon at the current step's anchor, mounting
// point rings for the component to install and port markers for the cable step.
// ---------------------------------------------------------------------------
function GuideBeacon() {
  const anchor = useSim((s) => s.guideAnchor);
  const ref = useRef<THREE.Mesh>(null);
  const ring = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (ref.current) ref.current.scale.setScalar(1 + Math.sin(t * 3.2) * 0.14);
    if (ring.current) {
      const phase = (t * 0.9) % 1;
      ring.current.scale.setScalar(0.85 + phase * 0.75);
      (ring.current.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - phase);
    }
  });
  if (!anchor || !ANCHORS[anchor]) return null;
  const [x, y, z] = ANCHORS[anchor];
  return (
    <group position={[x, y, z]}>
      <mesh ref={ring} rotation={[0, Math.PI / 2, 0]}>
        <ringGeometry args={[2.3, 2.75, 40]} />
        <meshBasicMaterial color="#22d3ee" transparent opacity={0.6} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh ref={ref}>
        <sphereGeometry args={[0.75, 16, 16]} />
        <meshBasicMaterial color="#22d3ee" transparent opacity={0.55} />
      </mesh>
      <pointLight color="#22d3ee" intensity={24} distance={24} />
    </group>
  );
}

function GuideSlots() {
  const payload = useSim((s) => s.payload);
  const catalog = useSim((s) => s.catalog);
  const category = useSim((s) => s.guideCategory);
  const cable = useSim((s) => s.guideCable);
  const show = useSim((s) => s.mountHighlights);
  const activeCable = useSim((s) => s.activeCable);
  const setActiveCable = useSim((s) => s.setActiveCable);
  const setCableFrom = useSim((s) => s.setCableFrom);
  const grp = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (grp.current) grp.current.scale.setScalar(1 + Math.sin(clock.getElapsedTime() * 3.2) * 0.06);
  });
  if (!payload || !show) return null;
  const installed = payload.state.installed;
  const rings: { key: string; pos: [number, number, number]; radius: number }[] = [];
  if (category) {
    const comp = catalog.find((c) => c.category === category) || null;
    for (const slot of availableSlots(category, installed, catalog)) {
      if (slot === "external") {
        const already = Object.entries(installed).some(([id]) => catalog.find((c) => c.id === id)?.category === category);
        if (already) continue;
      } else if (Object.values(installed).some((info) => info.slot === slot)) {
        continue;
      }
      const pos = slotPosition(category, slot, comp, undefined);
      rings.push({ key: `${category}:${slot}`, pos, radius: category === "case" || category === "motherboard" ? 7 : 3.3 });
    }
  }
  const markers: { key: string; pos: [number, number, number]; label: string; componentId: string; port: string }[] = [];
  if (cable && CABLE_DEFS[cable] && !activeCable) {
    const def = CABLE_DEFS[cable];
    for (const [cid, info] of Object.entries(installed)) {
      const comp = catalog.find((c) => c.id === cid);
      if (!comp) continue;
      const ports = componentPorts(comp);
      for (const port of [def.a, def.b]) {
        const count = ports[port] || 0;
        for (let i = 0; i < Math.min(count, 4); i++) {
          const pos = portPositionFor(comp, info, port, i);
          if (pos) markers.push({ key: `${cid}:${port}:${i}`, pos, label: PORT_LABEL[port] || port, componentId: cid, port });
        }
      }
    }
  }
  if (!rings.length && !markers.length) return null;
  return (
    <group ref={grp}>
      {rings.map((r) => (
        <mesh key={r.key} position={r.pos} rotation={[0, Math.PI / 2, 0]} renderOrder={997}>
          <ringGeometry args={[r.radius, r.radius + 0.55, 40]} />
          <meshBasicMaterial color="#22d3ee" transparent opacity={0.85} side={THREE.DoubleSide} depthWrite={false} depthTest={false} />
        </mesh>
      ))}
      {markers.map((m) => (
        <group key={m.key} position={m.pos}>
          <mesh renderOrder={998} raycast={() => null}>
            <sphereGeometry args={[1.7, 16, 16]} />
            <meshBasicMaterial color="#22d3ee" transparent opacity={0.28} depthTest={false} depthWrite={false} />
          </mesh>
          <mesh renderOrder={999} raycast={() => null}>
            <sphereGeometry args={[0.95, 16, 16]} />
            <meshBasicMaterial color="#22d3ee" depthTest={false} depthWrite={false} toneMapped={false} />
          </mesh>
          <mesh
            renderOrder={1000}
            onClick={(e) => {
              e.stopPropagation();
              if (!cable) return;
              // First click on a glowing port activates cable mode AND picks it as the source.
              setActiveCable(cable);
              setCableFrom({ componentId: m.componentId, port: m.port });
            }}
            onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = "pointer"; }}
            onPointerOut={() => { document.body.style.cursor = "auto"; }}
          >
            <sphereGeometry args={[3.4, 12, 12]} />
            <meshBasicMaterial transparent opacity={0} depthTest={false} depthWrite={false} />
          </mesh>
          <Html center position={[0, 2.8, 0]} zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
            <div className="whitespace-nowrap rounded-md border border-cyan-400/60 bg-slate-950/90 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-100 shadow">{m.label}</div>
          </Html>
        </group>
      ))}
    </group>
  );
}

function LabelsLayer() {
  const labels = useSim((s) => s.labels);
  const payload = useSim((s) => s.payload);
  const catalog = useSim((s) => s.catalog);
  if (!labels || !payload) return null;
  const installed = payload.state.installed;
  const byId = (id: string) => catalog.find((c) => c.id === id);
  const mb = Object.keys(installed).map(byId).find((c) => c?.category === "motherboard") || null;
  const items: { id: string; name: string; pos: [number, number, number] }[] = [];
  for (const [id, info] of Object.entries(installed)) {
    const comp = byId(id);
    if (!comp || comp.category === "case") continue;
    const box = componentBox(comp, info, mb);
    const pos: [number, number, number] = comp.category === "motherboard"
      ? [box.position[0] - 1, box.position[1] + 9, box.position[2] + 6]
      : [box.position[0] - box.size[0] / 2 - 1.2, box.position[1] + box.size[1] / 2 + 0.8, box.position[2]];
    items.push({ id, name: comp.name, pos });
  }
  return (
    <group>
      {items.map((it) => (
        <Html key={it.id} position={it.pos} center distanceFactor={70} zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
          <div className="whitespace-nowrap rounded-md border border-cyan-400/40 bg-slate-950/85 px-1.5 py-0.5 text-[10px] font-medium text-cyan-100 shadow">{it.name}</div>
        </Html>
      ))}
    </group>
  );
}

// ---------------------------------------------------------------------------
// Scene contents
// ---------------------------------------------------------------------------
function SceneContents() {
  const payload = useSim((s) => s.payload);
  const catalog = useSim((s) => s.catalog);
  const transparent = useSim((s) => s.transparent);
  const [hoverSlot, setHoverSlot] = useState<string | null>(null);
  if (!payload) return null;
  const installed = payload.state.installed;
  const byId = (id: string) => catalog.find((c) => c.id === id);
  const mbId = Object.keys(installed).find((id) => byId(id)?.category === "motherboard");
  const mb = mbId ? byId(mbId) : null;
  const hasCase = Object.keys(installed).some((id) => byId(id)?.category === "case");

  // Render order: case, mb, storage, psu, gpu, ram, cooler, cpu, fans, paste, externals
  const order = ["motherboard", "storage", "psu", "gpu", "ram", "cooler", "cpu", "fan", "thermal_paste", "monitor", "keyboard", "mouse", "speaker", "network", "usb_storage"];
  const parts = Object.entries(installed)
    .map(([id, info]) => ({ comp: byId(id), info }))
    .filter((p): p is { comp: Component; info: InstalledInfo } => !!p.comp && p.comp.category !== "case")
    .sort((a, b) => order.indexOf(a.comp.category) - order.indexOf(b.comp.category));

  return (
    <group>
      <hemisphereLight args={["#cfe9ff", "#0b1a24", 1.0]} />
      <ambientLight intensity={0.7} />
      <directionalLight position={[-40, 70, 50]} intensity={1.7} color="#e0f2fe" />
      <directionalLight position={[40, 40, -40]} intensity={1.1} color="#fbbf24" />
      <pointLight position={[-20, 30, 10]} intensity={150} distance={110} color="#22d3ee" />
      {/* Front fill so the front-panel / power-on station is readable */}
      <pointLight position={[-8, 34, -34]} intensity={220} distance={90} decay={1.4} color="#dbeafe" />
      {/* Interior fill light so installed parts read clearly while the case is open */}
      <CaseInteriorLight />

      {/* Workbench with an antistatic mat */}
      <mesh position={[-14, -0.6, 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[120, 100]} />
        <meshStandardMaterial color="#11393f" metalness={0.1} roughness={0.88} />
      </mesh>
      {/* Antistatic mat grid lines */}
      <gridHelper args={[120, 30, "#2a8590", "#1b5a63"]} position={[-14, -0.5, 2]} />

      <CaseModel installed={installed} hasCase={hasCase} />
      {parts.map(({ comp, info }) =>
        comp.category === "motherboard"
          ? <MotherboardModel key={comp.id} comp={comp} />
          : <InstalledPart key={comp.id} comp={comp} info={info} mb={mb} />
      )}
      <HeldComponent />
      <DropCatcher />
      <CablesLayer />
      <GuideSlots />
      <GuideBeacon />
      <LabelsLayer />
      <FocusBeacon />
      <CameraRig />
    </group>
  );
}

export default function AssemblyScene() {
  const payload = useSim((s) => s.payload);
  return (
    <div className="relative h-full w-full overflow-hidden rounded-xl border border-white/8 bg-[#070c17]">
      <Canvas
        camera={{ position: [-66, 50, 64], fov: 42, near: 0.5, far: 900 }}
        dpr={[1, 1.75]}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        onCreated={({ gl }) => { gl.setClearColor("#070c17"); }}
        onPointerMissed={() => { /* clicking empty space clears nothing while holding; drop is handled by the catcher */ }}
      >
        <fog attach="fog" args={["#070c17", 160, 340]} />
        {payload ? <SceneContents /> : null}
      </Canvas>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#070c17] to-transparent" />
    </div>
  );
}
