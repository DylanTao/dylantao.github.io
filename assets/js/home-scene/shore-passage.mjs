// The beach lift opens onto a short, L-shaped cut. In Walk's x,z frame
// the gallery runs towards -z, then the two steps run towards +x.
// See WALK and LOWER_ROUTE in bin/coastal_embedded_lift_cut.py.
export function createShorePassage(plan) {
  const beach = plan?.stops?.beach;
  if (beach?.axis !== "z" || beach.side !== -1 || !beach.pad) return null;
  const { min, max } = beach.pad;
  const axis = plan.center[0];
  const end = axis + 2.36; // Last tread and its step onto the sand.
  let direction = 0,
    extent = 0,
    bearing = null;

  return function shoreCaption(pose) {
    if (!pose?.active || pose.wet || pose.waterStatus) {
      direction = 0;
      return null;
    }
    const [x, y, z] = pose.position;
    const toBend = z - min[1];
    const onFloor = y <= beach.height + 0.1 && y >= beach.height - 0.34;
    if (!onFloor || x < min[0] || x > end || z > max[1] || toBend < -0.6 || (x > max[0] && toBend > 0.6)) {
      direction = 0;
      return null;
    }
    if (!pose.grounded) return null;

    // Keep the destination when someone looks around. A real change of
    // travel, even halfway down the passage, switches the way back.
    const fromBend = x - axis;
    const progress = fromBend > toBend ? Math.max(0, fromBend) : -Math.max(0, toBend);
    if (!direction || direction * (progress - extent) < -0.32) {
      direction = direction ? -direction : progress > 0 ? -1 : 1;
      extent = progress;
      bearing = null;
    }
    if (direction * (progress - extent) > 0) extent = progress;
    const outbound = direction > 0;
    const beforeTurn = direction * progress < -0.34;
    const yaw = outbound ? (beforeTurn ? Math.PI : Math.PI / 2) : beforeTurn ? -Math.PI / 2 : 0;
    // Leave a dead band around the diagonal so small pointer movements
    // don't keep changing the live status while turning.
    const delta = pose.yaw - yaw;
    if (bearing === null || Math.cos(delta - bearing) < Math.cos((50 * Math.PI) / 180)) {
      const front = Math.cos(delta);
      bearing = front > Math.SQRT1_2 ? 0 : front < -Math.SQRT1_2 ? Math.PI : (Math.sign(Math.sin(delta)) * Math.PI) / 2;
    }
    if (bearing === Math.PI / 2) return outbound ? "Beach to your right" : "Lift to your right";
    if (bearing === -Math.PI / 2) return outbound ? "Beach to your left" : "Lift to your left";
    if (bearing === Math.PI) return outbound ? "Beach behind you" : "Lift behind you";
    if (beforeTurn) return outbound ? "Beach past the bend" : "Lift past the bend";
    return outbound ? "Beach ahead" : "Lift ahead";
  };
}
