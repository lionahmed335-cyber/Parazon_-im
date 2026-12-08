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
  kevlarWeave: THREE.MeshPhysicalMaterial;
  commanderArmor: THREE.MeshPhysicalMaterial;
  tacticalCloth: THREE.MeshStandardMaterial;
  strapLeather: THREE.MeshStandardMaterial;
  skinHuman: THREE.MeshPhysicalMaterial;
  skinZombie: THREE.MeshPhysicalMaterial;
  skinMutant: THREE.MeshPhysicalMaterial;
  boneMat: THREE.MeshStandardMaterial;
  bloodMat: THREE.MeshPhysicalMaterial;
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
  isColorMap: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColorMap ? THREE.SRGBColorSpace : THREE.NoColorSpace;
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

  // 1. Concrete wall albedo + deep bump map with rivets, seams, water stains
  const concreteTex = trackTex(
    makeCanvasTexture(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#32373e';
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 6500; i++) {
          const x = Math.random() * w;
          const y = Math.random() * h;
          const v = 34 + Math.floor(Math.random() * 38);
          ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
          ctx.fillRect(x, y, 2, 2);
        }
        // Subtle vertical weathering streaks
        for (let s = 0; s < 18; s++) {
          const sx = Math.random() * w;
          const grad = ctx.createLinearGradient(sx, 0, sx, h);
          grad.addColorStop(0, 'rgba(10,12,16,0.32)');
          grad.addColorStop(0.5, 'rgba(10,12,16,0.06)');
          grad.addColorStop(1, 'rgba(0,0,0,0.45)');
          ctx.fillStyle = grad;
          ctx.fillRect(sx, 0, 8 + Math.random() * 14, h);
        }
        // Reinforced panel grooves & rivets
        ctx.strokeStyle = 'rgba(10,12,15,0.75)';
        ctx.lineWidth = 4;
        ctx.strokeRect(2, 2, w - 4, h / 2 - 2);
        ctx.strokeRect(2, h / 2, w - 4, h / 2 - 2);
        ctx.fillStyle = '#535b66';
        [18, w - 18].forEach((rx) => {
          [18, h / 2 - 18, h / 2 + 18, h - 18].forEach((ry) => {
            ctx.beginPath();
            ctx.arc(rx, ry, 4, 0, Math.PI * 2);
            ctx.fill();
          });
        });
      },
      maxAniso,
      true,
      4,
      2,
    ),
  );

  const concreteBump = trackTex(
    makeCanvasTexture(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#808080';
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 8000; i++) {
          const v = 90 + Math.floor(Math.random() * 75);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
        }
        ctx.strokeStyle = '#202020';
        ctx.lineWidth = 6;
        ctx.strokeRect(2, 2, w - 4, h / 2 - 2);
        ctx.strokeRect(2, h / 2, w - 4, h / 2 - 2);
      },
      maxAniso,
      false,
      4,
      2,
    ),
  );

  // 2. Lab floor tile albedo + roughness/bump (wet reflections & scuff marks)
  const labFloorTex = trackTex(
    makeCanvasTexture(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#23282f';
        ctx.fillRect(0, 0, w, h);
        const step = 128;
        for (let y = 0; y < h; y += step) {
          for (let x = 0; x < w; x += step) {
            const shade = ((x + y) / step) % 2 === 0 ? '#2b323b' : '#21262e';
            ctx.fillStyle = shade;
            ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
            // Inner bevel highlight
            ctx.strokeStyle = 'rgba(255,255,255,0.04)';
            ctx.lineWidth = 2;
            ctx.strokeRect(x + 4, y + 4, step - 8, step - 8);
          }
        }
        // Scuffs
        ctx.strokeStyle = 'rgba(15,17,22,0.35)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 35; i++) {
          const x = Math.random() * w;
          const y = Math.random() * h;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + (Math.random() - 0.5) * 38, y + (Math.random() - 0.5) * 38);
          ctx.stroke();
        }
        ctx.strokeStyle = '#111418';
        ctx.lineWidth = 4;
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
      true,
      10,
      10,
    ),
  );

  const labFloorRough = trackTex(
    makeCanvasTexture(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#888888';
        ctx.fillRect(0, 0, w, h);
        // Glossy damp patches
        for (let i = 0; i < 14; i++) {
          const gx = Math.random() * w;
          const gy = Math.random() * h;
          const rad = 18 + Math.random() * 44;
          const g = ctx.createRadialGradient(gx, gy, 2, gx, gy, rad);
          g.addColorStop(0, 'rgba(30,30,30,0.8)');
          g.addColorStop(1, 'rgba(136,136,136,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(gx, gy, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      },
      maxAniso,
      false,
      10,
      10,
    ),
  );

  // 3. Tactical Kevlar carbon weave map (for armor & pouches)
  const kevlarTex = trackTex(
    makeCanvasTexture(
      128,
      128,
      (ctx, w, h) => {
        ctx.fillStyle = '#20262b';
        ctx.fillRect(0, 0, w, h);
        for (let y = 0; y < h; y += 8) {
          for (let x = 0; x < w; x += 8) {
            ctx.fillStyle = (x + y) % 16 === 0 ? '#2d353c' : '#181c20';
            ctx.fillRect(x, y, 7, 7);
          }
        }
      },
      maxAniso,
      true,
      4,
      4,
    ),
  );

  const kevlarBump = trackTex(
    makeCanvasTexture(
      128,
      128,
      (ctx, w, h) => {
        ctx.fillStyle = '#606060';
        ctx.fillRect(0, 0, w, h);
        for (let y = 0; y < h; y += 8) {
          for (let x = 0; x < w; x += 8) {
            ctx.fillStyle = (x + y) % 16 === 0 ? '#d8d8d8' : '#424242';
            ctx.fillRect(x + 1, y + 1, 6, 6);
          }
        }
      },
      maxAniso,
      false,
      4,
      4,
    ),
  );

  // 4. Realistic Human Skin + Subsurface Tone & Zombie Infected Flesh (Veins & Wounds)
  const humanSkinTex = trackTex(
    makeCanvasTexture(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#c89272';
        ctx.fillRect(0, 0, w, h);
        // Subtle warm/cool skin mottling & pores
        for (let i = 0; i < 2400; i++) {
          ctx.fillStyle =
            i % 2 === 0 ? 'rgba(166,105,82,0.12)' : 'rgba(225,180,152,0.1)';
          ctx.fillRect(Math.random() * w, Math.random() * h, 3, 3);
        }
      },
      maxAniso,
      true,
      1,
      1,
    ),
  );

  const zombieSkinTex = trackTex(
    makeCanvasTexture(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#5a6b54';
        ctx.fillRect(0, 0, w, h);
        // Necrotic blotches
        for (let i = 0; i < 26; i++) {
          const x = Math.random() * w;
          const y = Math.random() * h;
          const r = 10 + Math.random() * 28;
          const g = ctx.createRadialGradient(x, y, 2, x, y, r);
          g.addColorStop(0, i % 3 === 0 ? 'rgba(92,16,22,0.75)' : 'rgba(34,42,32,0.65)');
          g.addColorStop(1, 'rgba(90,107,84,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
        // Dark branching infected veins
        ctx.strokeStyle = 'rgba(42,10,18,0.65)';
        ctx.lineWidth = 1.6;
        for (let v = 0; v < 20; v++) {
          let vx = Math.random() * w;
          let vy = Math.random() * h;
          ctx.beginPath();
          ctx.moveTo(vx, vy);
          for (let seg = 0; seg < 6; seg++) {
            vx += (Math.random() - 0.5) * 30;
            vy += (Math.random() - 0.5) * 30;
            ctx.lineTo(vx, vy);
          }
          ctx.stroke();
        }
      },
      maxAniso,
      true,
      1,
      1,
    ),
  );

  const mutantSkinTex = trackTex(
    makeCanvasTexture(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#4a2628';
        ctx.fillRect(0, 0, w, h);
        // Bioluminescent toxic fissures
        ctx.strokeStyle = 'rgba(74,222,128,0.45)';
        ctx.lineWidth = 2;
        for (let v = 0; v < 18; v++) {
          let vx = Math.random() * w;
          let vy = Math.random() * h;
          ctx.beginPath();
          ctx.moveTo(vx, vy);
          for (let seg = 0; seg < 5; seg++) {
            vx += (Math.random() - 0.5) * 36;
            vy += (Math.random() - 0.5) * 36;
            ctx.lineTo(vx, vy);
          }
          ctx.stroke();
        }
      },
      maxAniso,
      true,
      1,
      1,
    ),
  );

  // 5. Stained & Torn Bloodied Lab Coat Texture
  const stainedCoatTex = trackTex(
    makeCanvasTexture(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#8b939b';
        ctx.fillRect(0, 0, w, h);
        // Fabric weave & dirt
        for (let i = 0; i < 3000; i++) {
          ctx.fillStyle =
            i % 2 === 0 ? 'rgba(30,34,40,0.16)' : 'rgba(210,218,226,0.08)';
          ctx.fillRect(Math.random() * w, Math.random() * h, 2, 3);
        }
        // Crimson blood spatters
        for (let b = 0; b < 14; b++) {
          const bx = Math.random() * w;
          const by = Math.random() * h;
          const br = 8 + Math.random() * 26;
          const g = ctx.createRadialGradient(bx, by, 2, bx, by, br);
          g.addColorStop(0, 'rgba(110,12,16,0.88)');
          g.addColorStop(1, 'rgba(110,12,16,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, Math.PI * 2);
          ctx.fill();
        }
      },
      maxAniso,
      true,
      1,
      1,
    ),
  );

  // 6. Hazard warning stripe texture
  const hazardTex = trackTex(
    makeCanvasTexture(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#d97706';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#141417';
        for (let i = -h; i < w + h; i += 48) {
          ctx.beginPath();
          ctx.moveTo(i, 0);
          ctx.lineTo(i + 24, 0);
          ctx.lineTo(i - h + 24, h);
          ctx.lineTo(i - h, h);
          ctx.closePath();
          ctx.fill();
        }
        // Wear scratches
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        for (let i = 0; i < 400; i++) {
          ctx.fillRect(Math.random() * w, Math.random() * h, 6, 1);
        }
      },
      maxAniso,
      true,
      4,
      1,
    ),
  );

  // 7. AK-47 walnut wood grain texture
  const woodTex = trackTex(
    makeCanvasTexture(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#68351a';
        ctx.fillRect(0, 0, w, h);
        for (let y = 0; y < h; y += 3) {
          ctx.fillStyle = y % 6 === 0 ? 'rgba(34,14,6,0.42)' : 'rgba(138,76,36,0.22)';
          ctx.fillRect(0, y, w, 2);
        }
      },
      maxAniso,
      true,
      1,
      1,
    ),
  );

  // 8. Nevada desert ground texture + bump
  const desertTex = trackTex(
    makeCanvasTexture(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#332820';
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 7000; i++) {
          const r = 40 + Math.floor(Math.random() * 34);
          ctx.fillStyle = `rgb(${r},${Math.floor(r * 0.8)},${Math.floor(r * 0.62)})`;
          ctx.fillRect(Math.random() * w, Math.random() * h, 3, 3);
        }
      },
      maxAniso,
      true,
      24,
      24,
    ),
  );

  return {
    concreteWall: trackMat(
      new THREE.MeshStandardMaterial({
        map: concreteTex,
        bumpMap: concreteBump,
        bumpScale: 0.035,
        roughness: 0.84,
        metalness: 0.1,
      }),
    ),
    concreteDark: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1d2126,
        bumpMap: concreteBump,
        bumpScale: 0.025,
        roughness: 0.88,
        metalness: 0.14,
      }),
    ),
    labFloorTile: trackMat(
      new THREE.MeshStandardMaterial({
        map: labFloorTex,
        roughnessMap: labFloorRough,
        bumpMap: concreteBump,
        bumpScale: 0.014,
        roughness: 0.45,
        metalness: 0.22,
      }),
    ),
    corridorFloor: trackMat(
      new THREE.MeshStandardMaterial({
        map: labFloorTex,
        color: 0x9aa3ad,
        roughnessMap: labFloorRough,
        roughness: 0.52,
        metalness: 0.25,
      }),
    ),
    brushedSteel: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x6d7782,
        metalness: 0.9,
        roughness: 0.24,
        anisotropy: 0.8,
        clearcoat: 0.25,
      }),
    ),
    hazardStripe: trackMat(
      new THREE.MeshStandardMaterial({
        map: hazardTex,
        roughness: 0.48,
        metalness: 0.22,
      }),
    ),
    woodGrain: trackMat(
      new THREE.MeshStandardMaterial({
        map: woodTex,
        roughness: 0.52,
        metalness: 0.06,
      }),
    ),
    gunMetal: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x1f242b,
        metalness: 0.94,
        roughness: 0.22,
        anisotropy: 0.7,
        clearcoat: 0.18,
      }),
    ),
    gunPolymer: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x14171b,
        bumpMap: kevlarBump,
        bumpScale: 0.008,
        metalness: 0.14,
        roughness: 0.68,
      }),
    ),
    desertGround: trackMat(
      new THREE.MeshStandardMaterial({
        map: desertTex,
        bumpMap: concreteBump,
        bumpScale: 0.04,
        roughness: 0.96,
        metalness: 0.02,
      }),
    ),
    canyonRock: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x30241d,
        bumpMap: concreteBump,
        bumpScale: 0.08,
        roughness: 0.92,
        metalness: 0.04,
      }),
    ),
    glassContainment: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x9bd7ea,
        roughness: 0.06,
        metalness: 0.0,
        transmission: isSoftwareGl ? 0 : 0.88,
        transparent: true,
        opacity: isSoftwareGl ? 0.34 : 0.94,
        ior: 1.52,
        thickness: 0.45,
        clearcoat: 1.0,
        depthWrite: false,
      }),
    ),
    labCoat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd0d6de,
        bumpMap: kevlarBump,
        bumpScale: 0.004,
        roughness: 0.82,
        metalness: 0.02,
      }),
    ),
    labCoatStained: trackMat(
      new THREE.MeshStandardMaterial({
        map: stainedCoatTex,
        bumpMap: kevlarBump,
        bumpScale: 0.006,
        roughness: 0.85,
        metalness: 0.03,
      }),
    ),
    securityUniform: trackMat(
      new THREE.MeshStandardMaterial({
        map: kevlarTex,
        bumpMap: kevlarBump,
        bumpScale: 0.012,
        color: 0x3b4d63,
        roughness: 0.66,
        metalness: 0.18,
      }),
    ),
    kevlarWeave: trackMat(
      new THREE.MeshPhysicalMaterial({
        map: kevlarTex,
        bumpMap: kevlarBump,
        bumpScale: 0.018,
        color: 0x2a313a,
        roughness: 0.52,
        metalness: 0.35,
        clearcoat: 0.15,
      }),
    ),
    commanderArmor: trackMat(
      new THREE.MeshPhysicalMaterial({
        map: kevlarTex,
        bumpMap: kevlarBump,
        bumpScale: 0.015,
        color: 0x455240,
        roughness: 0.34,
        metalness: 0.72,
        clearcoat: 0.35,
      }),
    ),
    tacticalCloth: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1c2128,
        bumpMap: kevlarBump,
        bumpScale: 0.008,
        roughness: 0.84,
        metalness: 0.05,
      }),
    ),
    strapLeather: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x2b1d15,
        roughness: 0.58,
        metalness: 0.08,
      }),
    ),
    skinHuman: trackMat(
      new THREE.MeshPhysicalMaterial({
        map: humanSkinTex,
        roughness: 0.62,
        metalness: 0.01,
        clearcoat: 0.08,
        clearcoatRoughness: 0.65,
      }),
    ),
    skinZombie: trackMat(
      new THREE.MeshPhysicalMaterial({
        map: zombieSkinTex,
        bumpMap: concreteBump,
        bumpScale: 0.012,
        roughness: 0.56,
        metalness: 0.04,
        clearcoat: 0.28,
        clearcoatRoughness: 0.4,
      }),
    ),
    skinMutant: trackMat(
      new THREE.MeshPhysicalMaterial({
        map: mutantSkinTex,
        bumpMap: concreteBump,
        bumpScale: 0.022,
        roughness: 0.42,
        metalness: 0.08,
        clearcoat: 0.52,
        clearcoatRoughness: 0.25,
      }),
    ),
    boneMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd6cbb8,
        roughness: 0.5,
        metalness: 0.05,
      }),
    ),
    bloodMat: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x5c060b,
        roughness: 0.16,
        metalness: 0.06,
        clearcoat: 0.95,
        clearcoatRoughness: 0.1,
      }),
    ),
    emissiveRed: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xdc2626,
        emissiveIntensity: 2.5,
        roughness: 0.28,
      }),
    ),
    emissiveCyan: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 2.0,
        roughness: 0.24,
      }),
    ),
    emissiveAmber: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 2.1,
        roughness: 0.26,
      }),
    ),
    emissiveBio: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x4ade80,
        emissive: 0x16a34a,
        emissiveIntensity: 2.2,
        roughness: 0.22,
      }),
    ),
    fabricBed: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x2b394b,
        bumpMap: kevlarBump,
        bumpScale: 0.008,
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
