// Pure computer-vision geometry, separated for unit testing.
// Normalize pinch distance by palm width to reduce distance-to-camera sensitivity.
export function pinchRatio(hand, width=640, height=480) {
  if (!hand || hand.length !== 21) return Infinity;
  const distance = (a,b) => Math.hypot((hand[a].x-hand[b].x)*width, (hand[a].y-hand[b].y)*height);
  const palm = distance(5,17);
  return palm > 1e-6 ? distance(4,8)/palm : Infinity;
}
export function pinchState(ratio, wasPinched) {
  // Hysteresis prevents rapid on/off changes near the threshold.
  return Number.isFinite(ratio) && (wasPinched ? ratio < 0.48 : ratio < 0.31);
}
export function mapPoint(tip, margin=0.06) {
  const clamp = n => n < 1e-12 ? 0 : n > 1-1e-12 ? 1 : n;
  return {
    x: clamp((1-tip.x-margin)/(1-2*margin)),
    y: clamp((tip.y-margin)/(1-2*margin))
  };
}
export function smoothPoint(left, right, weight=0.52) {
  if (!left) return {...right};
  return {x:left.x+(right.x-left.x)*weight,y:left.y+(right.y-left.y)*weight};
}
