// Motion reports distances in CSS pixels and velocities in pixels per second.
export function swipeDirection({ offset, velocity }, width) {
  const distance = Math.abs(offset.x);
  if (distance < 20 || distance <= Math.abs(offset.y)) return 0;

  const threshold = Math.min(110, width * 0.22);
  const flick = Math.sign(offset.x) * velocity.x >= 650;
  return distance >= threshold || flick ? Math.sign(offset.x) : 0;
}
