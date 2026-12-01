import assert from "node:assert/strict";
import { Group, Vector3 } from "three";
import {
  canHeroGroupPose,
  canHeroPose,
  canHeroPosterPose,
} from "../apps/web/lib/can-hero-motion.ts";

const near = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-10);

// Checkpoints from the reference's 4.3-second GSAP timeline, independent of
// model geometry. At t=1 its default power1.out position tween is 75% complete.
const first = canHeroPose(0, 0);
const second = canHeroPose(1, 0);
assert.deepEqual(
  [first.x, first.tilt, second.x, second.tilt],
  [-1.5, -0.5, 1.5, 0.5],
);
assert.ok(canHeroPose(2, 0).y > 4 && canHeroPose(3, 0).y >= 4);
assert.equal(canHeroPose(4, 0).y, -5);
const midway = canHeroPose(0, 1 / 4.3);
near(midway.x, -0.525);
near(midway.y, -0.525);
near(midway.z, -1.5);
near(midway.tilt, 0.1);
near(canHeroGroupPose(1 / 4.3).turn, 1.5 * Math.PI);
near(canHeroGroupPose(1 / 4.3).x, 0);
near(canHeroGroupPose(2 / 4.3).turn, 2 * Math.PI);
assert.ok(canHeroGroupPose(2 / 4.3).x < 0.2);
near(canHeroGroupPose(1).x, 1);

const final = [
  [-0.2, -0.7, -2, 0.3],
  [1, -0.2, -1, 0],
  [-0.3, 0.5, -1, -0.1],
  [0, -0.3, 0.5, 0.3],
  [0.3, 0.5, -0.5, -0.25],
];
final.forEach((expected, index) => {
  const pose = canHeroPose(index, 1);
  [pose.x, pose.y, pose.z, pose.tilt].forEach((value, axis) =>
    near(value, expected[axis]),
  );
});

// Projected fallback centers must agree with the actual nested 3D transforms.
// Sweep in both directions to catch stateful jumps during reverse scrolling.
for (const direction of [1, -1]) {
  for (let step = 0; step <= 100; step++) {
    const progress = direction === 1 ? step / 100 : 1 - step / 100;
    const parent = canHeroGroupPose(progress);
    for (let index = 0; index < 5; index++) {
      const pose = canHeroPose(index, progress, 3.2);
      const fallback = canHeroPosterPose(index, progress, 3.2);
      assert.ok(Object.values(pose).every(Number.isFinite));
      assert.ok(fallback.perspective > 0);
      const group = new Group();
      group.position.x = parent.x;
      group.rotation.y = parent.turn;
      const can = new Group();
      can.position.set(pose.x, pose.y, pose.z);
      can.rotation.z = pose.tilt;
      group.add(can);
      group.updateMatrixWorld(true);
      const center = can.localToWorld(new Vector3(0, pose.floatY, 0));
      near(fallback.x, center.x);
      near(fallback.y, center.y);
      near(fallback.z, center.z);
    }
  }
}
assert.deepEqual(canHeroPose(0, -1), canHeroPose(0, 0));
assert.deepEqual(canHeroPose(0, 2), canHeroPose(0, 1));
console.log(
  "PASS: reference opening, tween checkpoints, full group rotation, final arrangement, reversible poses, fallback projection",
);
