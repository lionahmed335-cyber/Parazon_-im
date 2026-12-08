import * as THREE from 'three';
import { MaterialPalette } from './materials';
import {
  createArmorStand,
  createBedsideNightstand,
  createContainmentTube,
  createLabBed,
  createLabTerminal,
  createMetalLocker,
} from './models';

export const FLOOR_HEIGHT = 4.5;
export const BUILDING_HALF_X = 16;
export const BUILDING_HALF_Z = 14;

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  floorIndex: number; // 0, 1, 2, 3 (or -1 for all floors)
  id?: string;
  active: boolean;
}

export interface RampDef {
  minX: number;
  maxX: number;
  zStart: number; // y = floorFrom * FLOOR_HEIGHT
  zEnd: number; // y = (floorFrom + 1) * FLOOR_HEIGHT
  floorFrom: number;
}

export interface WorldDoor {
  id: string;
  mesh: THREE.Group;
  collider: BoxCollider;
  closedX: number;
  closedZ: number;
  openOffsetX: number;
  openOffsetZ: number;
  isOpen: boolean;
  progress: number;
  locked?: boolean;
}

export interface WorldPickup {
  id: string;
  kind:
    | 'pistol_bed'
    | 'smg'
    | 'ak47'
    | 'grenades'
    | 'armor_soldier'
    | 'armor_commander'
    | 'medkit'
    | 'ammo'
    | 'keycard'
    | 'file_1'
    | 'file_2'
    | 'file_3'
    | 'antidote_console'
    | 'karim_door_trigger'
    | 'commander_interact'
    | 'sami_terminal'
    | 'extraction_pad';
  floorIndex: number;
  position: THREE.Vector3;
  mesh: THREE.Object3D;
  collected: boolean;
  labelAr: string;
  radius: number;
}

export interface BuiltWorld {
  group: THREE.Group;
  colliders: BoxCollider[];
  ramps: RampDef[];
  doors: Record<string, WorldDoor>;
  pickups: WorldPickup[];
  searchlights: THREE.Group[];
  emergencyLights: THREE.PointLight[];
  playerBedPos: THREE.Vector3;
  karimRoomPos: THREE.Vector3;
  stairZombieSpawn: THREE.Vector3;
}

export function buildArea51World(mats: MaterialPalette): BuiltWorld {
  const group = new THREE.Group();
  const colliders: BoxCollider[] = [];
  const ramps: RampDef[] = [];
  const doors: Record<string, WorldDoor> = {};
  const pickups: WorldPickup[] = [];
  const searchlights: THREE.Group[] = [];
  const emergencyLights: THREE.PointLight[] = [];

  const addWall = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    floorIndex: number,
    mat: THREE.Material = mats.concreteWall,
    colliderId?: string,
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y + h / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    colliders.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      floorIndex,
      id: colliderId,
      active: true,
    });
    return mesh;
  };

  // =====================================================
  // 1. NEVADA DESERT TERRAIN & MASSIVE PERIMETER WALL
  // =====================================================
  const desertFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(320, 320),
    mats.desertGround,
  );
  desertFloor.rotation.x = -Math.PI / 2;
  desertFloor.position.y = -0.05;
  desertFloor.receiveShadow = true;
  group.add(desertFloor);

  // Courtyard asphalt apron inside the huge perimeter wall
  const courtyard = new THREE.Mesh(
    new THREE.PlaneGeometry(94, 94),
    mats.concreteDark,
  );
  courtyard.rotation.x = -Math.PI / 2;
  courtyard.position.y = -0.02;
  courtyard.receiveShadow = true;
  group.add(courtyard);

  // Distant canyon mesas & rock outcrops around Area 51
  const rockGeo = new THREE.DodecahedronGeometry(1, 1);
  for (let i = 0; i < 28; i++) {
    const angle = (i / 28) * Math.PI * 2;
    const dist = 76 + (i % 4) * 18;
    const rock = new THREE.Mesh(rockGeo, mats.canyonRock);
    const sx = 8 + (i % 5) * 4;
    const sy = 6 + (i % 3) * 7;
    const sz = 7 + ((i + 2) % 4) * 4;
    rock.scale.set(sx, sy, sz);
    rock.position.set(Math.cos(angle) * dist, sy * 0.4, Math.sin(angle) * dist);
    rock.rotation.y = angle * 1.7;
    group.add(rock);
  }

  // Massive 18-meter Perimeter Wall (سور ضخم) surrounding the base at ±48m
  const wallH = 18;
  const wallDist = 48;
  const wallSegments = [
    { x: 0, z: -wallDist, w: wallDist * 2 + 3, d: 3.2 }, // North
    { x: 0, z: wallDist, w: wallDist * 2 + 3, d: 3.2 }, // South
    { x: -wallDist, z: 0, w: 3.2, d: wallDist * 2 }, // West
    { x: wallDist, z: 0, w: 3.2, d: wallDist * 2 }, // East
  ];
  wallSegments.forEach((seg) => {
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(seg.w, wallH, seg.d),
      mats.concreteWall,
    );
    wall.position.set(seg.x, wallH / 2, seg.z);
    wall.receiveShadow = true;
    group.add(wall);

    // Hazard strip along top parapet
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(seg.w + 0.2, 0.8, seg.d + 0.2),
      mats.hazardStripe,
    );
    trim.position.set(seg.x, wallH - 0.6, seg.z);
    group.add(trim);
  });

  // Structural buttresses along perimeter wall
  for (let i = -36; i <= 36; i += 12) {
    [
      [i, -wallDist + 1.8],
      [i, wallDist - 1.8],
      [-wallDist + 1.8, i],
      [wallDist - 1.8, i],
    ].forEach(([bx, bz]) => {
      const buttress = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, wallH - 1, 1.6),
        mats.concreteDark,
      );
      buttress.position.set(bx, (wallH - 1) / 2, bz);
      group.add(buttress);
    });
  }

  // 4 Corner Guard Towers with Rotating Searchlights
  const towerCorners = [
    [-45, -45],
    [45, -45],
    [-45, 45],
    [45, 45],
  ];
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfef3c7,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  towerCorners.forEach(([tx, tz], idx) => {
    const tower = new THREE.Group();
    tower.position.set(tx, 0, tz);

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.7, 21, 10),
      mats.concreteDark,
    );
    shaft.position.y = 10.5;
    tower.add(shaft);

    const cab = new THREE.Mesh(
      new THREE.CylinderGeometry(3.3, 2.6, 3.2, 8),
      mats.brushedSteel,
    );
    cab.position.y = 22.2;
    tower.add(cab);

    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 10, 8),
      mats.emissiveRed,
    );
    beacon.position.y = 24.4;
    tower.add(beacon);

    // Rotating searchlight cone
    const slPivot = new THREE.Group();
    slPivot.position.y = 22.2;
    slPivot.rotation.y = idx * 1.4;
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(7.5, 42, 16, 1, true),
      beamMat,
    );
    cone.rotation.x = Math.PI * 0.34;
    cone.position.set(0, -8, 17);
    slPivot.add(cone);
    tower.add(slPivot);
    searchlights.push(slPivot);

    group.add(tower);
  });

  // =====================================================
  // 2. 4-FLOOR AREA 51 BUILDING SHELL & SLABS
  // =====================================================
  // Floor 1 slab (y = 0)
  const floor1Slab = new THREE.Mesh(
    new THREE.BoxGeometry(BUILDING_HALF_X * 2, 0.25, BUILDING_HALF_Z * 2),
    mats.corridorFloor,
  );
  floor1Slab.position.set(0, -0.125, 0);
  floor1Slab.receiveShadow = true;
  group.add(floor1Slab);

  // Helper to build a floor slab with an open stairwell cutout
  const addFloorSlabWithHole = (
    y: number,
    holeMinX: number,
    holeMaxX: number,
    holeMinZ: number,
    holeMaxZ: number,
    mat: THREE.Material,
  ) => {
    const thickness = 0.28;
    const minX = -BUILDING_HALF_X;
    const maxX = BUILDING_HALF_X;
    const minZ = -BUILDING_HALF_Z;
    const maxZ = BUILDING_HALF_Z;

    // Left strip
    if (holeMinX > minX) {
      const w = holeMinX - minX;
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, thickness, maxZ - minZ), mat);
      m.position.set(minX + w / 2, y - thickness / 2, 0);
      m.receiveShadow = true;
      group.add(m);
    }
    // Right strip
    if (holeMaxX < maxX) {
      const w = maxX - holeMaxX;
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, thickness, maxZ - minZ), mat);
      m.position.set(holeMaxX + w / 2, y - thickness / 2, 0);
      m.receiveShadow = true;
      group.add(m);
    }
    // Front strip inside hole X
    if (holeMaxZ < maxZ) {
      const d = maxZ - holeMaxZ;
      const w = holeMaxX - holeMinX;
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, thickness, d), mat);
      m.position.set(holeMinX + w / 2, y - thickness / 2, holeMaxZ + d / 2);
      m.receiveShadow = true;
      group.add(m);
    }
    // Back strip inside hole X
    if (holeMinZ > minZ) {
      const d = holeMinZ - minZ;
      const w = holeMaxX - holeMinX;
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, thickness, d), mat);
      m.position.set(holeMinX + w / 2, y - thickness / 2, minZ + d / 2);
      m.receiveShadow = true;
      group.add(m);
    }
  };

  // Floor 2 slab (hole on East Stairwell X: 8.8..15.2, Z: -9..11)
  addFloorSlabWithHole(FLOOR_HEIGHT, 8.8, 15.2, -9.2, 10.5, mats.labFloorTile);
  // Floor 3 slab (hole on West Stairwell X: -15.2..-8.8, Z: -9..11)
  addFloorSlabWithHole(FLOOR_HEIGHT * 2, -15.2, -8.8, -9.2, 10.5, mats.corridorFloor);
  // Floor 4 slab (hole on East Stairwell X: 8.8..15.2, Z: -9..11)
  addFloorSlabWithHole(FLOOR_HEIGHT * 3, 8.8, 15.2, -9.2, 10.5, mats.concreteDark);

  // Exterior Building Walls for Floors 1, 2, 3 (and low parapet for Floor 4 Rooftop)
  for (let f = 0; f < 3; f++) {
    const fy = f * FLOOR_HEIGHT;
    addWall(0, fy, -BUILDING_HALF_Z, BUILDING_HALF_X * 2, FLOOR_HEIGHT, 0.5, f);
    addWall(0, fy, BUILDING_HALF_Z, BUILDING_HALF_X * 2, FLOOR_HEIGHT, 0.5, f);
    addWall(-BUILDING_HALF_X, fy, 0, 0.5, FLOOR_HEIGHT, BUILDING_HALF_Z * 2, f);
    addWall(BUILDING_HALF_X, fy, 0, 0.5, FLOOR_HEIGHT, BUILDING_HALF_Z * 2, f);

    // Overhead warm/cool laboratory light fixtures + red emergency beacon
    const emLight = new THREE.PointLight(f === 0 ? 0xff4433 : 0x8ad8ff, 4.4, 24, 1.35);
    emLight.position.set(0, fy + FLOOR_HEIGHT - 0.55, 0);
    group.add(emLight);
    emergencyLights.push(emLight);

    // Emissive ceiling strip + industrial housing
    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(10.3, 0.16, 0.55),
      mats.gunMetal,
    );
    housing.position.set(0, fy + FLOOR_HEIGHT - 0.24, 0);
    group.add(housing);

    const tube = new THREE.Mesh(
      new THREE.BoxGeometry(10, 0.12, 0.35),
      f === 0 ? mats.emissiveRed : mats.emissiveCyan,
    );
    tube.position.set(0, fy + FLOOR_HEIGHT - 0.32, 0);
    group.add(tube);

    // Soft volumetric light shaft falling from ceiling fixture
    const shaftMat = new THREE.MeshBasicMaterial({
      color: f === 0 ? 0xff4433 : 0x7dd3fc,
      transparent: true,
      opacity: 0.065,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 2.6, FLOOR_HEIGHT - 0.4, 14, 1, true),
      shaftMat,
    );
    shaft.position.set(0, fy + (FLOOR_HEIGHT - 0.4) * 0.5, 0);
    group.add(shaft);

    // Structural ceiling support girders
    [-8, 0, 8].forEach((gz) => {
      const girder = new THREE.Mesh(
        new THREE.BoxGeometry(BUILDING_HALF_X * 1.9, 0.24, 0.32),
        mats.concreteDark,
      );
      girder.position.set(0, fy + FLOOR_HEIGHT - 0.18, gz);
      group.add(girder);
    });
  }

  // Floor 4 Rooftop Battlements (height 1.35m so player sees the massive perimeter wall & towers!)
  const f4y = FLOOR_HEIGHT * 3;
  addWall(0, f4y, -BUILDING_HALF_Z, BUILDING_HALF_X * 2, 1.35, 0.5, 3, mats.concreteDark);
  addWall(0, f4y, BUILDING_HALF_Z, BUILDING_HALF_X * 2, 1.35, 0.5, 3, mats.concreteDark);
  addWall(-BUILDING_HALF_X, f4y, 0, 0.5, 1.35, BUILDING_HALF_Z * 2, 3, mats.concreteDark);
  addWall(BUILDING_HALF_X, f4y, 0, 0.5, 1.35, BUILDING_HALF_Z * 2, 3, mats.concreteDark);

  // =====================================================
  // 3. WALKABLE STAIRCASE RAMPS BETWEEN ALL 4 FLOORS
  // =====================================================
  const buildStairRamp = (
    floorFrom: number,
    minX: number,
    maxX: number,
    zStart: number,
    zEnd: number,
  ) => {
    const y0 = floorFrom * FLOOR_HEIGHT;
    const y1 = (floorFrom + 1) * FLOOR_HEIGHT;
    const dz = zEnd - zStart;
    const dy = y1 - y0;
    const length = Math.hypot(dz, dy);
    const slopeAngle = Math.atan2(dy, Math.abs(dz));
    const width = maxX - minX;
    const cx = (minX + maxX) / 2;
    const cz = (zStart + zEnd) / 2;
    const cy = (y0 + y1) / 2;

    // Visual stepped ramp + handrails
    const rampGroup = new THREE.Group();
    rampGroup.position.set(cx, cy, cz);

    const stepCount = 16;
    for (let i = 0; i < stepCount; i++) {
      const t = (i + 0.5) / stepCount - 0.5;
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(width - 0.2, 0.24, length / stepCount + 0.14),
        mats.brushedSteel,
      );
      step.position.set(
        0,
        t * dy - 0.12,
        t * dz,
      );
      step.receiveShadow = true;
      rampGroup.add(step);
    }

    // Side safety handrails
    [-width / 2 + 0.15, width / 2 - 0.15].forEach((rx) => {
      const rail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, length, 8),
        mats.hazardStripe,
      );
      rail.position.set(rx, 0.95, 0);
      rail.rotation.x = zEnd < zStart ? Math.PI / 2 + slopeAngle : Math.PI / 2 - slopeAngle;
      rampGroup.add(rail);
    });

    group.add(rampGroup);

    ramps.push({
      minX,
      maxX,
      zStart,
      zEnd,
      floorFrom,
    });
  };

  // Floor 1 -> 2 (East): climbs from Z=+10 (y=0) to Z=-8 (y=4.5)
  buildStairRamp(0, 9.0, 15.0, 10.0, -8.0);
  // Floor 2 -> 3 (West): climbs from Z=-8 (y=4.5) to Z=+10 (y=9.0)
  buildStairRamp(1, -15.0, -9.0, -8.0, 10.0);
  // Floor 3 -> 4 (East): climbs from Z=+10 (y=9.0) to Z=-8 (y=13.5)
  buildStairRamp(2, 9.0, 15.0, 10.0, -8.0);

  // Helper to create sliding armored blast doors
  const addDoor = (
    id: string,
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    floorIndex: number,
    openOffsetX: number,
    openOffsetZ: number,
    locked = false,
  ) => {
    const doorGroup = new THREE.Group();
    doorGroup.position.set(x, y, z);

    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(w, 3.1, d),
      locked ? mats.hazardStripe : mats.brushedSteel,
    );
    panel.position.y = 1.55;
    panel.castShadow = true;
    doorGroup.add(panel);

    const windowStrip = new THREE.Mesh(
      new THREE.BoxGeometry(w > d ? w * 0.45 : w + 0.04, 0.45, d > w ? d * 0.45 : d + 0.04),
      locked ? mats.emissiveRed : mats.emissiveCyan,
    );
    windowStrip.position.y = 2.05;
    doorGroup.add(windowStrip);

    group.add(doorGroup);

    const collider: BoxCollider = {
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      floorIndex,
      id: `door_${id}`,
      active: true,
    };
    colliders.push(collider);

    doors[id] = {
      id,
      mesh: doorGroup,
      collider,
      closedX: x,
      closedZ: z,
      openOffsetX,
      openOffsetZ,
      isOpen: false,
      progress: 0,
      locked,
    };
  };

  // =====================================================
  // FLOOR 1: DORMITORIES (Player Room + Karim Room + Hall)
  // =====================================================
  // West partition separating Player Room (Z>2) & Karim Room (Z<-2) from Central Hall (X = -6.5)
  addWall(-6.5, 0, 10.8, 0.45, FLOOR_HEIGHT, 6.2, 0);
  addWall(-6.5, 0, 2.0, 0.45, FLOOR_HEIGHT, 6.0, 0);
  addDoor('player_door', -6.5, 0, 6.4, 0.35, 2.6, 0, 0, 2.5);

  addWall(-6.5, 0, -2.0, 0.45, FLOOR_HEIGHT, 4.0, 0);
  addWall(-6.5, 0, -11.4, 0.45, FLOOR_HEIGHT, 5.2, 0);
  addDoor('karim_door', -6.5, 0, -6.5, 0.35, 3.0, 0, 0, -2.8);

  // Wall between Player Room & Karim Room
  addWall(-11.2, 0, 1.5, 9.5, FLOOR_HEIGHT, 0.45, 0);

  // Stairwell divider wall on East (leaves entry open at Z = 9..13)
  addWall(8.5, 0, -3.5, 0.45, FLOOR_HEIGHT, 19.0, 0);

  // Player's Bed & Stash underneath + Nightstand + Locker + Warm Lamp Light
  const playerBed = createLabBed(mats);
  playerBed.position.set(-12.8, 0, 9.8);
  group.add(playerBed);

  const nightstand = createBedsideNightstand(mats);
  nightstand.position.set(-14.6, 0, 8.8);
  group.add(nightstand);

  const dormLight = new THREE.PointLight(0xffb86c, 2.1, 11, 1.5);
  dormLight.position.set(-13.8, 1.4, 8.8);
  group.add(dormLight);

  const playerLocker = createMetalLocker(mats);
  playerLocker.position.set(-14.8, 0, 4.0);
  playerLocker.rotation.y = Math.PI / 2;
  group.add(playerLocker);

  // Karim's Bed & Locker
  const karimBed = createLabBed(mats);
  karimBed.position.set(-12.8, 0, -9.8);
  group.add(karimBed);

  const karimLocker = createMetalLocker(mats);
  karimLocker.position.set(-14.8, 0, -4.5);
  karimLocker.rotation.y = Math.PI / 2;
  group.add(karimLocker);

  // Floor 1 Lab desk & glowing alarm monitor
  const desk1 = createLabTerminal(mats, mats.emissiveRed);
  desk1.position.set(-10.5, 0, 5.2);
  desk1.rotation.y = Math.PI / 2;
  group.add(desk1);

  // Corridor overhead pipes & blood stains near attacked employee
  const pipeGeo = new THREE.CylinderGeometry(0.11, 0.11, 24, 10);
  pipeGeo.rotateX(Math.PI / 2);
  [-2.2, 2.2].forEach((px) => {
    const pipe = new THREE.Mesh(pipeGeo, mats.brushedSteel);
    pipe.position.set(px, FLOOR_HEIGHT - 0.38, 0);
    group.add(pipe);
  });

  const bloodPool = new THREE.Mesh(
    new THREE.CircleGeometry(1.25, 20),
    mats.bloodMat,
  );
  bloodPool.rotation.x = -Math.PI / 2;
  bloodPool.position.set(-2.1, 0.02, 4.9);
  group.add(bloodPool);

  // Additional realistic hallway blood smears & containment hazard strip
  const bloodSmear = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 0.65),
    mats.bloodMat,
  );
  bloodSmear.rotation.x = -Math.PI / 2;
  bloodSmear.rotation.z = 0.38;
  bloodSmear.position.set(-3.2, 0.022, 5.4);
  group.add(bloodSmear);

  const corridorTrim = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.04, 24),
    mats.hazardStripe,
  );
  corridorTrim.position.set(-6.1, 0.02, 0);
  group.add(corridorTrim);

  // =====================================================
  // FLOOR 2: BIO-LABS, CONTAINMENT & ANTIDOTE SYNTHESIS
  // =====================================================
  const f2y = FLOOR_HEIGHT;
  // Stairwell dividers
  addWall(8.5, f2y, 1.5, 0.45, FLOOR_HEIGHT, 16.5, 1); // East arrival
  addWall(-8.5, f2y, 1.5, 0.45, FLOOR_HEIGHT, 16.5, 1); // West ascent

  // 4 Sculpted Bio-Containment Glass Cylinders
  [
    [-4.5, -7.5],
    [3.5, -7.5],
    [-4.5, 4.5],
    [3.5, 4.5],
  ].forEach(([cx, cz]) => {
    const tube = createContainmentTube(mats);
    tube.position.set(cx, f2y, cz);
    group.add(tube);
    colliders.push({
      minX: cx - 0.85,
      maxX: cx + 0.85,
      minZ: cz - 0.85,
      maxZ: cz + 0.85,
      floorIndex: 1,
      active: true,
    });
  });

  // Antidote Synthesis Console (North Lab)
  const antidoteConsole = createLabTerminal(mats, mats.emissiveBio);
  antidoteConsole.position.set(-0.5, f2y, -11.5);
  group.add(antidoteConsole);

  // =====================================================
  // FLOOR 3: ARMORY, BARRACKS & LOCKED CAGE
  // =====================================================
  const f3y = FLOOR_HEIGHT * 2;
  addWall(-8.5, f3y, -1.5, 0.45, FLOOR_HEIGHT, 16.5, 2); // West arrival
  addWall(8.5, f3y, -3.5, 0.45, FLOOR_HEIGHT, 19.0, 2); // East ascent

  // Locked Secret Armory Cage (South-Center: X: -5..5, Z: -13..-6)
  addWall(-5.0, f3y, -9.5, 0.4, FLOOR_HEIGHT, 7.0, 2);
  addWall(5.0, f3y, -9.5, 0.4, FLOOR_HEIGHT, 7.0, 2);
  addWall(-2.8, f3y, -6.0, 4.4, FLOOR_HEIGHT, 0.4, 2);
  addWall(2.8, f3y, -6.0, 4.4, FLOOR_HEIGHT, 0.4, 2);
  addDoor('armory_cage', 0, f3y, -6.0, 2.2, 0.35, 2, 2.1, 0, true);

  // Tactical Soldier Armor Stand on Floor 3
  const soldierStand = createArmorStand(mats, 'soldier');
  soldierStand.position.set(5.8, f3y, 7.0);
  group.add(soldierStand);

  // =====================================================
  // FLOOR 4: COMMAND ROOFTOP, HELIPAD & EXTRACTION
  // =====================================================
  // Sandbag defense barricade around Commander Tariq
  const sandbagGeo = new THREE.CylinderGeometry(0.42, 0.46, 2.4, 12);
  sandbagGeo.rotateZ(Math.PI / 2);
  [
    [-3.5, f4y + 0.35, -3.2],
    [-1.0, f4y + 0.35, -3.2],
    [-3.5, f4y + 0.85, -3.2],
  ].forEach(([sx, sy, sz]) => {
    const bag = new THREE.Mesh(sandbagGeo, mats.desertGround);
    bag.position.set(sx, sy, sz);
    bag.castShadow = true;
    group.add(bag);
  });

  // Commander Exo-Armor Stand on Floor 4
  const cmdStand = createArmorStand(mats, 'commander');
  cmdStand.position.set(-5.8, f4y, -7.5);
  group.add(cmdStand);

  // Dr. Sami's Breach Terminal on Floor 4
  const samiTerminal = createLabTerminal(mats, mats.emissiveAmber);
  samiTerminal.position.set(4.5, f4y, 0.5);
  samiTerminal.rotation.y = -Math.PI / 2;
  group.add(samiTerminal);

  // Extraction Helipad Ring on Floor 4
  const heliRing = new THREE.Mesh(
    new THREE.RingGeometry(3.2, 3.8, 32),
    mats.emissiveAmber,
  );
  heliRing.rotation.x = -Math.PI / 2;
  heliRing.position.set(-9.5, f4y + 0.04, 6.5);
  group.add(heliRing);

  // =====================================================
  // 4. INTERACTIVE PICKUPS & STORY NODES
  // =====================================================
  const addPickup = (
    id: string,
    kind: WorldPickup['kind'],
    floorIndex: number,
    x: number,
    z: number,
    labelAr: string,
    colorHex: number,
    radius = 2.4,
  ) => {
    const y = floorIndex * FLOOR_HEIGHT + 0.9;
    const beacon = new THREE.Group();
    beacon.position.set(x, y, z);

    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 1),
      new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 1.8,
        roughness: 0.25,
      }),
    );
    beacon.add(core);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.03, 8, 24),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.7 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.65;
    beacon.add(ring);

    group.add(beacon);

    pickups.push({
      id,
      kind,
      floorIndex,
      position: new THREE.Vector3(x, floorIndex * FLOOR_HEIGHT, z),
      mesh: beacon,
      collected: false,
      labelAr,
      radius,
    });
  };

  // Floor 1 pickups
  addPickup('f1_file1', 'file_1', 0, -10.5, 5.2, 'ملف سري 01: مشروع د. سامي', 0xf59e0b);
  addPickup('f1_medkit', 'medkit', 0, 4.5, 9.5, 'حقيبة إسعافات أولية', 0x22c55e);

  // Floor 2 pickups
  addPickup('f2_keycard', 'keycard', 1, 2.2, 7.2, 'بطاقة دخول مخزن السلاح', 0x38bdf8);
  addPickup('f2_antidote', 'antidote_console', 1, -0.5, -10.2, 'تحضير الترياق المؤقت لكريم', 0x4ade80, 3.0);
  addPickup('f2_file2', 'file_2', 1, -5.8, -1.5, 'ملف سري 02: تحذير النزيف الداخلي', 0xf59e0b);
  addPickup('f2_smg', 'smg', 1, 5.5, -3.5, 'التقاط رشاش MP-51 + ذخيرة', 0x38bdf8);

  // Floor 3 pickups
  addPickup('f3_ak47', 'ak47', 2, 1.5, 5.2, 'التقاط بندقية AK-47 هجومية', 0xf97316);
  addPickup('f3_grenades', 'grenades', 2, -2.5, 1.0, 'قنابل متفرقة (×3)', 0xef4444);
  addPickup('f3_soldier_armor', 'armor_soldier', 2, 5.8, 7.0, 'ارتداء درع جندي عادي (100)', 0x22c55e);
  addPickup('f3_cage_ammo', 'ammo', 2, 0.0, -9.5, 'صندوق ذخيرة ثقيلة + إسعافات', 0x38bdf8);
  addPickup('f3_file3', 'file_3', 2, 3.2, -10.5, 'ملف سري 03: بروتوكول القائد طارق', 0xf59e0b);

  // Floor 4 pickups & finale
  addPickup('f4_commander_armor', 'armor_commander', 3, -5.8, -7.5, 'تجهيز درع القائد العسكري + أسلحة النخبة', 0xf59e0b, 3.2);
  addPickup('f4_sami_terminal', 'sami_terminal', 3, 4.5, 0.5, 'تسجيل د. سامي: كشف الحقيقة والتضحية', 0xef4444, 3.0);
  addPickup('f4_extraction', 'extraction_pad', 3, -9.5, 6.5, 'منصة الإخلاء — إتمام النجاة', 0x4ade80, 3.6);

  // Karim door interaction in FPS (for injecting the antidote!)
  addPickup('f1_karim_inject', 'karim_door_trigger', 0, -5.2, -6.5, 'حقن كريم بالترياق المؤقت', 0x4ade80, 3.0);

  return {
    group,
    colliders,
    ramps,
    doors,
    pickups,
    searchlights,
    emergencyLights,
    playerBedPos: new THREE.Vector3(-11.2, 0, 9.6),
    karimRoomPos: new THREE.Vector3(-10.5, 0, -7.5),
    stairZombieSpawn: new THREE.Vector3(11.8, 1.2, 5.5),
  };
}

export function resolveFloorHeight(
  x: number,
  z: number,
  currentY: number,
  ramps: RampDef[],
): { y: number; floorIndex: number } {
  // Check if player is on any stairwell ramp near their current floor
  for (const r of ramps) {
    const baseMinY = r.floorFrom * FLOOR_HEIGHT - 0.8;
    const baseMaxY = (r.floorFrom + 1) * FLOOR_HEIGHT + 0.8;
    if (currentY >= baseMinY && currentY <= baseMaxY) {
      const minZ = Math.min(r.zStart, r.zEnd);
      const maxZ = Math.max(r.zStart, r.zEnd);
      if (x >= r.minX && x <= r.maxX && z >= minZ && z <= maxZ) {
        const t = THREE.MathUtils.clamp(
          (z - r.zStart) / (r.zEnd - r.zStart),
          0,
          1,
        );
        const y = (r.floorFrom + t) * FLOOR_HEIGHT;
        const floorIndex = Math.round(y / FLOOR_HEIGHT);
        return { y, floorIndex };
      }
    }
  }

  const floorIndex = THREE.MathUtils.clamp(
    Math.round(currentY / FLOOR_HEIGHT),
    0,
    3,
  );
  return { y: floorIndex * FLOOR_HEIGHT, floorIndex };
}

export function resolveCircleWallCollisions(
  x: number,
  z: number,
  radius: number,
  floorIndex: number,
  colliders: BoxCollider[],
): { x: number; z: number } {
  let nx = x;
  let nz = z;

  for (let pass = 0; pass < 2; pass++) {
    for (const c of colliders) {
      if (!c.active) continue;
      if (c.floorIndex !== -1 && c.floorIndex !== floorIndex) continue;

      const closestX = THREE.MathUtils.clamp(nx, c.minX, c.maxX);
      const closestZ = THREE.MathUtils.clamp(nz, c.minZ, c.maxZ);
      const dx = nx - closestX;
      const dz = nz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          nx += (dx / dist) * push;
          nz += (dz / dist) * push;
        } else {
          // Inside box fallback: push out nearest edge
          const penLeft = Math.abs(nx - c.minX);
          const penRight = Math.abs(c.maxX - nx);
          const penTop = Math.abs(nz - c.minZ);
          const penBot = Math.abs(c.maxZ - nz);
          const minPen = Math.min(penLeft, penRight, penTop, penBot);
          if (minPen === penLeft) nx = c.minX - radius;
          else if (minPen === penRight) nx = c.maxX + radius;
          else if (minPen === penTop) nz = c.minZ - radius;
          else nz = c.maxZ + radius;
        }
      }
    }
  }

  return { x: nx, z: nz };
}
