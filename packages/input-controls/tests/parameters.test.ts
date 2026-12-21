import {test} from 'node:test';
import assert from 'node:assert/strict';
import {AngleDrag, linkedRange, resizeParameter, snapParameter, wrapAngle} from '../src/parameter-math';
import {parameterPresets} from '../src/parameter-presets';

test('a linear scale honours zero, decimal steps, negative origins and non-step endpoints', () => {
  assert.equal(snapParameter(-5, 0, 100, 1), 0);
  assert.equal(snapParameter(0, 0, 100, 1), 0);
  assert.equal(snapParameter(2.79, 0.5, 40, 0.5), 3);
  assert.equal(snapParameter(2.25, 0.5, 40, 0.5), 2.5);
  assert.equal(snapParameter(0.3, 0, 1, 0.1), 0.3);
  assert.equal(snapParameter(-0.15, -0.25, 1, 0.1), -0.15);
  assert.equal(snapParameter(101, 2, 100, 5), 97);
});

test('the angle dial crosses the seam both ways without a long reverse spin', () => {
  const drag = new AngleDrag(355, 80);
  const at = (degrees: number) => drag.move(Math.cos(degrees * Math.PI / 180) * 70,
    Math.sin(degrees * Math.PI / 180) * 70);
  assert.equal(at(175), 355);
  assert.equal(at(-175), 5);
  assert.equal(at(179), 359);
  for (let i = 0; i < 360; i++) at(179 + (i + 1) / 4);
  assert.equal(at(269), 89);
  assert.equal(wrapAngle(-1), 359);
  assert.equal(wrapAngle(360), 0);
});

test('a drag across the centre reanchors, even if two samples skip the dead zone', () => {
  const drag = new AngleDrag(30, 90);
  assert.equal(drag.move(80, 0), 30);
  assert.equal(drag.move(-80, 0), 30);
  assert.equal(drag.move(0, -80), 120);
  assert.equal(drag.move(0, 0), 120);
  assert.equal(drag.move(0, 80), 120);
  assert.equal(drag.move(80, 0), 30);
});

test('width and height stay linked to the original proportion through rounding and limits', () => {
  const initial = {width: 320, height: 180, locked: true};
  const ratio = initial.width / initial.height;
  const scale = parameterPresets.size;
  assert.deepEqual(linkedRange('height', ratio, scale), {min: 1, max: 2304});
  assert.deepEqual(linkedRange('width', ratio, scale), {min: 2, max: 4096});
  let resized = initial;
  for (let i = 321; i <= 640; i++) {
    resized = resizeParameter(resized, 'width', i, ratio, scale);
  }
  assert.deepEqual(resized, {width: 640, height: 360, locked: true});
  assert.deepEqual(resizeParameter(resized, 'height', 180, ratio, scale), initial);
  assert.deepEqual(resizeParameter(initial, 'height', 4096, ratio, scale),
    {width: 4096, height: 2304, locked: true});
  assert.deepEqual(resizeParameter({width: 180, height: 320, locked: true}, 'width', 3000, 9 / 16, scale),
    {width: 2304, height: 4096, locked: true});
});

test('unlocking lets either dimension change independently and relocking uses the new proportions', () => {
  const unlocked = {width: 320, height: 180, locked: false};
  const resized = resizeParameter(unlocked, 'width', 240, 16 / 9, parameterPresets.size);
  assert.deepEqual(resized, {width: 240, height: 180, locked: false});
  assert.deepEqual(resizeParameter({...resized, locked: true}, 'height', 300,
    resized.width / resized.height, parameterPresets.size), {width: 400, height: 300, locked: true});
});
