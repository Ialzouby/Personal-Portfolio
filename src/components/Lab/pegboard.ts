import * as THREE from "three";

export function perforatedPanel(columns: number, rows: number, pitch: number) {
  const width = columns * pitch, height = rows * pitch;
  const outline = new THREE.Shape();
  outline.moveTo(-width / 2, -height / 2);
  outline.lineTo(width / 2, -height / 2);
  outline.lineTo(width / 2, height / 2);
  outline.lineTo(-width / 2, height / 2);
  outline.closePath();

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const x = (col + 0.5) * pitch - width / 2;
      const y = (row + 0.5) * pitch - height / 2;
      const bore = new THREE.Path().absarc(x, y, 0.0105, 0, 2 * Math.PI, true);
      outline.holes.push(bore);
    }
  }

  const depth = 0.008, bevel = 0.002;
  return new THREE.ExtrudeGeometry(outline, {
    depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 6,
  }).translate(0, 0, -depth - bevel);
}
