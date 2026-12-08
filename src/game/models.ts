import * as THREE from 'three';
import { MaterialPalette } from './materials';
import { ArmorTier, WeaponId } from './types';

export type HumanRole =
  | 'player_cutscene'
  | 'zombie_researcher'
  | 'zombie_security'
  | 'zombie_mutant'
  | 'karim_zombie'
  | 'karim_cured'
  | 'employee_victim'
  | 'dr_sami'
  | 'commander_tariq';

export interface ArticulatedRig {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  headHitMesh: THREE.Mesh;
  bodyHitMesh: THREE.Mesh;
  jawMesh?: THREE.Mesh;
}

function createLatheLimb(
  topR: number,
  midR: number,
  botR: number,
  length: number,
  segments = 14,
): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(topR, -length * 0.08),
    new THREE.Vector2(midR, -length * 0.45),
    new THREE.Vector2(botR, -length * 0.92),
    new THREE.Vector2(0.001, -length),
  ];
  return new THREE.LatheGeometry(pts, segments);
}

function createContouredTorsoGeo(
  waistR: number,
  chestR: number,
  shoulderR: number,
  height: number,
): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(waistR * 1.05, height * 0.05),
    new THREE.Vector2(waistR * 0.92, height * 0.28),
    new THREE.Vector2(chestR, height * 0.7),
    new THREE.Vector2(shoulderR, height * 0.92),
    new THREE.Vector2(0.075, height),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.scale(1.18, 1.0, 0.74);
  return geo;
}

function createArmorPlateGeo(w: number, h: number, d: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const hw = w * 0.5;
  shape.moveTo(-hw * 0.72, h * 0.5);
  shape.lineTo(hw * 0.72, h * 0.5);
  shape.lineTo(hw, h * 0.22);
  shape.lineTo(hw * 0.88, -h * 0.48);
  shape.lineTo(-hw * 0.88, -h * 0.48);
  shape.lineTo(-hw, h * 0.22);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.016,
    bevelSegments: 3,
  });
  geo.center();
  return geo;
}

export function createArticulatedCharacter(
  role: HumanRole,
  mats: MaterialPalette,
  entityId?: string,
): ArticulatedRig {
  const isZombie =
    role === 'zombie_researcher' ||
    role === 'zombie_security' ||
    role === 'zombie_mutant' ||
    role === 'karim_zombie';
  const isMutant = role === 'zombie_mutant';
  const scaleFactor = isMutant ? 1.18 : role === 'commander_tariq' ? 1.06 : 1.0;

  const root = new THREE.Group();
  root.scale.setScalar(scaleFactor);

  const skinMat = isMutant
    ? mats.skinMutant
    : isZombie
      ? mats.skinZombie
      : mats.skinHuman;

  const outfitMat =
    role === 'zombie_researcher' ||
    role === 'karim_zombie' ||
    role === 'karim_cured'
      ? mats.labCoatStained
      : role === 'dr_sami'
        ? mats.labCoat
        : role === 'zombie_security'
          ? mats.securityUniform
          : role === 'commander_tariq'
            ? mats.commanderArmor
            : role === 'player_cutscene'
              ? mats.labCoat
              : mats.labCoatStained;

  const pantsMat =
    role === 'commander_tariq' || role === 'zombie_security'
      ? mats.securityUniform
      : mats.concreteDark;

  const hips = new THREE.Group();
  hips.position.y = 0.92;
  root.add(hips);

  // Pelvis sculpted capsule
  const pelvisMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.155, 16, 12),
    pantsMat,
  );
  pelvisMesh.scale.set(1.15, 0.78, 0.85);
  pelvisMesh.castShadow = true;
  hips.add(pelvisMesh);

  // Torso group
  const torso = new THREE.Group();
  torso.position.y = 0.04;
  hips.add(torso);

  const torsoGeo = createContouredTorsoGeo(
    0.135,
    isMutant ? 0.21 : 0.175,
    isMutant ? 0.22 : 0.185,
    0.54,
  );
  const torsoMesh = new THREE.Mesh(torsoGeo, outfitMat);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torso.add(torsoMesh);

  // Blood splatter / tactical vest accents
  if (isZombie || role === 'employee_victim') {
    const bloodPatch = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 12, 10),
      mats.bloodMat,
    );
    bloodPatch.position.set(0.04, 0.3, 0.11);
    bloodPatch.scale.set(1.1, 1.4, 0.32);
    torso.add(bloodPatch);
  }

  if (
    role === 'zombie_security' ||
    role === 'commander_tariq' ||
    role === 'karim_cured'
  ) {
    const vestMat =
      role === 'commander_tariq' ? mats.commanderArmor : mats.gunPolymer;
    const frontPlate = new THREE.Mesh(
      createArmorPlateGeo(0.28, 0.34, 0.055),
      vestMat,
    );
    frontPlate.position.set(0, 0.31, 0.12);
    frontPlate.castShadow = true;
    torso.add(frontPlate);

    const backPlate = new THREE.Mesh(
      createArmorPlateGeo(0.27, 0.34, 0.045),
      vestMat,
    );
    backPlate.position.set(0, 0.31, -0.115);
    torso.add(backPlate);
  }

  if (role === 'commander_tariq') {
    // Shoulder pauldrons
    [-1, 1].forEach((side) => {
      const pauldron = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6),
        mats.commanderArmor,
      );
      pauldron.position.set(side * 0.23, 0.48, 0);
      pauldron.rotation.z = -side * 0.45;
      pauldron.castShadow = true;
      torso.add(pauldron);
    });
  }

  // Neck + Sculpted Head
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.058, 0.068, 0.11, 14),
    skinMat,
  );
  neck.position.set(0, 0.56, 0.01);
  torso.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 0.62, 0.02);
  torso.add(head);

  // Cranium
  const cranium = new THREE.Mesh(
    new THREE.SphereGeometry(0.115, 20, 16),
    skinMat,
  );
  cranium.position.y = 0.095;
  cranium.scale.set(0.92, 1.08, 1.04);
  cranium.castShadow = true;
  head.add(cranium);

  // Jaw / chin
  const jaw = new THREE.Mesh(
    new THREE.SphereGeometry(0.082, 14, 12),
    skinMat,
  );
  jaw.position.set(0, 0.032, 0.036);
  jaw.scale.set(0.84, 0.78, 0.94);
  head.add(jaw);

  // Brow & Nose bridge for realistic facial silhouette
  const brow = new THREE.Mesh(
    new THREE.BoxGeometry(0.135, 0.022, 0.045),
    skinMat,
  );
  brow.position.set(0, 0.125, 0.095);
  head.add(brow);

  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(0.018, 0.055, 8),
    skinMat,
  );
  nose.position.set(0, 0.088, 0.118);
  nose.rotation.x = Math.PI * 0.42;
  head.add(nose);

  // Ears
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 8, 8),
      skinMat,
    );
    ear.scale.set(0.45, 1.25, 0.75);
    ear.position.set(side * 0.105, 0.092, 0.0);
    head.add(ear);
  });

  // Zombie snarl mouth & teeth
  if (isZombie) {
    const mouth = new THREE.Mesh(
      new THREE.BoxGeometry(0.068, 0.026, 0.024),
      mats.bloodMat,
    );
    mouth.position.set(0, 0.042, 0.104);
    head.add(mouth);
  }

  // Eyes (glowing bio-infected eyes for zombies, natural for humans)
  const eyeMat = isZombie ? mats.emissiveRed : mats.gunPolymer;
  [-1, 1].forEach((side) => {
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(isZombie ? 0.014 : 0.012, 10, 8),
      eyeMat,
    );
    eye.position.set(side * 0.04, 0.108, 0.098);
    head.add(eye);
  });

  // Tactical belt + holster + lab coat collar
  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.158, 0.162, 0.055, 16),
    mats.gunPolymer,
  );
  belt.scale.set(1.16, 1.0, 0.78);
  belt.position.set(0, 0.06, 0);
  torso.add(belt);

  if (!isZombie || role === 'zombie_security') {
    const holster = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.13, 0.085),
      mats.gunPolymer,
    );
    holster.position.set(0.185, -0.02, 0.02);
    torso.add(holster);
  }

  if (role === 'player_cutscene' || role === 'dr_sami' || role === 'zombie_researcher') {
    const lapel = new THREE.Mesh(
      new THREE.TorusGeometry(0.095, 0.018, 8, 16, Math.PI * 1.4),
      mats.labCoat,
    );
    lapel.rotation.x = Math.PI * 0.42;
    lapel.rotation.z = Math.PI * 0.8;
    lapel.position.set(0, 0.51, 0.02);
    torso.add(lapel);
  }

  // Hair / Helmet / Glasses per role
  if (role === 'commander_tariq' || role === 'zombie_security') {
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.126, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      role === 'commander_tariq' ? mats.commanderArmor : mats.gunPolymer,
    );
    helmet.position.set(0, 0.105, -0.005);
    helmet.castShadow = true;
    head.add(helmet);

    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.05, 16, 1, true, -Math.PI * 0.35, Math.PI * 0.7),
      role === 'commander_tariq' ? mats.emissiveAmber : mats.glassContainment,
    );
    visor.position.set(0, 0.105, 0.01);
    head.add(visor);
  } else {
    const hairMat =
      role === 'dr_sami'
        ? new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.75 })
        : new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.8 });
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.118, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      hairMat,
    );
    hairCap.position.set(0, 0.104, -0.006);
    head.add(hairCap);
  }

  if (role === 'dr_sami') {
    // Scientist glasses frame
    const frameMat = mats.brushedSteel;
    [-1, 1].forEach((side) => {
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.024, 0.004, 8, 16),
        frameMat,
      );
      rim.position.set(side * 0.04, 0.108, 0.112);
      head.add(rim);
    });
  }

  // Arms (Shoulder -> Upper Arm -> Elbow -> Forearm -> Hand)
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (isMutant ? 0.24 : 0.205), 0.48, 0);
    torso.add(shoulder);

    const shoulderCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.062, 12, 10),
      outfitMat,
    );
    shoulder.add(shoulderCap);

    const upperArm = new THREE.Mesh(
      createLatheLimb(0.056, 0.05, 0.043, 0.29),
      outfitMat,
    );
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.29, 0);
    shoulder.add(elbow);

    const elbowJoint = new THREE.Mesh(
      new THREE.SphereGeometry(0.042, 10, 8),
      isMutant ? skinMat : outfitMat,
    );
    elbow.add(elbowJoint);

    const forearm = new THREE.Mesh(
      createLatheLimb(0.043, 0.039, 0.031, 0.27),
      role === 'zombie_mutant' ? skinMat : outfitMat,
    );
    forearm.castShadow = true;
    elbow.add(forearm);

    const hand = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 10, 8),
      skinMat,
    );
    hand.position.set(0, -0.28, 0.01);
    hand.scale.set(0.85, 1.25, 0.65);
    elbow.add(hand);

    return { shoulder, elbow };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Legs (Hip -> Thigh -> Knee -> Shin -> Tactical Boot)
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.1, -0.04, 0);
    hips.add(hip);

    const thigh = new THREE.Mesh(
      createLatheLimb(0.082, 0.072, 0.056, 0.43),
      pantsMat,
    );
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.43, 0);
    hip.add(knee);

    const kneeCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 10, 8),
      role === 'commander_tariq' || role === 'zombie_security'
        ? mats.gunPolymer
        : pantsMat,
    );
    knee.add(kneeCap);

    const shin = new THREE.Mesh(
      createLatheLimb(0.056, 0.052, 0.039, 0.4),
      pantsMat,
    );
    shin.castShadow = true;
    knee.add(shin);

    // Sculpted boot
    const bootShape = new THREE.Shape();
    bootShape.moveTo(-0.046, -0.05);
    bootShape.lineTo(0.046, -0.05);
    bootShape.lineTo(0.04, 0.14);
    bootShape.lineTo(-0.04, 0.14);
    bootShape.closePath();
    const bootGeo = new THREE.ExtrudeGeometry(bootShape, {
      depth: 0.075,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 2,
    });
    bootGeo.rotateX(Math.PI / 2);
    const boot = new THREE.Mesh(bootGeo, mats.gunPolymer);
    boot.position.set(0, -0.41, 0.01);
    boot.castShadow = true;
    knee.add(boot);

    return { hip, knee };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Invisible accurate hit volumes for responsive raycasting
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const headHitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 8, 8),
    hitMat,
  );
  headHitMesh.position.set(0, 0.11, 0.02);
  headHitMesh.userData = { entityId, hitZone: 'head' };
  head.add(headHitMesh);

  const bodyHitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.22, 1.32, 8),
    hitMat,
  );
  bodyHitMesh.position.set(0, 0.72, 0);
  bodyHitMesh.userData = { entityId, hitZone: 'body' };
  root.add(bodyHitMesh);

  return {
    root,
    hips,
    torso,
    head,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    headHitMesh,
    bodyHitMesh,
    jawMesh: jaw,
  };
}

export function animateCharacterRig(
  rig: ArticulatedRig,
  mode: 'idle' | 'walk' | 'zombie_shamble' | 'zombie_attack' | 'dead' | 'lying' | 'wounded_sit',
  time: number,
  phaseOffset = 0,
) {
  const t = time + phaseOffset;

  if (mode === 'lying') {
    // Rotate flat onto the bed mattress cleanly (hips at local origin so nothing sinks below y=0!)
    rig.root.rotation.x = -Math.PI / 2;
    rig.hips.position.y = 0.0;
    rig.torso.rotation.set(0.02, 0, 0);
    rig.head.rotation.set(0.15, Math.sin(t * 0.9) * 0.08, 0);
    rig.leftShoulder.rotation.set(0.08, 0, -0.18);
    rig.leftElbow.rotation.set(-0.22, 0, 0);
    rig.rightShoulder.rotation.set(0.08, 0, 0.18);
    rig.rightElbow.rotation.set(-0.22, 0, 0);
    rig.leftHip.rotation.set(0, 0, 0);
    rig.leftKnee.rotation.set(0.08, 0, 0);
    rig.rightHip.rotation.set(0, 0, 0);
    rig.rightKnee.rotation.set(0.05, 0, 0);
    return;
  }

  if (mode === 'dead') {
    rig.root.rotation.x = THREE.MathUtils.lerp(rig.root.rotation.x, -Math.PI / 2, 0.16);
    rig.hips.position.y = THREE.MathUtils.lerp(rig.hips.position.y, 0.18, 0.16);
    return;
  }

  rig.root.rotation.x = 0;

  if (mode === 'idle' || mode === 'wounded_sit') {
    const breathe = Math.sin(t * 2.2) * 0.03;
    rig.hips.position.y = mode === 'wounded_sit' ? 0.52 : 0.92;
    rig.torso.rotation.set(breathe, Math.sin(t * 0.9) * 0.04, 0);
    rig.head.rotation.set(Math.sin(t * 1.4) * 0.05, Math.sin(t * 0.7) * 0.14, 0);
    rig.leftShoulder.rotation.set(0.12, 0, -0.08);
    rig.leftElbow.rotation.set(-0.28, 0, 0);
    rig.rightShoulder.rotation.set(0.12, 0, 0.08);
    rig.rightElbow.rotation.set(-0.28, 0, 0);
    rig.leftHip.rotation.set(mode === 'wounded_sit' ? -1.1 : 0, 0, 0);
    rig.leftKnee.rotation.set(mode === 'wounded_sit' ? 1.3 : 0, 0, 0);
    rig.rightHip.rotation.set(mode === 'wounded_sit' ? -1.0 : 0, 0, 0);
    rig.rightKnee.rotation.set(mode === 'wounded_sit' ? 1.1 : 0, 0, 0);
    return;
  }

  if (mode === 'walk') {
    const swing = Math.sin(t * 6.5);
    rig.hips.position.y = 0.92 + Math.abs(Math.cos(t * 6.5)) * 0.035;
    rig.torso.rotation.set(0.08, swing * 0.06, 0);
    rig.head.rotation.set(-0.04, -swing * 0.04, 0);
    rig.leftHip.rotation.x = swing * 0.55;
    rig.leftKnee.rotation.x = Math.max(0, -swing * 0.65);
    rig.rightHip.rotation.x = -swing * 0.55;
    rig.rightKnee.rotation.x = Math.max(0, swing * 0.65);
    rig.leftShoulder.rotation.set(-swing * 0.42, 0, -0.06);
    rig.leftElbow.rotation.x = -0.35;
    rig.rightShoulder.rotation.set(swing * 0.42, 0, 0.06);
    rig.rightElbow.rotation.x = -0.35;
    return;
  }

  if (mode === 'zombie_shamble') {
    const stride = Math.sin(t * 4.4);
    const limp = Math.sin(t * 2.2);
    rig.hips.position.y = 0.88 + Math.abs(stride) * 0.04;
    rig.torso.rotation.set(0.28 + Math.sin(t * 4.4) * 0.06, limp * 0.14, limp * 0.09);
    rig.head.rotation.set(-0.14 + Math.sin(t * 7.1) * 0.09, Math.cos(t * 3.5) * 0.18, limp * 0.16);
    // Arms reaching forward like hunting undead
    rig.leftShoulder.rotation.set(-1.18 + Math.sin(t * 4.4) * 0.16, 0.08, -0.1);
    rig.leftElbow.rotation.set(-0.42 + Math.cos(t * 3.8) * 0.12, 0, 0);
    rig.rightShoulder.rotation.set(-1.26 - Math.sin(t * 4.4) * 0.16, -0.08, 0.1);
    rig.rightElbow.rotation.set(-0.38 - Math.cos(t * 3.8) * 0.12, 0, 0);
    rig.leftHip.rotation.x = stride * 0.46;
    rig.leftKnee.rotation.x = 0.25 + Math.max(0, -stride * 0.55);
    rig.rightHip.rotation.x = -stride * 0.46;
    rig.rightKnee.rotation.x = 0.25 + Math.max(0, stride * 0.55);
    return;
  }

  // zombie_attack lunge windup/strike
  const lunge = Math.sin(t * 10);
  rig.hips.position.y = 0.89;
  rig.torso.rotation.set(0.42 + lunge * 0.16, 0, 0);
  rig.head.rotation.set(-0.22, 0, lunge * 0.14);
  rig.leftShoulder.rotation.set(-1.65 + lunge * 0.55, 0.15, -0.15);
  rig.leftElbow.rotation.x = -0.5;
  rig.rightShoulder.rotation.set(-1.65 - lunge * 0.45, -0.15, 0.15);
  rig.rightElbow.rotation.x = -0.5;
}

export interface WeaponViewRig {
  root: THREE.Group;
  gunGroup: THREE.Group;
  muzzleFlash: THREE.Mesh;
  leftSleeve: THREE.Mesh;
  rightSleeve: THREE.Mesh;
  leftGlove: THREE.Mesh;
  rightGlove: THREE.Mesh;
}

export function createWeaponViewModel(
  weapon: WeaponId,
  armorTier: ArmorTier,
  mats: MaterialPalette,
): WeaponViewRig {
  const root = new THREE.Group();
  const gunGroup = new THREE.Group();
  root.add(gunGroup);

  const sleeveMat =
    armorTier === 'commander'
      ? mats.commanderArmor
      : armorTier === 'soldier'
        ? mats.securityUniform
        : mats.labCoat;

  // Articulated Player Forearms & Tactical Gloves
  const armGeo = createLatheLimb(0.048, 0.044, 0.036, 0.34);
  const rightSleeve = new THREE.Mesh(armGeo, sleeveMat);
  rightSleeve.rotation.set(Math.PI * 0.42, 0, -0.18);
  rightSleeve.position.set(0.11, -0.14, 0.22);
  gunGroup.add(rightSleeve);

  const leftSleeve = new THREE.Mesh(armGeo, sleeveMat);
  leftSleeve.rotation.set(Math.PI * 0.46, 0.32, 0.28);
  leftSleeve.position.set(-0.14, -0.15, 0.16);
  gunGroup.add(leftSleeve);

  const gloveGeo = new THREE.SphereGeometry(0.036, 12, 10);
  const rightGlove = new THREE.Mesh(gloveGeo, mats.gunPolymer);
  rightGlove.scale.set(0.95, 0.85, 1.35);
  rightGlove.position.set(0.02, -0.05, 0.04);
  gunGroup.add(rightGlove);

  const leftGlove = new THREE.Mesh(gloveGeo, mats.gunPolymer);
  leftGlove.scale.set(0.95, 0.85, 1.35);
  leftGlove.position.set(0, -0.055, -0.13);
  gunGroup.add(leftGlove);

  let muzzleZ = -0.34;
  let muzzleY = 0.02;

  if (weapon === 'pistol') {
    leftSleeve.visible = false;
    leftGlove.position.set(-0.015, -0.055, 0.04);

    // Pistol Slide (extruded beveled silhouette)
    const slideShape = new THREE.Shape();
    slideShape.moveTo(-0.016, 0);
    slideShape.lineTo(0.016, 0);
    slideShape.lineTo(0.016, 0.036);
    slideShape.lineTo(0.011, 0.042);
    slideShape.lineTo(-0.011, 0.042);
    slideShape.lineTo(-0.016, 0.036);
    slideShape.closePath();
    const slideGeo = new THREE.ExtrudeGeometry(slideShape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 2,
    });
    slideGeo.translate(0, 0, -0.22);
    const slide = new THREE.Mesh(slideGeo, mats.gunMetal);
    gunGroup.add(slide);

    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(0.028, 0.022, 0.19),
      mats.gunPolymer,
    );
    frame.position.set(0, -0.01, -0.105);
    gunGroup.add(frame);

    const grip = new THREE.Mesh(
      new THREE.BoxGeometry(0.027, 0.11, 0.042),
      mats.gunPolymer,
    );
    grip.position.set(0, -0.065, -0.02);
    grip.rotation.x = 0.22;
    gunGroup.add(grip);

    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.23, 12),
      mats.brushedSteel,
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.022, -0.12);
    gunGroup.add(barrel);

    // Glowing tritium front sight
    const sight = new THREE.Mesh(
      new THREE.BoxGeometry(0.005, 0.008, 0.008),
      mats.emissiveBio,
    );
    sight.position.set(0, 0.046, -0.205);
    gunGroup.add(sight);

    muzzleZ = -0.25;
    muzzleY = 0.022;
  } else if (weapon === 'smg') {
    const receiver = new THREE.Mesh(
      new THREE.BoxGeometry(0.044, 0.062, 0.26),
      mats.gunPolymer,
    );
    receiver.position.set(0, 0.01, -0.12);
    gunGroup.add(receiver);

    const shroud = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.18, 12),
      mats.gunMetal,
    );
    shroud.rotation.x = Math.PI / 2;
    shroud.position.set(0, 0.016, -0.31);
    gunGroup.add(shroud);

    const suppressor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.017, 0.017, 0.13, 14),
      mats.brushedSteel,
    );
    suppressor.rotation.x = Math.PI / 2;
    suppressor.position.set(0, 0.016, -0.43);
    gunGroup.add(suppressor);

    // Curved SMG magazine
    const magCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.02, -0.14),
      new THREE.Vector3(0, -0.11, -0.15),
      new THREE.Vector3(0, -0.18, -0.175),
    ]);
    const mag = new THREE.Mesh(
      new THREE.TubeGeometry(magCurve, 12, 0.014, 8, false),
      mats.gunMetal,
    );
    gunGroup.add(mag);

    // Reflex red-dot optic
    const opticRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.018, 0.004, 10, 20),
      mats.gunMetal,
    );
    opticRing.position.set(0, 0.064, -0.09);
    gunGroup.add(opticRing);

    const redDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.0028, 8, 8),
      mats.emissiveRed,
    );
    redDot.position.set(0, 0.064, -0.09);
    gunGroup.add(redDot);

    muzzleZ = -0.51;
    muzzleY = 0.016;
  } else {
    // AK-47 Assault Rifle
    const receiver = new THREE.Mesh(
      new THREE.BoxGeometry(0.042, 0.056, 0.28),
      mats.gunMetal,
    );
    receiver.position.set(0, 0.01, -0.11);
    gunGroup.add(receiver);

    // Wood stock
    const stockShape = new THREE.Shape();
    stockShape.moveTo(0, 0.02);
    stockShape.lineTo(0.18, 0.01);
    stockShape.lineTo(0.18, -0.075);
    stockShape.lineTo(0, -0.025);
    stockShape.closePath();
    const stockGeo = new THREE.ExtrudeGeometry(stockShape, {
      depth: 0.032,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.004,
      bevelSegments: 2,
    });
    stockGeo.rotateY(-Math.PI / 2);
    stockGeo.translate(0.016, 0.0, 0.03);
    const stock = new THREE.Mesh(stockGeo, mats.woodGrain);
    gunGroup.add(stock);

    // Wood handguard
    const handguard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.024, 0.19, 12),
      mats.woodGrain,
    );
    handguard.rotation.x = Math.PI / 2;
    handguard.position.set(0, 0.014, -0.33);
    gunGroup.add(handguard);

    // Barrel + Gas tube
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.011, 0.34, 12),
      mats.gunMetal,
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.012, -0.45);
    gunGroup.add(barrel);

    const gasTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.19, 10),
      mats.gunMetal,
    );
    gasTube.rotation.x = Math.PI / 2;
    gasTube.position.set(0, 0.032, -0.34);
    gunGroup.add(gasTube);

    // Iconic AK-47 curved banana magazine
    const magCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.015, -0.15),
      new THREE.Vector3(0, -0.11, -0.165),
      new THREE.Vector3(0, -0.2, -0.205),
    ]);
    const mag = new THREE.Mesh(
      new THREE.TubeGeometry(magCurve, 14, 0.017, 8, false),
      mats.gunMetal,
    );
    gunGroup.add(mag);

    const pistolGrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.028, 0.1, 0.038),
      mats.woodGrain,
    );
    pistolGrip.position.set(0, -0.06, -0.03);
    pistolGrip.rotation.x = 0.28;
    gunGroup.add(pistolGrip);

    // Front iron sight post
    const frontPost = new THREE.Mesh(
      new THREE.CylinderGeometry(0.003, 0.004, 0.028, 8),
      mats.gunMetal,
    );
    frontPost.position.set(0, 0.034, -0.56);
    gunGroup.add(frontPost);

    muzzleZ = -0.63;
    muzzleY = 0.012;
  }

  // Muzzle flash star
  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xffb703,
    transparent: true,
    opacity: 0.92,
  });
  const muzzleFlash = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.055, 0),
    flashMat,
  );
  muzzleFlash.position.set(0, muzzleY, muzzleZ);
  muzzleFlash.scale.set(1, 1, 2.2);
  muzzleFlash.visible = false;
  gunGroup.add(muzzleFlash);

  return {
    root,
    gunGroup,
    muzzleFlash,
    leftSleeve,
    rightSleeve,
    leftGlove,
    rightGlove,
  };
}

export function createFragGrenadeMesh(mats: MaterialPalette): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.065, 14, 12),
    mats.commanderArmor,
  );
  body.scale.set(0.92, 1.16, 0.92);
  body.castShadow = true;
  g.add(body);

  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.028, 0.03, 10),
    mats.brushedSteel,
  );
  collar.position.y = 0.075;
  g.add(collar);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.02, 0.004, 8, 14),
    mats.emissiveAmber,
  );
  ring.position.set(0.025, 0.085, 0);
  g.add(ring);
  return g;
}

export function createLabBed(mats: MaterialPalette): THREE.Group {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(1.24, 0.16, 2.24),
    mats.brushedSteel,
  );
  frame.position.y = 0.28;
  frame.castShadow = true;
  frame.receiveShadow = true;
  g.add(frame);

  // Headboard & footboard
  const headboard = new THREE.Mesh(
    new THREE.BoxGeometry(1.26, 0.72, 0.08),
    mats.gunMetal,
  );
  headboard.position.set(0, 0.56, -1.1);
  headboard.castShadow = true;
  g.add(headboard);

  const footboard = new THREE.Mesh(
    new THREE.BoxGeometry(1.26, 0.48, 0.07),
    mats.gunMetal,
  );
  footboard.position.set(0, 0.44, 1.1);
  g.add(footboard);

  // Legs leaving clear space underneath for hidden weapon stash
  [
    [-0.54, -1.0],
    [0.54, -1.0],
    [-0.54, 1.0],
    [0.54, 1.0],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.03, 0.28, 10),
      mats.gunMetal,
    );
    leg.position.set(lx, 0.14, lz);
    g.add(leg);
  });

  const mattress = new THREE.Mesh(
    new THREE.BoxGeometry(1.14, 0.18, 2.12),
    mats.labCoat,
  );
  mattress.position.y = 0.45;
  mattress.castShadow = true;
  mattress.receiveShadow = true;
  g.add(mattress);

  const blanket = new THREE.Mesh(
    new THREE.BoxGeometry(1.16, 0.08, 1.38),
    mats.fabricBed,
  );
  blanket.position.set(0, 0.54, 0.34);
  blanket.castShadow = true;
  g.add(blanket);

  const pillow = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 14, 10),
    mats.labCoat,
  );
  pillow.scale.set(1.55, 0.34, 0.82);
  pillow.position.set(0, 0.59, -0.82);
  g.add(pillow);

  // Stash crate tucked under bed
  const stash = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.16, 0.58),
    mats.commanderArmor,
  );
  stash.position.set(0.2, 0.08, 0.25);
  g.add(stash);

  return g;
}

export function createBedsideNightstand(mats: MaterialPalette): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.62, 0.52),
    mats.concreteDark,
  );
  body.position.y = 0.31;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const lampBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.1, 0.18, 12),
    mats.brushedSteel,
  );
  lampBase.position.y = 0.71;
  g.add(lampBase);

  const lampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.16, 0.16, 14),
    mats.emissiveAmber,
  );
  lampShade.position.y = 0.86;
  g.add(lampShade);

  return g;
}

export function createMetalLocker(mats: MaterialPalette): THREE.Group {
  const g = new THREE.Group();
  const cab = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 2.15, 0.58),
    mats.brushedSteel,
  );
  cab.position.y = 1.075;
  cab.castShadow = true;
  cab.receiveShadow = true;
  g.add(cab);

  const seam = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 2.0, 0.03),
    mats.gunPolymer,
  );
  seam.position.set(0, 1.08, 0.29);
  g.add(seam);

  return g;
}

export function createContainmentTube(mats: MaterialPalette): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.72, 0.82, 0.35, 20),
    mats.brushedSteel,
  );
  base.position.y = 0.175;
  base.castShadow = true;
  g.add(base);

  const top = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 0.72, 0.32, 20),
    mats.brushedSteel,
  );
  top.position.y = 2.75;
  g.add(top);

  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.64, 0.64, 2.25, 22, 1, true),
    mats.glassContainment,
  );
  glass.position.y = 1.48;
  glass.renderOrder = 3;
  g.add(glass);

  const serumCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 2.0, 14),
    mats.emissiveBio,
  );
  serumCore.position.y = 1.45;
  g.add(serumCore);

  return g;
}

export function createLabTerminal(mats: MaterialPalette, screenMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const desk = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.85, 0.75),
    mats.concreteDark,
  );
  desk.position.y = 0.425;
  desk.castShadow = true;
  desk.receiveShadow = true;
  g.add(desk);

  const monitorStand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.08, 0.32, 10),
    mats.brushedSteel,
  );
  monitorStand.position.set(0, 1.0, -0.15);
  g.add(monitorStand);

  const screenFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 0.54, 0.05),
    mats.gunPolymer,
  );
  screenFrame.position.set(0, 1.24, -0.1);
  screenFrame.rotation.x = -0.12;
  g.add(screenFrame);

  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.84, 0.46),
    screenMat,
  );
  screen.position.set(0, 1.24, -0.072);
  screen.rotation.x = -0.12;
  g.add(screen);

  return g;
}

export function createArmorStand(
  mats: MaterialPalette,
  tier: 'basic' | 'soldier' | 'commander',
): THREE.Group {
  const g = new THREE.Group();
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.56, 0.16, 16),
    mats.brushedSteel,
  );
  plinth.position.y = 0.08;
  g.add(plinth);

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 1.35, 10),
    mats.gunMetal,
  );
  pole.position.y = 0.75;
  g.add(pole);

  const vestMat =
    tier === 'commander'
      ? mats.commanderArmor
      : tier === 'soldier'
        ? mats.securityUniform
        : mats.emissiveCyan;

  const plate = new THREE.Mesh(
    createArmorPlateGeo(0.46, 0.52, 0.18),
    vestMat,
  );
  plate.position.y = 1.18;
  plate.castShadow = true;
  g.add(plate);

  if (tier === 'commander') {
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
      mats.commanderArmor,
    );
    helmet.position.y = 1.62;
    g.add(helmet);
  }

  return g;
}
