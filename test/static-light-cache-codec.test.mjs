import test from "node:test";
import assert from "node:assert/strict";
import { decodeStaticLightArrays } from "../assets/js/home-scene/static-light-cache-codec.mjs";
import { packStaticLightSnapshot } from "../bin/coastal_static_light_pack.mjs";

const values = {
  version: 1,
  loungeSolarGeometry: "f".repeat(64),
  transport: [0, 0, 0, -0, 0, -0, Number.MIN_VALUE, -1234.567890123, Math.PI, 0, 0, 0, -0.25, 0.125, -3],
  moments: [0.25, -0, 6, 1, -0, 2 ** -149, -1.5, 0],
};
const unpack = (record) => decodeStaticLightArrays(record, values.transport.length, values.moments.length);

test("v4 writes both probe fields bit-for-bit after serialization, including negative zero", () => {
  const packed = JSON.parse(JSON.stringify(packStaticLightSnapshot(values)));
  const restored = unpack(packed);
  assert.equal(packed.loungeSolarGeometry, values.loungeSolarGeometry);
  assert.equal(packed.version, 4);
  assert.deepEqual(Array.from(restored.transport), values.transport);
  assert.deepEqual(Array.from(restored.moments), values.moments);
  assert.equal(Buffer.from(packed.transport, "base64")[0], 0b10110);
  const onlyZero = packStaticLightSnapshot({ ...values, transport: values.transport.map(() => 0) });
  assert.equal(Buffer.from(onlyZero.transport, "base64").length, 1);
  assert(unpack(onlyZero).transport.every((v) => Object.is(v, 0)));
  assert.throws(() => packStaticLightSnapshot({ ...values, moments: values.moments.map(() => 0.1) }), /changed a lighting value/);
});

test("v4 probing rejects missing words, bad padding, and non-finite shuffled floats", () => {
  const packed = packStaticLightSnapshot(values);
  const mutate = (key, edit) => {
    const b = Buffer.from(packed[key], "base64");
    edit(b);
    return unpack({ ...packed, [key]: b.toString("base64") });
  };
  assert.equal(unpack({ ...packed, transport: packed.transport.slice(4) }), null);
  assert.equal(unpack({ ...packed, moments: packed.moments.slice(0, -4) }), null);
  assert.equal(unpack({ ...packed, transport: "!" + packed.transport.slice(1) }), null);
  assert.equal(
    mutate("transport", (b) => (b[0] |= 0x80)),
    null
  );
  assert.equal(
    mutate("transport", (b) => (b[0] ^= 0b00010)),
    null
  );
  assert.equal(
    mutate("transport", (b) => {
      // Set the high bytes of the first Float64 literal to a quiet NaN.
      b[1 + 6 * 9] = 0xf8;
      b[1 + 7 * 9] = 0x7f;
    }),
    null
  );
  assert.equal(
    mutate("moments", (b) => {
      // The first moment lane contains two values. Turn its first value into +infinity.
      b[5] = 0x80;
      b[7] = 0x7f;
    }),
    null
  );
  assert.equal(unpack({ ...packed, version: 5 }), null);
});

test("v3 moment planes are still readable during a rolling cache update", () => {
  const legacy = { ...packStaticLightSnapshot(values), version: 3, moments: "AAAAAIAAPoAAAQAAAACAAAAAAADAwEC/AAAAAIAAPwA=" };
  assert.deepEqual(Array.from(unpack(legacy).moments), values.moments);
  assert.equal(unpack({ ...legacy, moments: legacy.moments.slice(4) }), null);
});

test("v4 references the two pairs independently and rejects corrupt references", () => {
  const moments = [1, 2, 3, 1, 1, 2, 7, 1, 1, -0, 7, 1, 1, 0, 3, 1];
  const packed = packStaticLightSnapshot({ ...values, moments });
  const restore = (input) => decodeStaticLightArrays(input, values.transport.length, moments.length);
  const bytes = Buffer.from(packed.moments, "base64");
  assert.deepEqual(Array.from(restore(packed).moments), moments);
  assert.equal(bytes[0], 0b0010);
  const second = 1 + 2 + 8 * 3;
  assert.equal(bytes[second], 0b1100);
  for (const [offset, value] of [
    [1, 1],
    [1, 3],
    [second, 0x8c],
    [second + 2, 1],
  ]) {
    const edited = Buffer.from(bytes);
    edited[offset] = value;
    assert.equal(restore({ ...packed, moments: edited.toString("base64") }), null);
  }
  for (const bad of [bytes.subarray(0, -1), Buffer.concat([bytes, Buffer.of(0)])]) {
    assert.equal(restore({ ...packed, moments: bad.toString("base64") }), null);
  }
});

test("v4 retains literals after the 16-bit reference range and survives the legacy base64 path", () => {
  const count = 65539;
  const moments = Float32Array.from({ length: count * 4 }, (_, i) => (i % 4 === 0 ? Math.min(i >> 2, 65536) : i % 4 === 1 ? -0 : 1));
  const packed = packStaticLightSnapshot({ ...values, moments });
  const restore = () => decodeStaticLightArrays(packed, values.transport.length, moments.length);
  assert.deepEqual(restore().moments, moments);
  const native = Object.getOwnPropertyDescriptor(Uint8Array, "fromBase64");
  if (native) {
    try {
      Object.defineProperty(Uint8Array, "fromBase64", { value: undefined, configurable: true });
      assert.deepEqual(restore().moments, moments);
    } finally {
      Object.defineProperty(Uint8Array, "fromBase64", native);
    }
  }
});
