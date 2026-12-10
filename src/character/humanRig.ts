import * as THREE from 'three';

import {LocomotionState} from '../types.ts';

/**
 * Composite 1.80 m articulated 3D human character rig pivoted at bottom-center
 * (y = 0.00 m at shoe soles, y = 1.80 m at crown of head).
 * Features 14 distinct anatomically proportioned PBR parts and smooth procedural
 * locomotion animation across idle, walk, run, sprint, crouch, jump, and swim.
 */
export class HumanRig extends THREE.Group {
  private readonly rootPivot = new THREE.Group();
  private readonly torsoPivot = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly leftArm = new THREE.Group();
  private readonly rightArm = new THREE.Group();
  private readonly leftForearm = new THREE.Group();
  private readonly rightForearm = new THREE.Group();
  private readonly leftLeg = new THREE.Group();
  private readonly rightLeg = new THREE.Group();
  private readonly leftShin = new THREE.Group();
  private readonly rightShin = new THREE.Group();

  private gaitPhase = 0;
  private prevStepSign = 1;
  private crouchBlend = 0;
  private swimBlend = 0;

  constructor() {
    super();
    this.name = 'PlayableHumanCharacter_180cm';

    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xb98664,
      roughness: 0.68,
      metalness: 0.02,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: 0x1c1816,
      roughness: 0.85,
      metalness: 0.04,
    });
    const shirtMat = new THREE.MeshStandardMaterial({
      color: 0x2e4052, // Sun-faded slate coastal linen shirt
      roughness: 0.84,
      metalness: 0.03,
    });
    const pantsMat = new THREE.MeshStandardMaterial({
      color: 0x3b3832, // Weathered field trousers
      roughness: 0.88,
      metalness: 0.02,
    });
    const beltMat = new THREE.MeshStandardMaterial({
      color: 0x221b15,
      roughness: 0.55,
      metalness: 0.25,
    });
    const shoeMat = new THREE.MeshStandardMaterial({
      color: 0x27282b,
      roughness: 0.62,
      metalness: 0.08,
    });
    const packMat = new THREE.MeshStandardMaterial({
      color: 0x554c3b,
      roughness: 0.86,
      metalness: 0.05,
    });

    // Pelvis sits at y = 0.94 m (realistic 1.80 m human proportion)
    this.rootPivot.position.set(0, 0.94, 0);
    this.add(this.rootPivot);

    // 1. Pelvis & Belt
    const pelvis = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.16, 0.2),
      pantsMat,
    );
    pelvis.castShadow = true;
    this.rootPivot.add(pelvis);

    const belt = new THREE.Mesh(
      new THREE.BoxGeometry(0.335, 0.04, 0.215),
      beltMat,
    );
    belt.position.y = 0.07;
    this.rootPivot.add(belt);

    // 2. Upper Torso & Field Daypack
    this.torsoPivot.position.set(0, 0.08, 0);
    this.rootPivot.add(this.torsoPivot);

    const chest = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.44, 0.22),
      shirtMat,
    );
    chest.position.y = 0.22;
    chest.castShadow = true;
    chest.receiveShadow = true;
    this.torsoPivot.add(chest);

    const daypack = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.34, 0.12),
      packMat,
    );
    daypack.position.set(0, 0.23, 0.16);
    daypack.castShadow = true;
    this.torsoPivot.add(daypack);

    // 3. Neck, Head & Hair (crown reaches y = 0.94 + 0.08 + 0.44 + 0.34 = 1.80 m)
    this.headGroup.position.set(0, 0.45, 0);
    this.torsoPivot.add(this.headGroup);

    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.062, 0.08, 10),
      skinMat,
    );
    neck.position.y = 0.04;
    this.headGroup.add(neck);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.115, 16, 14),
      skinMat,
    );
    head.scale.set(0.92, 1.08, 0.98);
    head.position.y = 0.185;
    head.castShadow = true;
    this.headGroup.add(head);

    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.119, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hairMat,
    );
    hairCap.scale.set(0.95, 1.06, 1.02);
    hairCap.position.set(0, 0.2, 0.01);
    this.headGroup.add(hairCap);

    // 4. Articulated Arms (shoulders at y = 0.40 on torso)
    const buildArm = (
      shoulderGroup: THREE.Group,
      forearmGroup: THREE.Group,
      side: number,
    ): void => {
      shoulderGroup.position.set(side * 0.24, 0.39, 0);
      this.torsoPivot.add(shoulderGroup);

      const upperArm = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.052, 0.2, 4, 8),
        shirtMat,
      );
      upperArm.position.y = -0.14;
      upperArm.castShadow = true;
      shoulderGroup.add(upperArm);

      forearmGroup.position.set(0, -0.28, 0);
      shoulderGroup.add(forearmGroup);

      const forearm = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.043, 0.19, 4, 8),
        skinMat,
      );
      forearm.position.y = -0.13;
      forearm.castShadow = true;
      forearmGroup.add(forearm);
    };
    buildArm(this.leftArm, this.leftForearm, -1);
    buildArm(this.rightArm, this.rightForearm, 1);

    // 5. Articulated Legs (hips at y = -0.05 on rootPivot -> foot soles touch y = 0.00)
    const buildLeg = (
      hipGroup: THREE.Group,
      shinGroup: THREE.Group,
      side: number,
    ): void => {
      hipGroup.position.set(side * 0.1, -0.05, 0);
      this.rootPivot.add(hipGroup);

      const thigh = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.072, 0.3, 4, 8),
        pantsMat,
      );
      thigh.position.y = -0.21;
      thigh.castShadow = true;
      hipGroup.add(thigh);

      shinGroup.position.set(0, -0.44, 0);
      hipGroup.add(shinGroup);

      const shin = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.058, 0.29, 4, 8),
        pantsMat,
      );
      shin.position.y = -0.2;
      shin.castShadow = true;
      shinGroup.add(shin);

      const shoe = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.08, 0.24),
        shoeMat,
      );
      shoe.position.set(0, -0.41, -0.045);
      shoe.castShadow = true;
      shinGroup.add(shoe);
    };
    buildLeg(this.leftLeg, this.leftShin, -1);
    buildLeg(this.rightLeg, this.rightShin, 1);
  }

  /**
   * Updates procedural limb kinematics & triggers footstep callback at each stride contact.
   */
  updateAnimation(
    dt: number,
    state: LocomotionState,
    horizontalSpeed: number,
    onFootstep?: () => void,
  ): void {
    const targetCrouch = state === 'crouch' ? 1 : 0;
    const targetSwim = state === 'swim' ? 1 : 0;
    this.crouchBlend = THREE.MathUtils.damp(this.crouchBlend, targetCrouch, 10, dt);
    this.swimBlend = THREE.MathUtils.damp(this.swimBlend, targetSwim, 6, dt);

    const moving =
      (state === 'walk' ||
        state === 'run' ||
        state === 'sprint' ||
        state === 'crouch') &&
      horizontalSpeed > 0.15;

    if (moving) {
      const freq = Math.max(4.5, horizontalSpeed * 2.15);
      this.gaitPhase += dt * freq;
      const stepSign = Math.sin(this.gaitPhase) >= 0 ? 1 : -1;
      if (stepSign !== this.prevStepSign) {
        this.prevStepSign = stepSign;
        onFootstep?.();
      }
    } else if (state === 'swim') {
      this.gaitPhase += dt * (horizontalSpeed > 0.2 ? 5.6 : 2.2);
    } else {
      this.gaitPhase += dt * 1.6; // Gentle idle breathing
    }

    const s = Math.sin(this.gaitPhase);
    const c = Math.cos(this.gaitPhase);

    // Base pelvis height & pitch
    const bob = moving ? Math.abs(c) * 0.045 : Math.sin(this.gaitPhase) * 0.008;
    const baseHeight = 0.94 - this.crouchBlend * 0.34 + bob;
    this.rootPivot.position.y = THREE.MathUtils.lerp(baseHeight, 0.85, this.swimBlend);
    this.rootPivot.rotation.x = THREE.MathUtils.lerp(
      this.crouchBlend * 0.22 + (state === 'sprint' ? 0.16 : 0),
      -1.22, // Horizontal prone swimming posture
      this.swimBlend,
    );

    if (state === 'swim') {
      this.leftArm.rotation.x = -2.3 + s * 0.85;
      this.rightArm.rotation.x = -2.3 - s * 0.85;
      this.leftForearm.rotation.x = -0.35;
      this.rightForearm.rotation.x = -0.35;
      this.leftLeg.rotation.x = 0.25 + s * 0.42;
      this.rightLeg.rotation.x = 0.25 - s * 0.42;
      this.leftShin.rotation.x = 0.25;
      this.rightShin.rotation.x = 0.25;
      this.headGroup.rotation.x = 0.88;
      return;
    }

    this.headGroup.rotation.x = -this.crouchBlend * 0.18;

    // Upright controlled flight pose; no running gait or footstep events.
    if(state==='fly'){
      this.leftLeg.rotation.x=-.12;this.rightLeg.rotation.x=.12;
      this.leftShin.rotation.x=.12;this.rightShin.rotation.x=.12;
      this.leftArm.rotation.x=-.24;this.rightArm.rotation.x=-.24;
      this.leftForearm.rotation.x=-.2;this.rightForearm.rotation.x=-.2;
      return;
    }
    if (state === 'jump' || state === 'fall') {
      this.leftLeg.rotation.x = -0.45;
      this.rightLeg.rotation.x = 0.32;
      this.leftShin.rotation.x = 0.65;
      this.rightShin.rotation.x = 0.4;
      this.leftArm.rotation.x = -0.65;
      this.rightArm.rotation.x = 0.45;
      this.leftForearm.rotation.x = -0.5;
      this.rightForearm.rotation.x = -0.5;
      return;
    }

    const strideAmp = moving
      ? Math.min(0.88, 0.28 + horizontalSpeed * 0.095)
      : 0.0;
    const armAmp = strideAmp * 0.82;

    this.leftLeg.rotation.x = s * strideAmp - this.crouchBlend * 0.55;
    this.rightLeg.rotation.x = -s * strideAmp - this.crouchBlend * 0.55;
    this.leftShin.rotation.x =
      Math.max(0, -c * strideAmp * 0.85) + this.crouchBlend * 1.05;
    this.rightShin.rotation.x =
      Math.max(0, c * strideAmp * 0.85) + this.crouchBlend * 1.05;

    this.leftArm.rotation.x = -s * armAmp;
    this.rightArm.rotation.x = s * armAmp;
    this.leftForearm.rotation.x = moving ? -0.35 - Math.max(0, s) * 0.4 : -0.12;
    this.rightForearm.rotation.x = moving ? -0.35 - Math.max(0, -s) * 0.4 : -0.12;
  }

  dispose(): void {
    this.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => m.dispose());
        } else {
          child.material.dispose();
        }
      }
    });
  }
}
