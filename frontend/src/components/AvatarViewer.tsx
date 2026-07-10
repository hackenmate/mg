"use client";

/**
 * Visor 3D del avatar — maniquí paramétrico profesional con dimorfismo.
 *
 * Cada medida corporal controla su propio segmento (alto de piernas, radio de
 * pecho/cintura/cadera, ancho de hombros...) en lugar de escalar el modelo
 * completo, de modo que un avatar alto NO se estira ni deforma. El sexo del
 * avatar (elegido en el escaneo) cambia silueta, peinado, busto y grosor de
 * extremidades. La ropa se renderiza como capas superpuestas sobre el cuerpo.
 *
 * En producción este componente cargará la malla GLB del motor de avatares.
 */

import { useMemo } from "react";
import * as THREE from "three";
import { Canvas } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import type { Avatar, Product } from "@/lib/types";

const GARMENT_COLORS: Record<string, string> = {
  camisetas: "#8B7CF6",
  camisas: "#79A8D8",
  formal: "#E8E9F0",
  deportivo: "#F2A7B8",
  chaquetas: "#B08968",
  vestidos: "#DC6D89",
  pantalones: "#3A4A6B",
  zapatos: "#1E1E2D",
  accesorios: "#79C8B7",
};

const BODY_COLOR_BY_MODE: Record<string, string> = {
  realista: "#E0B49A",
  minimalista: "#DDDEE6",
  estilizado: "#C7BEF7",
  privacidad: "#B8BCC6",
};

const HAIR_M = "#3B2F2A";
const HAIR_F = "#4A342B";
const BASE_UNDERWEAR = "#7C8194";

interface BodyParams {
  H: number;
  fem: boolean;
  headR: number;
  headY: number;
  neckR: number;
  shoulderY: number;
  shoulderHalf: number;
  chestY: number;
  chestR: number;
  waistY: number;
  waistR: number;
  hipY: number;
  hipR: number;
  kneeY: number;
  ankleY: number;
  armLen: number;
  armR: number;
  thighR: number;
  calfR: number;
}

function computeBody(measurements: Record<string, number | string>): BodyParams {
  const num = (k: string, fallback: number) => {
    const v = Number(measurements[k]);
    return Number.isFinite(v) && v > 0 ? v : fallback;
  };
  const fem = String(measurements["sexo"] ?? "masculino") === "femenino";
  const H = Math.min(2.05, Math.max(1.4, num("altura_cm", fem ? 162 : 175) / 100));
  // Radio a partir de la circunferencia (cm → m), suavizado para el maniquí
  const radius = (circumference: number) => (circumference / 100 / (2 * Math.PI)) * 0.96;
  const hipR = radius(num("cadera_cm", fem ? 100 : 97));

  return {
    H,
    fem,
    headR: 0.062 * H,
    headY: 0.925 * H,
    neckR: (num("cuello_cm", fem ? 33 : 38.5) / 100 / (2 * Math.PI)) * 1.05,
    shoulderY: 0.815 * H,
    shoulderHalf: Math.min(
      0.32,
      Math.max(0.155, num("ancho_hombros_cm", fem ? 39 : 45.5) / 100 / 2)
    ),
    chestY: 0.72 * H,
    chestR: radius(num("pecho_cm", fem ? 90 : 98)),
    waistY: 0.63 * H,
    waistR: radius(num("cintura_cm", fem ? 72 : 86)) * (fem ? 0.97 : 1),
    hipY: 0.53 * H,
    hipR,
    kneeY: 0.29 * H,
    ankleY: 0.055 * H,
    armLen: Math.min(0.42 * H, Math.max(0.3 * H, num("largo_brazo_cm", fem ? 56 : 61) / 100)),
    armR: fem ? 0.027 : 0.033,
    thighR: hipR * (fem ? 0.4 : 0.43),
    calfR: fem ? 0.042 : 0.048,
  };
}

/**
 * Perfil de revolución del torso: cadera → cintura → pecho → hombros,
 * suavizado con una curva Catmull-Rom para una silueta orgánica y realista.
 */
function torsoPoints(b: BodyParams, inflate = 0): THREE.Vector2[] {
  const base = b.hipY - 0.045 * b.H;
  // La silueta femenina marca más la cintura y suaviza la transición a la cadera
  const waistDip = b.fem ? 0.985 : 1.0;
  const control: [number, number][] = [
    [b.hipR * 0.86 + inflate, base],
    [b.hipR + inflate, b.hipY],
    [(b.hipR + b.waistR) / 2 + inflate, (b.hipY + b.waistY) / 2],
    [b.waistR * waistDip + inflate, b.waistY],
    [(b.waistR + b.chestR) / 2 + inflate * 1.1, (b.waistY + b.chestY) / 2],
    [b.chestR + inflate * 1.2, b.chestY],
    [b.chestR * 0.94 + inflate * 1.2, b.chestY + 0.55 * (b.shoulderY - b.chestY)],
    [b.neckR * 1.9 + inflate, b.shoulderY],
    [b.neckR * 1.15 + inflate * 0.5, b.shoulderY + 0.015],
  ];
  const curve = new THREE.CatmullRomCurve3(
    control.map(([x, y]) => new THREE.Vector3(Math.max(0.015, x), y, 0)),
    false,
    "catmullrom",
    0.35
  );
  return curve.getPoints(30).map((p) => new THREE.Vector2(Math.max(0.015, p.x), p.y));
}

/** Rasgos faciales sutiles (ocultos en modo privacidad). */
function Face({ b, skin }: { b: BodyParams; skin: string }) {
  const eyeY = b.headY + b.headR * 0.08;
  const eyeZ = b.headR * 0.93;
  const eyeX = b.headR * 0.35;
  return (
    <group>
      {[-1, 1].map((side) => (
        <group key={`eye-${side}`}>
          {/* Ojo */}
          <mesh position={[side * eyeX, eyeY, eyeZ]} scale={[1, 1.15, 0.45]}>
            <sphereGeometry args={[b.headR * 0.095, 16, 16]} />
            <meshStandardMaterial color="#2E2A28" roughness={0.25} />
          </mesh>
          {/* Ceja */}
          <mesh
            position={[side * eyeX, eyeY + b.headR * 0.24, eyeZ * 0.98]}
            rotation={[0.15, 0, side * -0.12]}
          >
            <boxGeometry args={[b.headR * 0.32, b.headR * 0.05, b.headR * 0.06]} />
            <meshStandardMaterial color="#3B2F2A" roughness={0.8} />
          </mesh>
        </group>
      ))}
      {/* Nariz */}
      <mesh position={[0, b.headY - b.headR * 0.12, b.headR * 0.98]} scale={[0.7, 1, 0.8]}>
        <sphereGeometry args={[b.headR * 0.12, 12, 12]} />
        <meshStandardMaterial color={skin} roughness={0.55} />
      </mesh>
      {/* Labios */}
      <mesh position={[0, b.headY - b.headR * 0.45, b.headR * 0.9]} scale={[1, 0.4, 0.5]}>
        <sphereGeometry args={[b.headR * 0.16, 16, 12]} />
        <meshStandardMaterial color="#B77B6A" roughness={0.6} />
      </mesh>
      {/* Orejas */}
      {[-1, 1].map((side) => (
        <mesh
          key={`ear-${side}`}
          position={[side * b.headR * 0.92, b.headY + b.headR * 0.02, 0]}
          scale={[0.4, 1, 0.7]}
        >
          <sphereGeometry args={[b.headR * 0.22, 12, 12]} />
          <meshStandardMaterial color={skin} roughness={0.55} />
        </mesh>
      ))}
    </group>
  );
}

function Limb({
  from,
  to,
  radiusTop,
  radiusBottom,
  color,
  inflate = 0,
  roughness = 0.55,
}: {
  from: [number, number, number];
  to: [number, number, number];
  radiusTop: number;
  radiusBottom: number;
  color: string;
  inflate?: number;
  roughness?: number;
}) {
  const { position, quaternion, length } = useMemo(() => {
    const a = new THREE.Vector3(...from);
    const bV = new THREE.Vector3(...to);
    const dir = new THREE.Vector3().subVectors(bV, a);
    const len = dir.length();
    const mid = new THREE.Vector3().addVectors(a, bV).multiplyScalar(0.5);
    const quat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      dir.clone().normalize()
    );
    return { position: mid, quaternion: quat, length: len };
  }, [from, to]);

  return (
    <mesh position={position} quaternion={quaternion}>
      <capsuleGeometry args={[Math.max(radiusTop, radiusBottom) + inflate, length * 0.92, 6, 20]} />
      <meshStandardMaterial color={color} roughness={roughness} />
    </mesh>
  );
}

function Hair({ b, mode }: { b: BodyParams; mode: string }) {
  const color = mode === "privacidad" ? "#9CA1AD" : b.fem ? HAIR_F : HAIR_M;
  if (!b.fem) {
    // Corte masculino corto
    return (
      <mesh position={[0, b.headY + b.headR * 0.32, -b.headR * 0.08]} scale={[1.04, 0.92, 1.06]}>
        <sphereGeometry args={[b.headR, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
        <meshStandardMaterial color={color} roughness={0.85} />
      </mesh>
    );
  }
  // Peinado femenino: casco con volumen, melena trasera y coleta baja
  return (
    <group>
      <mesh position={[0, b.headY + b.headR * 0.4, -b.headR * 0.18]} scale={[1.06, 0.9, 1.08]}>
        <sphereGeometry args={[b.headR, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
        <meshStandardMaterial color={color} roughness={0.85} />
      </mesh>
      {/* Melena que cae por detrás hasta los hombros */}
      <mesh
        position={[0, b.headY - b.headR * 0.55, -b.headR * 0.72]}
        scale={[0.95, 1.5, 0.55]}
      >
        <sphereGeometry args={[b.headR, 24, 24]} />
        <meshStandardMaterial color={color} roughness={0.85} />
      </mesh>
      {/* Coleta */}
      <mesh position={[0, b.headY - b.headR * 1.7, -b.headR * 0.85]} scale={[0.5, 1.15, 0.5]}>
        <sphereGeometry args={[b.headR * 0.72, 20, 20]} />
        <meshStandardMaterial color={color} roughness={0.85} />
      </mesh>
    </group>
  );
}

function Mannequin({ avatar, product }: { avatar: Avatar | null; product: Product | null }) {
  const b = useMemo(() => computeBody(avatar?.measurements ?? {}), [avatar]);

  const mode = avatar?.display_mode ?? "realista";
  // Tono de piel real muestreado por el escaneo (solo en modo realista)
  const scannedTone = String(avatar?.measurements?.["tono_piel"] ?? "");
  const skin =
    mode === "realista" && /^#[0-9a-fA-F]{6}$/.test(scannedTone)
      ? scannedTone
      : BODY_COLOR_BY_MODE[mode] ?? BODY_COLOR_BY_MODE.realista;

  const category = product?.category ?? "";
  const garment = GARMENT_COLORS[category] ?? "#8B7CF6";
  const isTop = ["camisetas", "camisas", "formal", "deportivo"].includes(category);
  const isJacket = category === "chaquetas";
  const isBottom = category === "pantalones";
  const isDress = category === "vestidos";
  const isShoes = category === "zapatos";
  const isAccessory = category === "accesorios";
  const longSleeve = isJacket || category === "camisas" || category === "formal";
  const torsoDressed = isTop || isJacket || isDress;

  const torsoBody = useMemo(() => torsoPoints(b), [b]);
  const torsoGarment = useMemo(() => torsoPoints(b, 0.013), [b]);

  const shoulderPos = (side: number): [number, number, number] => [
    side * (b.shoulderHalf - 0.03),
    b.shoulderY - 0.015,
    0,
  ];
  const elbowPos = (side: number): [number, number, number] => [
    side * (b.shoulderHalf + 0.008),
    b.shoulderY - b.armLen * 0.48,
    0.01,
  ];
  const wristPos = (side: number): [number, number, number] => [
    side * (b.shoulderHalf + 0.02),
    b.shoulderY - b.armLen * 0.95,
    0.035,
  ];
  const hipJoint = (side: number): [number, number, number] => [side * b.hipR * 0.5, b.hipY - 0.02, 0];
  const kneePos = (side: number): [number, number, number] => [side * b.hipR * 0.42, b.kneeY, 0.005];
  const anklePos = (side: number): [number, number, number] => [side * b.hipR * 0.42, b.ankleY, 0];

  const skirtLen = b.waistY - (b.kneeY + 0.03);
  // Busto femenino: se marca sobre el torso (y sobre la prenda si lleva top)
  const bustR = b.chestR * 0.34;
  const bustColor = torsoDressed ? garment : b.fem ? BASE_UNDERWEAR : skin;
  const showBandeau = b.fem && !torsoDressed;

  return (
    <group>
      {/* ── Cabeza y cuello (tamaño humano fijo: no se estira con la altura) ── */}
      <mesh position={[0, b.headY, 0]} scale={[0.94, 1.16, 1.0]}>
        <sphereGeometry args={[b.headR, 32, 32]} />
        <meshStandardMaterial color={skin} roughness={0.5} />
      </mesh>
      <Hair b={b} mode={mode} />
      {mode !== "privacidad" && <Face b={b} skin={skin} />}
      {/* Gorra (accesorio) */}
      {isAccessory && (
        <group position={[0, b.headY + b.headR * 0.42, 0]}>
          <mesh scale={[1.12, 0.78, 1.12]}>
            <sphereGeometry args={[b.headR, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
            <meshStandardMaterial color={garment} roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.005, b.headR * 1.15]} rotation={[-0.12, 0, 0]}>
            <cylinderGeometry
              args={[b.headR * 0.85, b.headR * 0.85, 0.012, 24, 1, false, -Math.PI / 2, Math.PI]}
            />
            <meshStandardMaterial color={garment} roughness={0.7} />
          </mesh>
        </group>
      )}
      <Limb
        from={[0, b.shoulderY, 0]}
        to={[0, b.headY - b.headR * 0.85, 0]}
        radiusTop={b.neckR}
        radiusBottom={b.neckR * 1.15}
        color={skin}
      />

      {/* ── Torso (superficie de revolución suave) ── */}
      <mesh scale={[1, 1, 0.74]}>
        <latheGeometry args={[torsoBody, 48]} />
        <meshStandardMaterial color={skin} roughness={0.55} />
      </mesh>
      {torsoDressed && (
        <mesh scale={[1, 1, 0.76]}>
          <latheGeometry args={[torsoGarment, 48]} />
          <meshStandardMaterial color={garment} roughness={0.7} />
        </mesh>
      )}

      {/* Top base femenino (bandeau) para que el maniquí nunca esté al desnudo */}
      {showBandeau && (
        <mesh position={[0, b.chestY - 0.005, 0]} scale={[1, 1, 0.76]}>
          <cylinderGeometry args={[b.chestR + 0.011, b.chestR * 0.93, 0.11, 40]} />
          <meshStandardMaterial color={BASE_UNDERWEAR} roughness={0.7} />
        </mesh>
      )}

      {/* Busto (solo silueta femenina) */}
      {b.fem &&
        [-1, 1].map((side) => (
          <mesh
            key={`bust-${side}`}
            position={[side * b.chestR * 0.4, b.chestY - 0.005, b.chestR * 0.52]}
            scale={[1, 0.92, 0.85]}
          >
            <sphereGeometry args={[bustR + (torsoDressed ? 0.012 : 0), 24, 24]} />
            <meshStandardMaterial color={bustColor} roughness={0.7} />
          </mesh>
        ))}

      {/* Falda del vestido */}
      {isDress && (
        <mesh position={[0, b.waistY - skirtLen / 2, 0]} scale={[1, 1, 0.8]}>
          <cylinderGeometry args={[b.waistR + 0.012, b.hipR * 1.45, skirtLen, 40, 1, true]} />
          <meshStandardMaterial color={garment} roughness={0.7} side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* Pantalón corto base (para que el maniquí nunca esté "desnudo") */}
      {!isDress && (
        <mesh position={[0, b.hipY - 0.055 * b.H, 0]} scale={[1.03, 1, 0.78]}>
          <cylinderGeometry args={[b.hipR * 1.01, b.hipR * 0.93, 0.13 * b.H, 40]} />
          <meshStandardMaterial
            color={isBottom ? garment : BASE_UNDERWEAR}
            roughness={0.7}
          />
        </mesh>
      )}

      {/* Clavícula / hombrera: conecta el torso con ambos brazos */}
      <Limb
        from={shoulderPos(-1)}
        to={shoulderPos(1)}
        radiusTop={b.armR * 1.35}
        radiusBottom={b.armR * 1.35}
        color={torsoDressed ? garment : skin}
        inflate={torsoDressed ? 0.004 : 0}
      />

      {/* ── Brazos (hombro → codo → muñeca → mano) ── */}
      {[-1, 1].map((side) => {
        const sleeveColor = torsoDressed ? garment : skin;
        return (
          <group key={`arm-${side}`}>
            <mesh position={shoulderPos(side)}>
              <sphereGeometry args={[b.armR * 1.5, 20, 20]} />
              <meshStandardMaterial color={sleeveColor} roughness={0.6} />
            </mesh>
            <Limb
              from={shoulderPos(side)}
              to={elbowPos(side)}
              radiusTop={b.armR * 1.12}
              radiusBottom={b.armR}
              color={isDress ? skin : sleeveColor}
              inflate={!isDress && sleeveColor === garment ? 0.006 : 0}
            />
            <Limb
              from={elbowPos(side)}
              to={wristPos(side)}
              radiusTop={b.armR * 0.92}
              radiusBottom={b.armR * 0.72}
              color={longSleeve ? garment : skin}
              inflate={longSleeve ? 0.006 : 0}
            />
            <mesh position={wristPos(side)} scale={[0.85, 1.25, 0.95]}>
              <sphereGeometry args={[b.armR * 1.05, 16, 16]} />
              <meshStandardMaterial color={skin} roughness={0.5} />
            </mesh>
          </group>
        );
      })}

      {/* ── Piernas (cadera → rodilla → tobillo) ── */}
      {[-1, 1].map((side) => {
        const legColor = isBottom ? garment : skin;
        return (
          <group key={`leg-${side}`}>
            <Limb
              from={hipJoint(side)}
              to={kneePos(side)}
              radiusTop={b.thighR}
              radiusBottom={b.calfR + 0.004}
              color={legColor}
              inflate={isBottom ? 0.007 : 0}
            />
            <Limb
              from={kneePos(side)}
              to={anklePos(side)}
              radiusTop={b.calfR}
              radiusBottom={0.028}
              color={legColor}
              inflate={isBottom ? 0.007 : 0}
            />
            {/* Pie / zapato */}
            <group position={[side * b.hipR * 0.42, b.ankleY / 2, 0.035]}>
              <mesh scale={[1, 0.55, 1.9]}>
                <sphereGeometry args={[isShoes ? 0.043 : 0.038, 20, 16]} />
                <meshStandardMaterial
                  color={isShoes ? garment : "#E9EAEE"}
                  roughness={isShoes ? 0.45 : 0.8}
                />
              </mesh>
            </group>
          </group>
        );
      })}
    </group>
  );
}

export default function AvatarViewer({
  avatar,
  product,
}: {
  avatar: Avatar | null;
  product: Product | null;
}) {
  return (
    <div className="relative h-[520px] w-full overflow-hidden rounded-3xl border border-zinc-200 bg-gradient-to-b from-white to-surface shadow-sm">
      <Canvas
        camera={{ position: [0, 1.15, 2.4], fov: 42 }}
        shadows
        style={{ position: "absolute", inset: 0 }}
      >
        <ambientLight intensity={0.8} />
        <directionalLight position={[3, 5, 3]} intensity={1.2} />
        <directionalLight position={[-3, 2.5, -2]} intensity={0.35} />
        <directionalLight position={[0, 3, -4]} intensity={0.5} color="#F2A7B8" />
        <Mannequin avatar={avatar} product={product} />
        {/* Peana */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
          <circleGeometry args={[0.85, 64]} />
          <meshStandardMaterial color="#EEEEF4" roughness={0.9} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]}>
          <ringGeometry args={[0.8, 0.85, 64]} />
          <meshStandardMaterial color="#F2A7B8" roughness={0.7} />
        </mesh>
        <ContactShadows position={[0, 0.01, 0]} opacity={0.4} scale={2.2} blur={2.4} far={1.4} />
        <OrbitControls
          target={[0, 0.95, 0]}
          enablePan={false}
          minDistance={1.4}
          maxDistance={4.5}
          maxPolarAngle={Math.PI / 1.9}
          autoRotate
          autoRotateSpeed={0.8}
        />
      </Canvas>
    </div>
  );
}
