import * as THREE from "three";

function roundedOutline(path: THREE.Path, width: number, height: number, radius: number, y = 0) {
  const left = -width / 2, right = width / 2, bottom = y - height / 2, top = y + height / 2;
  path.moveTo(left + radius, bottom);
  path.lineTo(right - radius, bottom);
  path.quadraticCurveTo(right, bottom, right, bottom + radius);
  path.lineTo(right, top - radius);
  path.quadraticCurveTo(right, top, right - radius, top);
  path.lineTo(left + radius, top);
  path.quadraticCurveTo(left, top, left, top - radius);
  path.lineTo(left, bottom + radius);
  path.quadraticCurveTo(left, bottom, left + radius, bottom);
  path.closePath();
}

export function badgeSleeve(width: number, height: number, slotY: number) {
  const sleeve = new THREE.Shape(), slot = new THREE.Path();
  roundedOutline(sleeve, width, height, 0.009);
  roundedOutline(slot, 0.028, 0.006, 0.003, slotY);
  sleeve.holes.push(slot);
  const rim = new THREE.Shape(), inside = new THREE.Path();
  roundedOutline(rim, width - 0.003, height - 0.003, 0.0075);
  roundedOutline(inside, width - 0.006, height - 0.006, 0.006);
  rim.holes.push(inside);
  return {
    back: new THREE.ExtrudeGeometry(sleeve, { depth: 0.0015, bevelEnabled: false, curveSegments: 6 }),
    front: new THREE.ShapeGeometry(sleeve, 6),
    seal: new THREE.ShapeGeometry(rim, 6),
  };
}

export function lanyardRibbon(points: THREE.Vector3[], width: number, twist: number) {
  const curve = new THREE.CatmullRomCurve3(points);
  const steps = 28, thickness = 0.0013;
  const positions: number[] = [], uv: number[] = [], indices: number[] = [];
  const front = new THREE.Vector3(0, 0, 1);
  const samples = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const center = curve.getPointAt(t), tangent = curve.getTangentAt(t);
    const across = new THREE.Vector3().crossVectors(front, tangent).normalize();
    across.applyAxisAngle(tangent, twist * Math.sin(Math.PI * t) + 0.23 * Math.sin(2 * Math.PI * t));
    const normal = new THREE.Vector3().crossVectors(tangent, across).normalize();
    return { center, across, normal };
  });

  const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
  for (let face = 0; face < 4; face++) {
    const start = positions.length / 3;
    for (const [i, { center, across, normal }] of samples.entries()) {
      for (const edge of [0, 1]) {
        const [x, z] = corners[(face + edge) % corners.length];
        const point = center.clone().addScaledVector(across, x * width / 2).addScaledVector(normal, z * thickness / 2);
        positions.push(point.x, point.y, point.z);
        uv.push(edge, 1 - i / steps);
      }
      if (i < steps) {
        const a = start + 2 * i;
        indices.push(a, a + 2, a + 3, a, a + 3, a + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
