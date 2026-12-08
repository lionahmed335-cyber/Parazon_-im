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
  jawMesh?: THREE.Object3D;
}

function createLatheLimb(
  topR: number,
  midR: number,
  botR: number,
  length: number,
  segments = 16,
): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(topR * 0.96, -length * 0.04),
    new THREE.Vector2(topR * 1.04, -length * 0.22),
    new THREE.Vector2(midR, -length * 0.52),
    new THREE.Vector2(botR * 1.04, -length * 0.85),
    new THREE.Vector2(botR * 0.9, -length * 0.97),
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
    new THREE.Vector2(waistR * 1.06, height * 0.06),
    new THREE.Vector2(waistR * 0.94, height * 0.3),
    new THREE.Vector2(chestR * 1.04, height * 0.68),
    new THREE.Vector2(shoulderR, height * 0.88),
    new THREE.Vector2(0.072, height),
  ];
  const geo = new THREE.LatheGeometry(pts, 20);
  geo.scale(1.22, 1.0, 0.76);
  return geo;
}

function createArmorPlateGeo(w: number, h: number, d: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const hw = w * 0.5;
  shape.moveTo(-hw * 0.68, h * 0.5);
  shape.lineTo(hw * 0.68, h * 0.5);
  shape.lineTo(hw, h * 0.2);
  shape.lineTo(hw * 0.9, -h * 0.48);
  shape.lineTo(-hw * 0.9, -h * 0.48);
  shape.lineTo(-hw, h * 0.2);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.015,
    bevelSegments: 3,
  });
  geo.center();
  return geo;
}

function createSculptedHand(
  skinMat: THREE.Material,
  isZombie: boolean,
  side: -1 | 1,
): THREE.Group {
  const handGroup = new THREE.Group();

  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.068, 0.024), skinMat);
  palm.position.set(0, -0.032, 0.004);
  palm.castShadow = true;
  handGroup.add(palm);

  // Thumb
  const thumb = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0075, 0.009, 0.036, 8),
    skinMat,
  );
  thumb.position.set(-side * 0.024, -0.028, 0.018);
  thumb.rotation.set(0.4, 0, -side * 0.45);
  handGroup.add(thumb);

  // 4 Articulated-silhouette fingers (clawed forward on zombies!)
  for (let f = 0; f < 4; f++) {
    const finger = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0055, 0.007, isZombie ? 0.056 : 0.044, 7),
      skinMat,
    );
    const fx = (f - 1.5) * 0.011;
    finger.position.set(fx, -0.082, isZombie ? 0.016 : 0.008);
    finger.rotation.x = isZombie ? -0.45 : -0.18;
    handGroup.add(finger);
  }

  return handGroup;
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
  const isTactical =
    role === 'zombie_security' ||
    role === 'commander_tariq' ||
    role === 'karim_cured';
  const isLabPersonnel =
    role === 'player_cutscene' ||
    role === 'dr_sami' ||
    role === 'zombie_researcher' ||
    role === 'karim_zombie' ||
    role === 'employee_victim';

  const scaleFactor = isMutant ? 1.2 : role === 'commander_tariq' ? 1.07 : 1.0;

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
    role === 'employee_victim'
      ? mats.labCoatStained
      : role === 'dr_sami' || role === 'player_cutscene'
        ? mats.labCoat
        : role === 'commander_tariq'
          ? mats.commanderArmor
          : mats.securityUniform;

  const pantsMat =
    role === 'commander_tariq' || role === 'zombie_security' || role === 'karim_cured'
      ? mats.securityUniform
      : mats.tacticalCloth;

  const hips = new THREE.Group();
  hips.position.y = 0.92;
  root.add(hips);

  // Pelvis & Belt assembly (seamless transition to waist & thighs)
  const pelvisMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.156, 18, 14),
    pantsMat,
  );
  pelvisMesh.scale.set(1.18, 0.78, 0.86);
  pelvisMesh.castShadow = true;
  hips.add(pelvisMesh);

  // Torso group
  const torso = new THREE.Group();
  torso.position.y = 0.03;
  hips.add(torso);

  // Inner shirt/undersuit for layered depth
  const underShirt = new THREE.Mesh(
    createContouredTorsoGeo(0.132, isMutant ? 0.215 : 0.172, isMutant ? 0.23 : 0.184, 0.54),
    isTactical ? mats.tacticalCloth : isMutant ? mats.skinMutant : mats.tacticalCloth,
  );
  underShirt.castShadow = true;
  underShirt.receiveShadow = true;
  torso.add(underShirt);

  // Outer Coat / Jacket Panels (open front V-cut on lab personnel so torso isn't a plain white blob!)
  if (isLabPersonnel) {
    const coatBack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.185, 0.205, 0.62, 16, 1, false, Math.PI * 0.22, Math.PI * 1.56),
      outfitMat,
    );
    coatBack.scale.set(1.18, 1.0, 0.82);
    coatBack.position.set(0, 0.2, -0.01);
    coatBack.castShadow = true;
    coatBack.receiveShadow = true;
    torso.add(coatBack);

    // Coat lapels & ID badge on chest
    [-1, 1].forEach((side) => {
      const lapel = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.34, 0.025),
        outfitMat,
      );
      lapel.position.set(side * 0.075, 0.34, 0.125);
      lapel.rotation.z = side * 0.18;
      lapel.rotation.y = side * 0.2;
      torso.add(lapel);
    });

    const idBadge = new THREE.Mesh(
      new THREE.BoxGeometry(0.048, 0.068, 0.008),
      mats.emissiveCyan,
    );
    idBadge.position.set(-0.085, 0.37, 0.145);
    torso.add(idBadge);
  }

  // Tactical Chest Rig / Kevlar Vest + Pouches + Shoulder Straps
  if (isTactical || role === 'player_cutscene') {
    const vestMat =
      role === 'commander_tariq'
        ? mats.commanderArmor
        : role === 'player_cutscene'
          ? mats.kevlarWeave
          : mats.kevlarWeave;

    const frontPlate = new THREE.Mesh(
      createArmorPlateGeo(0.285, 0.34, 0.058),
      vestMat,
    );
    frontPlate.position.set(0, 0.31, 0.122);
    frontPlate.castShadow = true;
    torso.add(frontPlate);

    const backPlate = new THREE.Mesh(
      createArmorPlateGeo(0.275, 0.35, 0.05),
      vestMat,
    );
    backPlate.position.set(0, 0.31, -0.118);
    backPlate.castShadow = true;
    torso.add(backPlate);

    // Magazine Pouches along lower chest
    [-0.08, 0, 0.08].forEach((px) => {
      const pouch = new THREE.Mesh(
        new THREE.BoxGeometry(0.058, 0.11, 0.045),
        mats.gunPolymer,
      );
      pouch.position.set(px, 0.21, 0.165);
      pouch.castShadow = true;
      torso.add(pouch);
    });

    // Shoulder webbing straps
    [-1, 1].forEach((side) => {
      const strap = new THREE.Mesh(
        new THREE.BoxGeometry(0.058, 0.04, 0.26),
        mats.strapLeather,
      );
      strap.position.set(side * 0.095, 0.495, 0);
      torso.add(strap);
    });
  }

  if (role === 'commander_tariq') {
    // Heavy Exo Shoulder Pauldrons + Shoulder Radio Antenna
    [-1, 1].forEach((side) => {
      const pauldron = new THREE.Mesh(
        new THREE.SphereGeometry(0.115, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
        mats.commanderArmor,
      );
      pauldron.position.set(side * 0.225, 0.48, 0);
      pauldron.rotation.z = -side * 0.48;
      pauldron.castShadow = true;
      torso.add(pauldron);
    });

    const radioBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.11, 0.04),
      mats.gunMetal,
    );
    radioBox.position.set(-0.14, 0.44, -0.15);
    torso.add(radioBox);
    const antenna = new THREE.Mesh(
      new THREE.CylinderGeometry(0.004, 0.006, 0.24, 8),
      mats.gunPolymer,
    );
    antenna.position.set(-0.14, 0.58, -0.15);
    torso.add(antenna);
  }

  // Horror Gore Details on Zombies (exposed ribs, wet blood lesions, dorsal mutant spines)
  if (isZombie || role === 'employee_victim') {
    const chestWound = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 12, 10),
      mats.bloodMat,
    );
    chestWound.position.set(0.035, 0.31, 0.132);
    chestWound.scale.set(1.2, 1.45, 0.28);
    torso.add(chestWound);

    // Exposed bone ribs across the wound
    for (let r = 0; r < 3; r++) {
      const rib = new THREE.Mesh(
        new THREE.TorusGeometry(0.055, 0.008, 6, 12, Math.PI * 0.65),
        mats.boneMat,
      );
      rib.position.set(0.03, 0.27 + r * 0.038, 0.115);
      rib.rotation.x = Math.PI * 0.45;
      torso.add(rib);
    }
  }

  if (isMutant) {
    // Protruding bio-mutant dorsal spines + glowing bio-lesion nodules
    for (let s = 0; s < 4; s++) {
      const spine = new THREE.Mesh(
        new THREE.ConeGeometry(0.032, 0.18, 7),
        mats.boneMat,
      );
      spine.position.set(
        (s % 2 === 0 ? 1 : -1) * 0.045,
        0.22 + s * 0.09,
        -0.16,
      );
      spine.rotation.x = -0.95;
      spine.castShadow = true;
      torso.add(spine);
    }
    const bioNode = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 10, 8),
      mats.emissiveBio,
    );
    bioNode.position.set(-0.12, 0.42, 0.11);
    torso.add(bioNode);
  }

  // Tactical Belt + Sidearm Holster + Magazine Drop Pouch
  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.162, 0.166, 0.062, 18),
    mats.strapLeather,
  );
  belt.scale.set(1.18, 1.0, 0.8);
  belt.position.set(0, 0.05, 0);
  torso.add(belt);

  const beltBuckle = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.048, 0.02),
    mats.brushedSteel,
  );
  beltBuckle.position.set(0, 0.05, 0.135);
  torso.add(beltBuckle);

  if (!isMutant) {
    const holster = new THREE.Mesh(
      new THREE.BoxGeometry(0.048, 0.14, 0.09),
      mats.gunPolymer,
    );
    holster.position.set(0.19, -0.04, 0.015);
    torso.add(holster);
  }

  // Neck + Sculpted Anatomical Head
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.068, 0.11, 14),
    skinMat,
  );
  neck.position.set(0, 0.56, 0.01);
  torso.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 0.625, 0.02);
  torso.add(head);

  const cranium = new THREE.Mesh(
    new THREE.SphereGeometry(0.112, 22, 18),
    skinMat,
  );
  cranium.position.y = 0.098;
  cranium.scale.set(0.9, 1.08, 1.06);
  cranium.castShadow = true;
  head.add(cranium);

  // Cheekbones for realistic facial structure
  [-1, 1].forEach((side) => {
    const cheek = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 10, 8),
      skinMat,
    );
    cheek.position.set(side * 0.054, 0.072, 0.078);
    cheek.scale.set(1.1, 0.85, 0.8);
    head.add(cheek);
  });

  // Articulated Lower Jaw Group (enables zombie snarl animation!)
  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, 0.058, 0.02);
  head.add(jawGroup);

  const jaw = new THREE.Mesh(
    new THREE.SphereGeometry(0.074, 14, 12),
    skinMat,
  );
  jaw.position.set(0, -0.024, 0.028);
  jaw.scale.set(0.84, 0.72, 0.96);
  jawGroup.add(jaw);

  if (isZombie) {
    // Dark bloody mouth interior + jagged teeth
    const mouthCavity = new THREE.Mesh(
      new THREE.BoxGeometry(0.062, 0.028, 0.034),
      mats.bloodMat,
    );
    mouthCavity.position.set(0, 0.002, 0.076);
    jawGroup.add(mouthCavity);

    for (let t = -2; t <= 2; t++) {
      const tooth = new THREE.Mesh(
        new THREE.ConeGeometry(0.0045, 0.014, 5),
        mats.boneMat,
      );
      tooth.position.set(t * 0.011, 0.011, 0.088);
      jawGroup.add(tooth);
    }
  }

  // Sculpted Brow Ridge + Nose Bridge
  const brow = new THREE.Mesh(
    new THREE.BoxGeometry(0.132, 0.022, 0.048),
    skinMat,
  );
  brow.position.set(0, 0.128, 0.092);
  brow.rotation.x = isZombie ? 0.18 : 0.05;
  head.add(brow);

  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(0.017, 0.056, 8),
    skinMat,
  );
  nose.position.set(0, 0.09, 0.118);
  nose.rotation.x = Math.PI * 0.42;
  head.add(nose);

  // Ears
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 8, 8),
      skinMat,
    );
    ear.scale.set(0.42, 1.25, 0.75);
    ear.position.set(side * 0.102, 0.094, -0.004);
    head.add(ear);
  });

  // Recessed Eye Sockets + Detailed Eyes
  const socketMat = mats.gunPolymer;
  const eyeMat = isMutant
    ? mats.emissiveBio
    : isZombie
      ? mats.emissiveRed
      : mats.gunPolymer;

  [-1, 1].forEach((side) => {
    const socket = new THREE.Mesh(
      new THREE.SphereGeometry(0.021, 10, 8),
      socketMat,
    );
    socket.scale.set(1.1, 0.78, 0.55);
    socket.position.set(side * 0.039, 0.108, 0.092);
    head.add(socket);

    const eyeball = new THREE.Mesh(
      new THREE.SphereGeometry(isZombie ? 0.012 : 0.011, 10, 8),
      isZombie ? eyeMat : mats.labCoat,
    );
    eyeball.position.set(side * 0.039, 0.108, 0.097);
    head.add(eyeball);

    if (!isZombie) {
      const iris = new THREE.Mesh(
        new THREE.SphereGeometry(0.006, 8, 8),
        mats.gunPolymer,
      );
      iris.position.set(side * 0.039, 0.108, 0.104);
      head.add(iris);
    }
  });

  // Helmet / Visor / Sculpted Hair
  if (role === 'commander_tariq' || role === 'zombie_security') {
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.128, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
      role === 'commander_tariq' ? mats.commanderArmor : mats.kevlarWeave,
    );
    helmet.position.set(0, 0.108, -0.006);
    helmet.castShadow = true;
    head.add(helmet);

    // Tactical NVG / Helmet Mount + Side Rails
    const nvgMount = new THREE.Mesh(
      new THREE.BoxGeometry(0.038, 0.034, 0.035),
      mats.gunMetal,
    );
    nvgMount.position.set(0, 0.17, 0.11);
    head.add(nvgMount);

    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.121, 0.121, 0.048, 18, 1, true, -Math.PI * 0.36, Math.PI * 0.72),
      role === 'commander_tariq' ? mats.emissiveAmber : mats.glassContainment,
    );
    visor.position.set(0, 0.106, 0.012);
    head.add(visor);
  } else if (!isMutant) {
    const hairMat =
      role === 'dr_sami'
        ? new THREE.MeshStandardMaterial({ color: 0xb8c2ce, roughness: 0.72 })
        : new THREE.MeshStandardMaterial({ color: 0x191614, roughness: 0.78 });
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.118, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
      hairMat,
    );
    hairCap.position.set(0, 0.106, -0.008);
    head.add(hairCap);

    // Front hair tuft so silhouette looks natural, not a painted bowl
    const tuft = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.035, 0.055),
      hairMat,
    );
    tuft.position.set(0, 0.175, 0.068);
    tuft.rotation.x = 0.25;
    head.add(tuft);
  }

  if (role === 'dr_sami') {
    [-1, 1].forEach((side) => {
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.023, 0.0038, 8, 16),
        mats.brushedSteel,
      );
      rim.position.set(side * 0.039, 0.108, 0.113);
      head.add(rim);
    });
  }

  // Arms (Integrated deltoid cap -> bicep -> elbow pad -> forearm -> sculpted fingers)
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (isMutant ? 0.24 : 0.205), 0.47, 0);
    torso.add(shoulder);

    const upperMat = isMutant ? skinMat : outfitMat;
    const forearmMat =
      isMutant || (isZombie && side === 1) ? skinMat : outfitMat;

    const deltoid = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 14, 10),
      upperMat,
    );
    deltoid.scale.set(0.95, 1.15, 0.95);
    shoulder.add(deltoid);

    const upperArm = new THREE.Mesh(
      createLatheLimb(0.06, 0.052, 0.044, 0.29),
      upperMat,
    );
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.29, 0);
    shoulder.add(elbow);

    const elbowJoint = new THREE.Mesh(
      new THREE.SphereGeometry(0.044, 12, 10),
      isTactical ? mats.gunPolymer : forearmMat,
    );
    elbow.add(elbowJoint);

    const forearm = new THREE.Mesh(
      createLatheLimb(0.045, 0.04, 0.031, 0.26),
      forearmMat,
    );
    forearm.castShadow = true;
    elbow.add(forearm);

    const hand = createSculptedHand(
      isTactical && !isZombie ? mats.gunPolymer : skinMat,
      isZombie,
      side,
    );
    hand.position.set(0, -0.26, 0.006);
    elbow.add(hand);

    return { shoulder, elbow };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Legs (Hip -> Thigh + Drop-leg straps -> Knee Pad -> Shin -> Tactical Combat Boot)
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.105, -0.04, 0);
    hips.add(hip);

    const thigh = new THREE.Mesh(
      createLatheLimb(0.086, 0.074, 0.058, 0.43),
      pantsMat,
    );
    thigh.castShadow = true;
    hip.add(thigh);

    if (isTactical || role === 'player_cutscene') {
      const thighStrap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.073, 0.038, 12),
        mats.strapLeather,
      );
      thighStrap.position.set(0, -0.2, 0);
      hip.add(thighStrap);
    }

    const knee = new THREE.Group();
    knee.position.set(0, -0.43, 0);
    hip.add(knee);

    const kneePad = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.095, 0.065),
      isTactical || role === 'player_cutscene' ? mats.gunPolymer : pantsMat,
    );
    kneePad.position.set(0, 0, 0.025);
    knee.add(kneePad);

    const shin = new THREE.Mesh(
      createLatheLimb(0.058, 0.053, 0.041, 0.4),
      pantsMat,
    );
    shin.castShadow = true;
    knee.add(shin);

    // Sculpted Combat Boot with sole tread
    const bootShape = new THREE.Shape();
    bootShape.moveTo(-0.048, -0.055);
    bootShape.lineTo(0.048, -0.055);
    bootShape.lineTo(0.042, 0.145);
    bootShape.lineTo(-0.042, 0.145);
    bootShape.closePath();
    const bootGeo = new THREE.ExtrudeGeometry(bootShape, {
      depth: 0.082,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 2,
    });
    bootGeo.rotateX(Math.PI / 2);
    const boot = new THREE.Mesh(bootGeo, mats.gunPolymer);
    boot.position.set(0, -0.41, 0.012);
    boot.castShadow = true;
    knee.add(boot);

    return { hip, knee };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Invisible accurate hit volumes for responsive raycasting (IDENTICAL to prior physics!)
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
    jawMesh: jawGroup,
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
    if (rig.jawMesh) rig.jawMesh.rotation.x = 0.08 + Math.sin(t * 2) * 0.04;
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
    rig.leftShoulder.rotation.set(-1.18 + Math.sin(t * 4.4) * 0.16, 0.08, -0.1);
    rig.leftElbow.rotation.set(-0.42 + Math.cos(t * 3.8) * 0.12, 0, 0);
    rig.rightShoulder.rotation.set(-1.26 - Math.sin(t * 4.4) * 0.16, -0.08, 0.1);
    rig.rightElbow.rotation.set(-0.38 - Math.cos(t * 3.8) * 0.12, 0, 0);
    rig.leftHip.rotation.x = stride * 0.46;
    rig.leftKnee.rotation.x = 0.25 + Math.max(0, -stride * 0.55);
    rig.rightHip.rotation.x = -stride * 0.46;
    rig.rightKnee.rotation.x = 0.25 + Math.max(0, stride * 0.55);
    if (rig.jawMesh) rig.jawMesh.rotation.x = 0.18 + Math.abs(Math.sin(t * 4.5)) * 0.18;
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
  if (rig.jawMesh) rig.jawMesh.rotation.x = 0.34 + Math.abs(lunge) * 0.22;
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

  // Articulated Player Forearms & Armored Tactical Gloves
  const armGeo = createLatheLimb(0.05, 0.044, 0.036, 0.36);
  const rightSleeve = new THREE.Mesh(armGeo, sleeveMat);
  rightSleeve.rotation.set(Math.PI * 0.42, 0, -0.18);
  rightSleeve.position.set(0.11, -0.14, 0.22);
  gunGroup.add(rightSleeve);

  const leftSleeve = new THREE.Mesh(armGeo, sleeveMat);
  leftSleeve.rotation.set(Math.PI * 0.46, 0.32, 0.28);
  leftSleeve.position.set(-0.14, -0.15, 0.16);
  gunGroup.add(leftSleeve);

  const gloveGeo = new THREE.BoxGeometry(0.068, 0.056, 0.09);
  const rightGlove = new THREE.Mesh(gloveGeo, mats.kevlarWeave);
  rightGlove.position.set(0.02, -0.052, 0.04);
  gunGroup.add(rightGlove);

  const leftGlove = new THREE.Mesh(gloveGeo, mats.kevlarWeave);
  leftGlove.position.set(0, -0.056, -0.13);
  gunGroup.add(leftGlove);

  // Armor wrist cuff accent on tactical gloves
  const wristPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.072, 0.018, 0.035),
    armorTier === 'commander' ? mats.commanderArmor : mats.brushedSteel,
  );
  wristPlate.position.set(0.022, -0.032, 0.055);
  gunGroup.add(wristPlate);

  let muzzleZ = -0.34;
  let muzzleY = 0.02;

  if (weapon === 'pistol') {
    leftSleeve.visible = false;
    leftGlove.position.set(-0.015, -0.055, 0.04);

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

    // Under-barrel tactical laser sight module
    const laserBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 0.018, 0.055),
      mats.gunPolymer,
    );
    laserBox.position.set(0, -0.024, -0.16);
    gunGroup.add(laserBox);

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

    const handguard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.024, 0.19, 12),
      mats.woodGrain,
    );
    handguard.rotation.x = Math.PI / 2;
    handguard.position.set(0, 0.014, -0.33);
    gunGroup.add(handguard);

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

    const frontPost = new THREE.Mesh(
      new THREE.CylinderGeometry(0.003, 0.004, 0.028, 8),
      mats.gunMetal,
    );
    frontPost.position.set(0, 0.034, -0.56);
    gunGroup.add(frontPost);

    muzzleZ = -0.63;
    muzzleY = 0.012;
  }

  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xffb703,
    transparent: true,
    opacity: 0.92,
  });
  const muzzleFlash = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.06, 0),
    flashMat,
  );
  muzzleFlash.position.set(0, muzzleY, muzzleZ);
  muzzleFlash.scale.set(1, 1, 2.4);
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
