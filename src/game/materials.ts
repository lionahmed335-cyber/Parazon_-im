import * as THREE from 'three';

export interface MaterialPalette {
  concreteWall: THREE.MeshStandardMaterial;
  concreteDark: THREE.MeshStandardMaterial;
  labFloorTile: THREE.MeshStandardMaterial;
  corridorFloor: THREE.MeshStandardMaterial;
  brushedSteel: THREE.MeshPhysicalMaterial;
  hazardStripe: THREE.MeshStandardMaterial;
  woodGrain: THREE.MeshStandardMaterial;
  gunMetal: THREE.MeshPhysicalMaterial;
  gunPolymer: THREE.MeshStandardMaterial;
  desertGround: THREE.MeshStandardMaterial;
  canyonRock: THREE.MeshStandardMaterial;
  glassContainment: THREE.MeshPhysicalMaterial;
  labCoat: THREE.MeshStandardMaterial;
  labCoatStained: THREE.MeshStandardMaterial;
  securityUniform: THREE.MeshStandardMaterial;
  commanderArmor: THREE.MeshPhysicalMaterial;
  skinHuman: THREE.MeshStandardMaterial;
  skinZombie: THREE.MeshStandardMaterial;
  skinMutant: THREE.MeshStandardMaterial;
  bloodMat: THREE.MeshStandardMaterial;
  emissiveRed: THREE.MeshStandardMaterial;
  emissiveCyan: THREE.MeshStandardMaterial;
  emissiveAmber: THREE.MeshStandardMaterial;
  emissiveBio: THREE.MeshStandardMaterial;
  fabricBed: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function makeCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function createMaterialPalette(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): MaterialPalette {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  const trackTex = (t: THREE.CanvasTexture) => {
    textures.push(t);
    return t;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Reinforced concrete wall texture with panel seams & grime
  const concreteTex = trackTex(
    makeCanvasTexture(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#363b42';
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 4500; i++) {
          const x = Math.random() * w;
          const y = Math.random() * h;
          const v = 42 + Math.floor(Math.random() * 34);
          ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
          ctx.fillRect(x, y, 2, 2);
        }
        ctx.strokeStyle = 'rgba(12,14,18,0.55)';
        ctx.lineWidth = 4;
        ctx.strokeRect(2, 2, w - 4, h / 2 - 2);
        ctx.strokeRect(2, h / 2, w - 4, h / 2 - 2);
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(0, h - 26, w, 26);
      },
      maxAniso,
      4,
      2,
    ),
  );

  // Lab floor tile texture
  const labFloorTex = trackTex(
    makeCanvasTexture(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#252a30';
        ctx.fillRect(0, 0, w, h);
        const step = 128;
        for (let y = 0; y < h; y += step) {
          for (let x = 0; x < w; x += step) {
            const shade = ((x + y) / step) % 2 === 0 ? '#2c323a' : '#23282f';
            ctx.fillStyle = shade;
            ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
          }
        }
        ctx.strokeStyle = '#15181c';
        ctx.lineWidth = 3;
        for (let i = 0; i <= w; i += step) {
          ctx.beginPath();
          ctx.moveTo(i, 0);
          ctx.lineTo(i, h);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(0, i);
          ctx.lineTo(w, i);
          ctx.stroke();
        }
      },
      maxAniso,
      10,
      10,
    ),
  );

  // Hazard warning stripe texture
  const hazardTex = trackTex(
    makeCanvasTexture(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#d97706';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#18181b';
        for (let i = -h; i < w + h; i += 48) {
          ctx.beginPath();
          ctx.moveTo(i, 0);
          ctx.lineTo(i + 24, 0);
          ctx.lineTo(i - h + 24, h);
          ctx.lineTo(i - h, h);
          ctx.closePath();
          ctx.fill();
        }
      },
      maxAniso,
      4,
      1,
    ),
  );

  // AK-47 walnut wood grain texture
  const woodTex = trackTex(
    makeCanvasTexture(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#6e3b1e';
        ctx.fillRect(0, 0, w, h);
        for (let y = 0; y < h; y += 3) {
          ctx.fillStyle = y % 6 === 0 ? 'rgba(42,18,8,0.35)' : 'rgba(130,72,34,0.22)';
          ctx.fillRect(0, y, w, 2);
        }
      },
      maxAniso,
      1,
      1,
    ),
  );

  // Nevada desert ground texture
  const desertTex = trackTex(
    makeCanvasTexture(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#3b3026';
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 6000; i++) {
          const x = Math.random() * w;
          const y = Math.random() * h;
          const r = 46 + Math.floor(Math.random() * 28);
          ctx.fillStyle = `rgb(${r},${Math.floor(r * 0.82)},${Math.floor(r * 0.64)})`;
          ctx.fillRect(x, y, 3, 3);
        }
      },
      maxAniso,
      24,
      24,
    ),
  );

  return {
    concreteWall: trackMat(
      new THREE.MeshStandardMaterial({
        map: concreteTex,
        roughness: 0.86,
        metalness: 0.08,
      }),
    ),
    concreteDark: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x22262b,
        roughness: 0.9,
        metalness: 0.12,
      }),
    ),
    labFloorTile: trackMat(
      new THREE.MeshStandardMaterial({
        map: labFloorTex,
        roughness: 0.42,
        metalness: 0.18,
      }),
    ),
    corridorFloor: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x20242a,
        roughness: 0.58,
        metalness: 0.24,
      }),
    ),
    brushedSteel: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x737d87,
        metalness: 0.88,
        roughness: 0.26,
        anisotropy: 0.75,
        clearcoat: 0.2,
      }),
    ),
    hazardStripe: trackMat(
      new THREE.MeshStandardMaterial({
        map: hazardTex,
        roughness: 0.5,
        metalness: 0.2,
      }),
    ),
    woodGrain: trackMat(
      new THREE.MeshStandardMaterial({
        map: woodTex,
        roughness: 0.55,
        metalness: 0.05,
      }),
    ),
    gunMetal: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x23272e,
        metalness: 0.92,
        roughness: 0.24,
        anisotropy: 0.65,
      }),
    ),
    gunPolymer: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x15171a,
        metalness: 0.12,
        roughness: 0.72,
      }),
    ),
    desertGround: trackMat(
      new THREE.MeshStandardMaterial({
        map: desertTex,
        roughness: 0.95,
        metalness: 0.02,
      }),
    ),
    canyonRock: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x352922,
        roughness: 0.92,
        metalness: 0.04,
      }),
    ),
    glassContainment: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x9bd7ea,
        roughness: 0.08,
        metalness: 0.0,
        transmission: isSoftwareGl ? 0 : 0.85,
        transparent: true,
        opacity: isSoftwareGl ? 0.34 : 0.92,
        ior: 1.52,
        thickness: 0.4,
        depthWrite: false,
      }),
    ),
    labCoat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd8dde3,
        roughness: 0.78,
        metalness: 0.02,
      }),
    ),
    labCoatStained: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x9aa3ab,
        roughness: 0.82,
        metalness: 0.04,
      }),
    ),
    securityUniform: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1f2b38,
        roughness: 0.7,
        metalness: 0.15,
      }),
    ),
    commanderArmor: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x374133,
        roughness: 0.38,
        metalness: 0.65,
        clearcoat: 0.3,
      }),
    ),
    skinHuman: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd4a181,
        roughness: 0.68,
        metalness: 0.02,
      }),
    ),
    skinZombie: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x6f7f67,
        roughness: 0.75,
        metalness: 0.04,
      }),
    ),
    skinMutant: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x5c3636,
        roughness: 0.55,
        metalness: 0.08,
      }),
    ),
    bloodMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x6e0d12,
        roughness: 0.35,
        metalness: 0.05,
      }),
    ),
    emissiveRed: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xdc2626,
        emissiveIntensity: 2.2,
        roughness: 0.3,
      }),
    ),
    emissiveCyan: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 1.8,
        roughness: 0.25,
      }),
    ),
    emissiveAmber: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 1.9,
        roughness: 0.3,
      }),
    ),
    emissiveBio: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x4ade80,
        emissive: 0x16a34a,
        emissiveIntensity: 2.0,
        roughness: 0.25,
      }),
    ),
    fabricBed: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x314054,
        roughness: 0.88,
        metalness: 0.02,
      }),
    ),
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
