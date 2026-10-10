// Orelhão: a cabine telefônica-ovo que todo brasileiro reconhece.
// Pode carregar uma "pichação" com mensagem (textura de canvas).
import * as THREE from 'three';

function scribbleTexture(lines, seed = 1) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);

  // camada de rabiscos antigos: telefones, nomes, adesivos de "disk"
  const old = ['(86) 9 9431-22', 'DISK ÁGUA', 'JESUS TE AMA', 'LU + DIEGO', 'FRETE 24H', 'B-R-O BRÓ', 'VOLTA PRA CASA', 'PI É MEU', '3222-0'];
  ctx.globalAlpha = 0.55;
  for (let i = 0; i < 16; i++) {
    ctx.save();
    ctx.translate(rnd() * 512, rnd() * 512);
    ctx.rotate((rnd() - 0.5) * 0.6);
    ctx.fillStyle = ['#1a1a1a', '#2a3a8a', '#6a1a1a', '#222'][Math.floor(rnd() * 4)];
    ctx.font = `${14 + rnd() * 18}px "Comic Sans MS", "Marker Felt", cursive`;
    ctx.fillText(old[Math.floor(rnd() * old.length)], -60, 0);
    ctx.restore();
  }
  // adesivo retangular desbotado
  ctx.globalAlpha = 0.6;
  ctx.fillStyle = '#e8e0c0';
  ctx.fillRect(330, 380, 140, 70);
  ctx.fillStyle = '#a02020';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('COMPRO', 345, 410);
  ctx.fillText('OURO', 360, 438);

  // mensagem principal em spray
  if (lines && lines.length) {
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = '#c4161c';
    ctx.strokeStyle = 'rgba(196,22,28,0.35)';
    ctx.lineWidth = 6;
    let y = 120;
    for (const line of lines) {
      ctx.save();
      ctx.translate(50 + rnd() * 20, y);
      ctx.rotate((rnd() - 0.5) * 0.12);
      ctx.font = `bold ${line.length > 10 ? 50 : 66}px Impact, "Arial Black", sans-serif`;
      ctx.strokeText(line, 0, 0);
      ctx.fillText(line, 0, 0);
      // escorrido do spray
      for (let k = 0; k < 5; k++) {
        const dx = rnd() * line.length * 26;
        ctx.fillRect(dx, 4, 3, 10 + rnd() * 40);
      }
      ctx.restore();
      y += line.length > 10 ? 70 : 84;
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/**
 * Cria um orelhão. Retorna { group, collider, interactable? }
 * opts: { x, y, z, ry, color, message: string[] | null, id, title }
 */
export function createOrelhao(opts) {
  const { x, y, z, ry = 0, color = 0xe2782c, message = null } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;

  const shellMat = new THREE.MeshStandardMaterial({ color, roughness: 0.55, side: THREE.DoubleSide });
  const metal = new THREE.MeshStandardMaterial({ color: 0x8a8a86, roughness: 0.5, metalness: 0.6 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.7 });

  // poste
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.25, 8), metal);
  post.position.set(0, 1.12, -0.42);
  g.add(post);

  // casca em forma de ovo, aberta na frente (+Z)
  const shellGeo = new THREE.SphereGeometry(0.62, 28, 20, Math.PI * 0.18, Math.PI * 1.64, 0, Math.PI * 0.62);
  const shell = new THREE.Mesh(shellGeo, shellMat);
  shell.scale.set(1, 1.35, 1);
  shell.rotation.y = Math.PI / 2; // abertura voltada para +Z
  shell.position.set(0, 1.45, -0.05);
  g.add(shell);

  // aparelho
  const phone = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.12), new THREE.MeshStandardMaterial({ color: 0xb8b4a8, roughness: 0.6 }));
  phone.position.set(0, 1.45, -0.5);
  g.add(phone);
  const handset = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.18, 4, 8), dark);
  handset.position.set(-0.08, 1.5, -0.43);
  g.add(handset);
  // fone pendurado pelo fio, balançando (detalhe de abandono)
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.6, 4), dark);
  cord.position.set(0.05, 1.12, -0.42);
  g.add(cord);
  const hanging = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.16, 4, 8), dark);
  hanging.position.set(0.05, 0.8, -0.4);
  g.add(hanging);
  g.userData.hanging = hanging;

  // pichação na face externa
  if (message !== undefined) {
    const tex = scribbleTexture(message, opts.seed || 7);
    const decal = new THREE.Mesh(
      new THREE.SphereGeometry(0.625, 24, 16, Math.PI * 0.55, Math.PI * 0.9, Math.PI * 0.12, Math.PI * 0.45),
      new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
    );
    decal.scale.copy(shell.scale);
    decal.rotation.y = shell.rotation.y; // face traseira (-Z)
    decal.position.copy(shell.position);
    g.add(decal);
  }

  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  const collider = { minX: x - 0.5, maxX: x + 0.5, minZ: z - 0.5, maxZ: z + 0.5, minY: y, maxY: y + 2.3 };
  return { group: g, collider };
}
