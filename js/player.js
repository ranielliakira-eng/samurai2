// player.js — protótipo melhorado do samurai (Three.js)
// Mesma API do original: createPlayerSystem(scene) -> { mesh, state, setFacing,
// requestAttack, updateMovement, updatePose, updateTimersAndVisuals, reset }
//
// O que muda em relação à versão de formas simples:
//  - Silhueta da referência: cabeça grande, tronco largo trapezoidal,
//    ombreiras (sode) grandes em camadas, saia (kusazuri) aberta em 6 painéis,
//    pernas curtas e grossas, botas com perfil desenhado.
//  - Armadura em 360°: frente, laterais e costas detalhadas (a câmera do
//    jogo vê o personagem de costas e de cima, então as costas importam).
//  - Textura lamelar desenhada por código (canvas): fileiras de placas,
//    filete dourado, rebites e costura em X — aplicada nos painéis.
//  - Formas próprias com ExtrudeGeometry + bevel e tubos afilados ao longo
//    de curvas (chifres kuwagata, bigode da máscara, cordões das costas),
//    em vez de só cilindros/caixas/esferas empilhados.
//  - Painéis com placa de contorno escura atrás, para a leitura de ilustração.
//
// Orientação do modelo: frente = +Z, costas = -Z, esquerda = -X, direita = +X.

import * as THREE from 'https://unpkg.com/three@0.169.0/build/three.module.js';
import { WORLD_BOUNDS } from './world.js';

export const ATTACK_DURATION = 0.28;
export const COMBO_WINDOW_DURATION = 0.65;

// ---------------------------------------------------------------------------
// Textura lamelar desenhada por código
// ---------------------------------------------------------------------------
function makeLamellarCanvas(rows, cols) {
  const W = 512;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#2a0d0d';
  ctx.fillRect(0, 0, W, H);

  const rowH = H / rows;
  const colW = W / cols;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * colW;
      const y = r * rowH;
      const grad = ctx.createLinearGradient(0, y, 0, y + rowH);
      if (r % 2 === 0) {
        grad.addColorStop(0, '#d63a2a');
        grad.addColorStop(0.55, '#b91f1c');
        grad.addColorStop(1, '#8f1218');
      } else {
        grad.addColorStop(0, '#c22a20');
        grad.addColorStop(0.55, '#a11616');
        grad.addColorStop(1, '#7c0f14');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x + 3, y + 3, colW - 6, rowH - 5, 7);
      ctx.fill();

      // Brilho superior da placa
      ctx.fillStyle = 'rgba(255,190,150,0.20)';
      ctx.beginPath();
      ctx.roundRect(x + 6, y + 5, colW - 12, rowH * 0.22, 5);
      ctx.fill();

      // Filete dourado inferior
      ctx.fillStyle = '#e8a41c';
      ctx.fillRect(x + 5, y + rowH - 9, colW - 10, 4);

      // Rebites dourados
      ctx.fillStyle = '#f5c04a';
      for (const fx of [0.22, 0.5, 0.78]) {
        ctx.beginPath();
        ctx.arc(x + colW * fx, y + rowH * 0.34, 5.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Costura em X clara no topo da placa
      ctx.strokeStyle = 'rgba(248,240,220,0.5)';
      ctx.lineWidth = 3;
      const cx = x + colW / 2;
      const cy = y + 11;
      ctx.beginPath();
      ctx.moveTo(cx - 7, cy - 5);
      ctx.lineTo(cx + 7, cy + 5);
      ctx.moveTo(cx + 7, cy - 5);
      ctx.lineTo(cx - 7, cy + 5);
      ctx.stroke();
    }
  }
  return canvas;
}

export function createPlayerSystem(scene) {
  // -------------------------------------------------------------------------
  // Materiais
  // -------------------------------------------------------------------------
  const armorRedMat = new THREE.MeshStandardMaterial({
    color: 0xc9201c, roughness: 0.42, metalness: 0.18, flatShading: true, side: THREE.DoubleSide
  });
  const armorDeepMat = new THREE.MeshStandardMaterial({
    color: 0x7c1216, roughness: 0.5, metalness: 0.15, flatShading: true, side: THREE.DoubleSide
  });
  const armorHighlightMat = new THREE.MeshStandardMaterial({
    color: 0xe04a35, roughness: 0.4, metalness: 0.18, flatShading: true, side: THREE.DoubleSide
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf0a500, roughness: 0.34, metalness: 0.45, flatShading: true
  });
  const goldDarkMat = new THREE.MeshStandardMaterial({
    color: 0xa8681a, roughness: 0.45, metalness: 0.4, flatShading: true
  });
  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xf2f5f8, roughness: 0.3, metalness: 0.35, flatShading: true
  });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xe9eff5, roughness: 0.24, metalness: 0.4, flatShading: true
  });
  const darkClothMat = new THREE.MeshStandardMaterial({
    color: 0x1b1c22, roughness: 0.9, metalness: 0.02
  });
  const hakamaMat = new THREE.MeshStandardMaterial({
    color: 0x23242c, roughness: 0.92, metalness: 0.02
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf2c29b, roughness: 0.7 });
  const whiteSashMat = new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.75 });
  const outlineMat = new THREE.MeshStandardMaterial({
    color: 0x3a1d1d, roughness: 0.9, flatShading: true, side: THREE.DoubleSide
  });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x090b10, roughness: 0.9 });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x2a2126, roughness: 0.85, flatShading: true
  });
  const handleMat = new THREE.MeshStandardMaterial({ color: 0x4a2418, roughness: 0.8 });

  // Texturas lamelares (canvas compartilhado por tipo de painel)
  const torsoCanvas = makeLamellarCanvas(5, 4);
  const skirtCanvas = makeLamellarCanvas(3, 3);
  const sodeCanvas = makeLamellarCanvas(4, 3);
  const shinCanvas = makeLamellarCanvas(3, 2);

  // Material com textura mapeada nas coordenadas do painel extrudado:
  // o ExtrudeGeometry gera UV = (x, y) da forma, então normalizamos por
  // repeat/offset para a textura cobrir exatamente o painel.
  function panelMaterial(canvas, width, height) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.repeat.set(1 / width, 1 / height);
    tex.offset.set(0.5, 0.5);
    return new THREE.MeshStandardMaterial({
      map: tex, roughness: 0.46, metalness: 0.16, flatShading: true
    });
  }

  // Material com textura para placas curvas (cilindro): UV já vem 0..1.
  function curvedMaterial(canvas, repeatX = 1, repeatY = 1) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    return new THREE.MeshStandardMaterial({
      map: tex, roughness: 0.46, metalness: 0.16, flatShading: true, side: THREE.DoubleSide
    });
  }

  // -------------------------------------------------------------------------
  // Ajudantes de forma
  // -------------------------------------------------------------------------

  // Painel extrudado a partir de um contorno 2D (pontos [x, y]), centrado
  // na profundidade, com bevel para não parecer papelão.
  function polygonMesh(points, depth, material, bevel = 0.008) {
    const shape = new THREE.Shape();
    shape.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) shape.lineTo(points[i][0], points[i][1]);
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth, bevelEnabled: bevel > 0, bevelSegments: 2,
      steps: 1, bevelSize: bevel, bevelThickness: bevel, curveSegments: 6
    });
    geometry.translate(0, 0, -depth / 2);
    geometry.computeVertexNormals();
    return new THREE.Mesh(geometry, material);
  }

  // Painel trapezoidal de armadura com contorno escuro atrás e filete
  // dourado embaixo — a peça básica de peitoral, costas, saia e ombreira.
  function armorPanel({ widthTop, widthBottom, height, canvas, depth = 0.045 }) {
    const group = new THREE.Group();
    const wt = widthTop / 2;
    const wb = widthBottom / 2;
    const h = height / 2;

    const outline = polygonMesh([
      [-wt - 0.018, h + 0.014], [wt + 0.018, h + 0.014],
      [wb + 0.022, -h - 0.014], [-wb - 0.022, -h - 0.014]
    ], depth * 0.7, outlineMat, 0.01);
    outline.position.z = -0.016;
    group.add(outline);

    const face = polygonMesh([
      [-wt, h], [wt, h], [wb, -h], [-wb, -h]
    ], depth, panelMaterial(canvas, Math.max(widthTop, widthBottom), height), 0.008);
    group.add(face);

    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(widthBottom * 0.94, 0.02, 0.02), goldTrimMat
    );
    trim.position.set(0, -h + 0.012, depth / 2 + 0.006);
    group.add(trim);
    return group;
  }

  // Placa curva (trecho de cilindro) — para shikoro, gola e faixas.
  // Ângulo 0 = frente (+Z), PI/2 = direita (+X), PI = costas (-Z).
  function curvedPlate(radiusTop, radiusBottom, height, centerAngle, arcLength, material, segments = 24) {
    const geometry = new THREE.CylinderGeometry(
      radiusTop, radiusBottom, height, segments, 1, true,
      centerAngle - arcLength / 2, arcLength
    );
    return new THREE.Mesh(geometry, material);
  }

  // Tubo afilado ao longo de uma curva — chifres, bigode, cordões.
  // (O TubeGeometry do Three tem raio constante; aqui o raio diminui
  // até a ponta, como na referência.)
  function taperedTube(points, radiusStart, radiusEnd, material, tubularSegments = 24, radialSegments = 10) {
    const curve = new THREE.CatmullRomCurve3(points);
    const frames = curve.computeFrenetFrames(tubularSegments, false);
    const positions = [];
    const normals = [];
    const indices = [];
    const point = new THREE.Vector3();
    const normal = new THREE.Vector3();

    for (let i = 0; i <= tubularSegments; i++) {
      const t = i / tubularSegments;
      curve.getPointAt(t, point);
      const radius = radiusStart + (radiusEnd - radiusStart) * t;
      const N = frames.normals[i];
      const B = frames.binormals[i];
      for (let j = 0; j <= radialSegments; j++) {
        const angle = (j / radialSegments) * Math.PI * 2;
        const sin = Math.sin(angle);
        const cos = Math.cos(angle);
        normal.set(
          cos * N.x + sin * B.x,
          cos * N.y + sin * B.y,
          cos * N.z + sin * B.z
        ).normalize();
        positions.push(
          point.x + radius * normal.x,
          point.y + radius * normal.y,
          point.z + radius * normal.z
        );
        normals.push(normal.x, normal.y, normal.z);
      }
    }
    for (let i = 0; i < tubularSegments; i++) {
      for (let j = 0; j < radialSegments; j++) {
        const a = i * (radialSegments + 1) + j;
        const b = a + radialSegments + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setIndex(indices);
    return new THREE.Mesh(geometry, material);
  }

  function rivet(x, y, z, radius = 0.011) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 8, 6), goldTrimMat);
    mesh.position.set(x, y, z);
    return mesh;
  }

  // -------------------------------------------------------------------------
  // Estrutura articulada (mesmos pivôs do original)
  // -------------------------------------------------------------------------
  const playerMesh = new THREE.Group();
  const pelvisGroup = new THREE.Group();
  const upperBodyGroup = new THREE.Group();

  // -------------------------------------------------------------------------
  // Tronco (do): núcleo trapezoidal extrudado + painéis lamelares em volta
  // -------------------------------------------------------------------------
  const torsoCore = polygonMesh([
    [-0.27, 0.36], [0.27, 0.36], [0.355, 0.2], [0.33, -0.18],
    [0.24, -0.3], [-0.24, -0.3], [-0.33, -0.18], [-0.355, 0.2]
  ], 0.34, armorDeepMat, 0.07);
  torsoCore.position.set(0, 0.1, 0);
  upperBodyGroup.add(torsoCore);

  // Peitoral
  const chestPanel = armorPanel({
    widthTop: 0.6, widthBottom: 0.52, height: 0.58, canvas: torsoCanvas, depth: 0.05
  });
  chestPanel.position.set(0, 0.12, 0.215);
  chestPanel.rotation.x = 0.05;
  upperBodyGroup.add(chestPanel);

  // Costas — o que a câmera do jogo mais vê: painel lamelar, cordões
  // brancos em X e brasão dourado.
  const backPanel = armorPanel({
    widthTop: 0.6, widthBottom: 0.52, height: 0.58, canvas: torsoCanvas, depth: 0.05
  });
  backPanel.position.set(0, 0.12, -0.215);
  backPanel.rotation.y = Math.PI;
  backPanel.rotation.x = 0.05;
  upperBodyGroup.add(backPanel);

  // Fitas verticais brancas nas costas (sem X grande, para não parecer
  // duas katanas cruzadas)
  for (const side of [-1, 1]) {
    const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.46, 0.018), whiteSashMat);
    ribbon.position.set(side * 0.14, 0.12, -0.262);
    upperBodyGroup.add(ribbon);
    upperBodyGroup.add(rivet(side * 0.14, 0.32, -0.275, 0.013));
    upperBodyGroup.add(rivet(side * 0.14, -0.08, -0.275, 0.013));
  }
  const backCrest = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.025, 20), goldTrimMat);
  backCrest.rotation.x = Math.PI / 2;
  backCrest.position.set(0, 0.36, -0.255);
  upperBodyGroup.add(backCrest);
  const backCrestInner = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 20), armorRedMat);
  backCrestInner.rotation.x = Math.PI / 2;
  backCrestInner.position.set(0, 0.36, -0.258);
  upperBodyGroup.add(backCrestInner);

  // Laterais do tronco (fecham a armadura em 360°)
  for (const side of [-1, 1]) {
    const sidePanel = armorPanel({
      widthTop: 0.34, widthBottom: 0.3, height: 0.5, canvas: skirtCanvas, depth: 0.04
    });
    sidePanel.position.set(side * 0.345, 0.1, 0);
    sidePanel.rotation.y = side * Math.PI / 2;
    upperBodyGroup.add(sidePanel);
  }

  // Alças sobre os ombros (frente e costas)
  for (const side of [-1, 1]) {
    for (const front of [-1, 1]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.34, 0.028), armorDeepMat);
      strap.position.set(side * 0.23, 0.3, front * 0.245);
      strap.rotation.x = front * -0.1;
      upperBodyGroup.add(strap);
      upperBodyGroup.add(rivet(side * 0.23, 0.42, front * 0.262, 0.014));
    }
    const shoulderStrapTop = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.03, 0.5), armorDeepMat);
    shoulderStrapTop.position.set(side * 0.23, 0.465, 0);
    upperBodyGroup.add(shoulderStrapTop);
  }

  // Gola dourada
  const collar = curvedPlate(0.21, 0.25, 0.09, 0, Math.PI * 2, goldDarkMat, 28);
  collar.position.set(0, 0.45, 0);
  collar.scale.set(1.15, 1, 0.95);
  upperBodyGroup.add(collar);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.16, 14), skinMat);
  neck.position.set(0, 0.5, 0.01);
  upperBodyGroup.add(neck);

  // -------------------------------------------------------------------------
  // Quadril, obi branco com laço e kusazuri em 6 painéis ao redor
  // -------------------------------------------------------------------------
  const hipCore = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.27, 0.24, 20), hakamaMat);
  hipCore.position.set(0, -0.22, 0);
  hipCore.scale.set(1.12, 1, 0.92);
  pelvisGroup.add(hipCore);

  const sashRing = new THREE.Mesh(new THREE.CylinderGeometry(0.345, 0.345, 0.13, 26), whiteSashMat);
  sashRing.position.set(0, -0.16, 0);
  sashRing.scale.set(1.12, 1, 0.92);
  pelvisGroup.add(sashRing);
  const sashEdgeTop = new THREE.Mesh(new THREE.TorusGeometry(0.345, 0.012, 8, 32), goldTrimMat);
  sashEdgeTop.rotation.x = Math.PI / 2;
  sashEdgeTop.position.set(0, -0.098, 0);
  sashEdgeTop.scale.set(1.12, 0.92, 1);
  pelvisGroup.add(sashEdgeTop);
  const sashEdgeBottom = sashEdgeTop.clone();
  sashEdgeBottom.position.y = -0.222;
  pelvisGroup.add(sashEdgeBottom);

  // Laço do obi na frente
  const sashKnot = polygonMesh([
    [-0.075, 0.055], [0.075, 0.055], [0.06, -0.055], [-0.06, -0.055]
  ], 0.07, whiteSashMat, 0.02);
  sashKnot.position.set(0, -0.16, 0.315);
  pelvisGroup.add(sashKnot);
  for (const side of [-1, 1]) {
    const tail = polygonMesh([
      [-0.04, 0.02], [0.04, 0.02], [0.032, -0.16], [0, -0.125], [-0.032, -0.16]
    ], 0.025, whiteSashMat, 0.008);
    tail.position.set(side * 0.075, -0.2, 0.31);
    tail.rotation.z = side * 0.22;
    pelvisGroup.add(tail);
  }

  // Kusazuri: 6 painéis trapezoidais inclinados para fora, ao redor do quadril
  const skirtAngles = [-142, -85, -38, 38, 85, 142];
  for (const deg of skirtAngles) {
    const angle = THREE.MathUtils.degToRad(deg);
    const holder = new THREE.Group();
    holder.position.set(Math.sin(angle) * 0.335, -0.24, Math.cos(angle) * 0.285);
    holder.rotation.y = angle;
    const panel = armorPanel({
      widthTop: 0.3, widthBottom: 0.38, height: 0.32, canvas: skirtCanvas, depth: 0.04
    });
    panel.position.y = -0.14;
    panel.rotation.x = -0.17; // parte de baixo abre para fora
    holder.add(panel);
    pelvisGroup.add(holder);
  }

  // -------------------------------------------------------------------------
  // Bainha (saya) vermelha no lado esquerdo, diagonal para trás.
  // Vazia quando a katana está na mão — sem cabo nem segunda katana.
  // -------------------------------------------------------------------------
  const sheathGroup = new THREE.Group();
  sheathGroup.position.set(-0.34, -0.14, -0.02);
  sheathGroup.rotation.set(1.18, 0.12, -0.42);
  const sheathBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.031, 0.8, 14), armorRedMat
  );
  sheathBody.position.y = -0.36;
  const sheathMouth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 0.055, 14), goldTrimMat
  );
  sheathMouth.position.y = 0.05;
  const sheathTip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.03, 0.07, 14), goldDarkMat
  );
  sheathTip.position.y = -0.77;
  const sageo = taperedTube([
    new THREE.Vector3(0.03, -0.02, 0.03),
    new THREE.Vector3(0.1, -0.16, 0.06),
    new THREE.Vector3(0.06, -0.3, 0.03)
  ], 0.013, 0.013, whiteSashMat, 14, 8);
  sheathGroup.add(sheathBody, sheathMouth, sheathTip, sageo);
  pelvisGroup.add(sheathGroup);

  // -------------------------------------------------------------------------
  // Cabeça, máscara menpo expressiva e kabuto com chifres kuwagata
  // -------------------------------------------------------------------------
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.68, 0.02);

  const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.235, 24, 20), skinMat);
  headSphere.scale.set(0.96, 1.05, 0.98);
  headGroup.add(headSphere);

  // Menpo: máscara angular extrudada, com contorno escuro
  const maskOutline = polygonMesh([
    [-0.185, 0.1], [-0.13, 0.155], [0.13, 0.155], [0.185, 0.1],
    [0.16, -0.1], [0.08, -0.2], [0, -0.225], [-0.08, -0.2], [-0.16, -0.1]
  ], 0.07, outlineMat, 0.014);
  maskOutline.position.set(0, -0.03, 0.145);
  headGroup.add(maskOutline);
  const maskFace = polygonMesh([
    [-0.165, 0.095], [-0.118, 0.138], [0.118, 0.138], [0.165, 0.095],
    [0.142, -0.09], [0.068, -0.18], [0, -0.2], [-0.068, -0.18], [-0.142, -0.09]
  ], 0.07, armorHighlightMat, 0.012);
  maskFace.position.set(0, -0.03, 0.175);
  headGroup.add(maskFace);

  // Nariz da máscara e filete dourado no queixo
  const maskNose = polygonMesh([
    [-0.032, 0.07], [0.032, 0.07], [0.02, -0.045], [-0.02, -0.045]
  ], 0.06, armorRedMat, 0.012);
  maskNose.position.set(0, 0.01, 0.215);
  headGroup.add(maskNose);
  const maskChinTrim = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.022, 0.03), goldTrimMat);
  maskChinTrim.position.set(0, -0.2, 0.21);
  headGroup.add(maskChinTrim);

  // Boca severa, presas douradas e bigode curvo em tubo afilado
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.02, 0.025), blackMat);
  mouth.position.set(0, -0.125, 0.225);
  headGroup.add(mouth);
  for (const side of [-1, 1]) {
    const fang = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.075, 6), goldTrimMat);
    fang.position.set(side * 0.088, -0.15, 0.235);
    fang.rotation.z = Math.PI;
    headGroup.add(fang);

    const mustache = taperedTube([
      new THREE.Vector3(0, -0.085, 0.235),
      new THREE.Vector3(side * 0.06, -0.1, 0.24),
      new THREE.Vector3(side * 0.125, -0.08, 0.225),
      new THREE.Vector3(side * 0.16, -0.035, 0.2)
    ], 0.017, 0.006, outlineMat, 16, 8);
    headGroup.add(mustache);
  }

  // Olhos estreitos e sobrancelhas inclinadas (expressão brava da referência)
  for (const side of [-1, 1]) {
    const eyeWhite = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), whiteSashMat);
    eyeWhite.scale.set(1.85, 0.72, 0.65);
    eyeWhite.position.set(side * 0.082, 0.045, 0.215);
    eyeWhite.rotation.z = side * 0.18;
    headGroup.add(eyeWhite);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), blackMat);
    pupil.position.set(side * 0.082, 0.045, 0.243);
    headGroup.add(pupil);

    const brow = polygonMesh([
      [0, 0], [0.11, 0.026], [0.1, 0.052], [0.012, 0.034]
    ], 0.03, outlineMat, 0.004);
    brow.position.set(side < 0 ? -0.145 : 0.035, 0.078, 0.205);
    if (side > 0) brow.rotation.y = Math.PI;
    headGroup.add(brow);
  }

  // Kabuto: tigela com costelas radiais e faixa dourada
  const kabutoBowl = new THREE.Mesh(
    new THREE.SphereGeometry(0.295, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.56),
    armorRedMat
  );
  kabutoBowl.position.set(0, 0.11, -0.02);
  kabutoBowl.scale.set(1, 0.95, 1.04);
  headGroup.add(kabutoBowl);

  for (const ang of [-0.85, -0.45, 0, 0.45, 0.85]) {
    const rib = new THREE.Mesh(
      new THREE.TorusGeometry(0.292, 0.0085, 6, 22, Math.PI * 0.5), goldDarkMat
    );
    rib.position.set(0, 0.11, -0.02);
    rib.rotation.y = ang;
    rib.scale.set(1, 0.95, 1.04);
    headGroup.add(rib);
  }
  const kabutoBand = curvedPlate(0.3, 0.308, 0.055, 0, Math.PI * 2, goldTrimMat, 30);
  kabutoBand.position.set(0, 0.145, -0.02);
  kabutoBand.scale.set(1, 1, 1.04);
  headGroup.add(kabutoBand);
  const tehenRing = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.015, 8, 18), goldTrimMat);
  tehenRing.rotation.x = Math.PI / 2;
  tehenRing.position.set(0, 0.385, -0.02);
  headGroup.add(tehenRing);

  // Placa frontal dourada do kabuto
  const helmetCrest = polygonMesh([
    [-0.17, 0.03], [-0.12, 0.12], [0, 0.165], [0.12, 0.12], [0.17, 0.03],
    [0.11, -0.02], [0, 0.025], [-0.11, -0.02]
  ], 0.035, goldTrimMat, 0.008);
  helmetCrest.position.set(0, 0.23, 0.235);
  helmetCrest.scale.set(0.82, 0.82, 1);
  helmetCrest.rotation.x = -0.18;
  headGroup.add(helmetCrest);

  // Shikoro: 3 camadas curvas atrás e nas laterais (frente aberta p/ o rosto)
  const shikoroRows = [
    { rTop: 0.295, rBot: 0.33, y: 0.045 },
    { rTop: 0.33, rBot: 0.365, y: -0.04 },
    { rTop: 0.365, rBot: 0.4, y: -0.125 }
  ];
  for (const row of shikoroRows) {
    const plate = curvedPlate(
      row.rTop, row.rBot, 0.095, Math.PI, Math.PI * 1.18,
      curvedMaterial(skirtCanvas, 4, 1), 30
    );
    plate.position.set(0, row.y, -0.02);
    plate.rotation.x = 0.1;
    headGroup.add(plate);
    const edge = curvedPlate(row.rBot + 0.002, row.rBot + 0.004, 0.018, Math.PI, Math.PI * 1.18, goldTrimMat, 30);
    edge.position.set(0, row.y - 0.048, -0.02);
    edge.rotation.x = 0.1;
    headGroup.add(edge);
  }

  // Fukigaeshi: abas laterais viradas para cima, com filete dourado
  for (const side of [-1, 1]) {
    const wing = polygonMesh([
      [-0.02, -0.09], [0.1, -0.06], [0.13, 0.09], [0.03, 0.13], [-0.045, 0.04]
    ], 0.03, armorRedMat, 0.008);
    wing.position.set(side * 0.27, 0.06, 0.13);
    wing.rotation.set(-0.15, side * -0.55, side * -0.18);
    if (side < 0) wing.scale.x = -1;
    headGroup.add(wing);
    headGroup.add(rivet(side * 0.3, 0.1, 0.17, 0.013));
  }

  // Kuwagata: chifres prateados em curva contínua afilada
  for (const side of [-1, 1]) {
    const horn = taperedTube([
      new THREE.Vector3(side * 0.095, 0.15, 0.24),
      new THREE.Vector3(side * 0.195, 0.27, 0.235),
      new THREE.Vector3(side * 0.255, 0.42, 0.215),
      new THREE.Vector3(side * 0.225, 0.55, 0.19),
      new THREE.Vector3(side * 0.125, 0.62, 0.17)
    ], 0.046, 0.007, silverMat, 28, 10);
    headGroup.add(horn);
    const hornBase = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.05, 14), goldTrimMat);
    hornBase.position.set(side * 0.095, 0.145, 0.24);
    hornBase.rotation.x = 0.35;
    headGroup.add(hornBase);
  }
  const centerCrest = new THREE.Mesh(new THREE.SphereGeometry(0.042, 14, 12), goldTrimMat);
  centerCrest.position.set(0, 0.26, 0.24);
  centerCrest.scale.set(1, 1, 0.6);
  headGroup.add(centerCrest);

  upperBodyGroup.add(headGroup);

  // -------------------------------------------------------------------------
  // Braços com sode grandes em camadas (painel frontal + painel lateral,
  // para a ombreira ler bem de frente, de lado e de costas)
  // -------------------------------------------------------------------------
  function createSamuraiArm(sideSign) {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(sideSign * 0.39, 0.37, 0);

    const shoulderBall = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), armorDeepMat);
    shoulderPivot.add(shoulderBall);

    // Sode principal, angulado entre frente e lateral
    const sodeMain = armorPanel({
      widthTop: 0.3, widthBottom: 0.36, height: 0.44, canvas: sodeCanvas, depth: 0.045
    });
    sodeMain.position.set(sideSign * 0.14, -0.13, 0.07);
    sodeMain.rotation.set(-0.06, sideSign * 0.38, sideSign * -0.1);
    shoulderPivot.add(sodeMain);

    // Sode lateral/traseiro, fechando a volta do braço
    const sodeSide = armorPanel({
      widthTop: 0.26, widthBottom: 0.32, height: 0.42, canvas: sodeCanvas, depth: 0.04
    });
    sodeSide.position.set(sideSign * 0.13, -0.13, -0.09);
    sodeSide.rotation.set(-0.06, sideSign * 1.35, sideSign * -0.1);
    shoulderPivot.add(sodeSide);

    // Tampa superior da sode
    const sodeCap = polygonMesh([
      [-0.15, 0.03], [-0.09, 0.085], [0.09, 0.085], [0.15, 0.03], [0.11, -0.03], [-0.11, -0.03]
    ], 0.24, armorRedMat, 0.02);
    sodeCap.position.set(sideSign * 0.12, 0.07, -0.01);
    sodeCap.rotation.x = -0.14;
    sodeCap.rotation.y = sideSign * 0.5;
    shoulderPivot.add(sodeCap);
    shoulderPivot.add(rivet(sideSign * 0.16, 0.13, 0.1, 0.014));

    // Braço superior (tecido escuro) e antebraço couraçado (kote)
    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.092, 0.13, 6, 12), darkClothMat);
    upperArm.position.set(0, -0.13, 0);
    shoulderPivot.add(upperArm);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.26, 0);
    const elbowBall = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), armorDeepMat);
    elbowPivot.add(elbowBall);

    const forearm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.102, 0.082, 0.25, 16),
      curvedMaterial(shinCanvas, 2, 1)
    );
    forearm.position.set(0, -0.125, 0);
    elbowPivot.add(forearm);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.016, 8, 18), goldTrimMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, -0.235, 0);
    elbowPivot.add(cuff);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.074, 14, 12), skinMat);
    hand.position.set(0, -0.285, 0.01);
    hand.scale.set(0.9, 1.08, 0.95);
    elbowPivot.add(hand);
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.045, 4, 8), skinMat);
    thumb.position.set(sideSign * -0.055, -0.27, 0.055);
    thumb.rotation.set(0.7, 0, sideSign * 0.7);
    elbowPivot.add(thumb);

    shoulderPivot.add(elbowPivot);
    return { shoulderPivot, elbowPivot };
  }

  const leftArm = createSamuraiArm(-1);
  const rightArm = createSamuraiArm(1);
  upperBodyGroup.add(leftArm.shoulderPivot, rightArm.shoulderPivot);

  // -------------------------------------------------------------------------
  // Pernas curtas e grossas: hakama, greva (suneate) e bota com perfil
  // -------------------------------------------------------------------------
  function createSamuraiLeg(sideSign) {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(sideSign * 0.19, -0.24, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.135, 0.32, 16), hakamaMat);
    thigh.position.set(0, -0.15, 0);
    thigh.scale.set(1, 1, 0.9);
    hipPivot.add(thigh);

    // Proteção frontal da coxa
    const thighGuard = armorPanel({
      widthTop: 0.2, widthBottom: 0.17, height: 0.24, canvas: shinCanvas, depth: 0.035
    });
    thighGuard.position.set(0, -0.14, 0.135);
    thighGuard.rotation.x = 0.08;
    hipPivot.add(thighGuard);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.29, 0);
    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 12), armorRedMat);
    kneeCap.position.set(0, 0, 0.045);
    kneeCap.scale.set(1, 0.95, 0.8);
    kneePivot.add(kneeCap);
    const kneeGold = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), goldTrimMat);
    kneeGold.position.set(0, 0, 0.115);
    kneePivot.add(kneeGold);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.092, 0.27, 16), hakamaMat);
    shin.position.set(0, -0.135, 0);
    kneePivot.add(shin);
    const suneate = armorPanel({
      widthTop: 0.19, widthBottom: 0.155, height: 0.27, canvas: shinCanvas, depth: 0.035
    });
    suneate.position.set(0, -0.135, 0.085);
    kneePivot.add(suneate);

    // Bota: perfil lateral desenhado (calcanhar, peito do pé e biqueira)
    const bootProfile = polygonMesh([
      [-0.095, 0.035], [-0.1, -0.085], [0.15, -0.085], [0.195, -0.04],
      [0.13, -0.012], [0.045, 0.005], [0.02, 0.05], [-0.055, 0.05]
    ], 0.125, bootMat, 0.018);
    // Forma desenhada com X = frente; gira para X virar +Z (frente do modelo)
    bootProfile.rotation.y = -Math.PI / 2;
    bootProfile.position.set(0, -0.255, 0.01);
    kneePivot.add(bootProfile);
    const bootStrap = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.026, 0.05), goldDarkMat);
    bootStrap.position.set(0, -0.245, 0.075);
    kneePivot.add(bootStrap);

    hipPivot.add(kneePivot);
    return { hipPivot, kneePivot };
  }

  const leftLeg = createSamuraiLeg(-1);
  const rightLeg = createSamuraiLeg(1);
  pelvisGroup.add(leftLeg.hipPivot, rightLeg.hipPivot);

  // -------------------------------------------------------------------------
  // Katana curva da referência, na mão direita (lâmina ao longo de +Z)
  // -------------------------------------------------------------------------
  const swordPivot = new THREE.Group();
  swordPivot.position.set(0, -0.285, 0.02);

  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.27, 12), handleMat);
  hilt.rotation.x = Math.PI / 2;
  hilt.position.set(0, 0, -0.09);
  swordPivot.add(hilt);
  for (const zOff of [-0.19, -0.13, -0.07, -0.01]) {
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.009, 6, 14), armorRedMat);
    wrap.position.set(0, 0, zOff);
    swordPivot.add(wrap);
  }
  const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.035, 12), goldTrimMat);
  pommel.rotation.x = Math.PI / 2;
  pommel.position.set(0, 0, -0.235);
  swordPivot.add(pommel);
  const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.024, 20), goldTrimMat);
  tsuba.rotation.x = Math.PI / 2;
  tsuba.position.set(0, 0, 0.055);
  swordPivot.add(tsuba);

  // Lâmina: contorno curvo desenhado, extrudado fino
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.027, 0);
  bladeShape.lineTo(0.027, 0);
  bladeShape.quadraticCurveTo(0.04, 0.5, 0.026, 0.95);
  bladeShape.quadraticCurveTo(0.02, 1.18, 0.0, 1.32);
  bladeShape.lineTo(-0.02, 1.29);
  bladeShape.quadraticCurveTo(-0.008, 0.8, -0.027, 0);
  const bladeGeometry = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.013, bevelEnabled: true, bevelSegments: 1,
    bevelSize: 0.003, bevelThickness: 0.003, curveSegments: 12
  });
  bladeGeometry.translate(0, 0, -0.0065);
  bladeGeometry.rotateX(Math.PI / 2); // comprimento da forma (Y) vira +Z
  bladeGeometry.rotateZ(Math.PI / 2); // largura da lâmina fica na vertical
  const blade = new THREE.Mesh(bladeGeometry, bladeMat);
  blade.position.set(0, 0.005, 0.07);
  swordPivot.add(blade);

  // Rastro do golpe (mesmo efeito do original)
  const slashTrailMat = new THREE.MeshBasicMaterial({
    color: 0xe2e8f0, transparent: true, opacity: 0, side: THREE.DoubleSide
  });
  const slashTrail = new THREE.Mesh(
    new THREE.RingGeometry(0.76, 1.44, 24, 1, -0.74, 1.48), slashTrailMat
  );
  slashTrail.rotation.y = Math.PI / 2;
  slashTrail.position.set(0, 0.01, 0.12);
  swordPivot.add(slashTrail);

  rightArm.elbowPivot.add(swordPivot);

  // Monta a hierarquia e liga sombras em tudo
  pelvisGroup.add(upperBodyGroup);
  playerMesh.add(pelvisGroup);
  playerMesh.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = false;
    }
  });
  slashTrail.castShadow = false;
  scene.add(playerMesh);

  // -------------------------------------------------------------------------
  // Estado e animação (mesma lógica do original, poses ajustadas às
  // proporções novas: pernas afastadas, braços longe do tronco)
  // -------------------------------------------------------------------------
  const state = {
    hp: 100,
    facingX: 0,
    facingZ: 1,
    vy: 0,
    grounded: true,
    attackTime: 0,
    comboStep: 0,
    comboWindowTimer: 0,
    comboQueued: false,
    attackHitApplied: false,
    invuln: 0
  };

  let walkPhase = 0;

  function normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function setFacing(vx, vz, dt = 0.016) {
    const len = Math.hypot(vx, vz);
    if (len < 0.05) return;
    state.facingX = vx / len;
    state.facingZ = vz / len;
    const targetYaw = Math.atan2(state.facingX, state.facingZ);
    const diff = normalizeAngle(targetYaw - playerMesh.rotation.y);
    const turnRate = Math.min(1, dt * 16);
    playerMesh.rotation.y = normalizeAngle(playerMesh.rotation.y + diff * turnRate);
  }

  function startComboAttack(step) {
    state.comboStep = step;
    state.attackTime = ATTACK_DURATION;
    state.comboWindowTimer = COMBO_WINDOW_DURATION;
    state.comboQueued = false;
    state.attackHitApplied = false;
  }

  function requestAttack() {
    if (state.attackTime <= 0) {
      const nextStep = state.comboWindowTimer > 0 && state.comboStep < 3
        ? state.comboStep + 1
        : 1;
      startComboAttack(nextStep);
    } else if (state.comboStep < 3) {
      state.comboQueued = true;
    }
  }

  function updateMovement(dt, dirX, dirZ, moveSpeedX, moveSpeedZ, floorY) {
    const isMoving = Math.hypot(dirX, dirZ) > 0.12;
    if (isMoving) setFacing(dirX, dirZ, dt);

    playerMesh.position.x = THREE.MathUtils.clamp(
      playerMesh.position.x + dirX * moveSpeedX * dt,
      WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX
    );
    playerMesh.position.z = THREE.MathUtils.clamp(
      playerMesh.position.z + dirZ * moveSpeedZ * dt,
      WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ
    );

    if (!state.grounded) {
      state.vy -= 24 * dt;
      playerMesh.position.y += state.vy * dt;
      if (playerMesh.position.y <= floorY) {
        playerMesh.position.y = floorY;
        state.vy = 0;
        state.grounded = true;
      }
    } else if (playerMesh.position.y !== floorY && state.hp > 0) {
      playerMesh.position.y = floorY;
    }
    return isMoving;
  }

  function updatePose(dt, isMoving, isMounted) {
    const isAttacking = state.attackTime > 0;
    const progress = isAttacking ? 1 - Math.max(0, state.attackTime / ATTACK_DURATION) : 0;

    if (isAttacking) {
      slashTrailMat.opacity = Math.sin(progress * Math.PI) * (state.comboStep === 3 ? 0.72 : 0.48);
      slashTrailMat.color.setHex(state.comboStep === 3 ? 0xfef08a : 0xf1f5f9);
    } else {
      slashTrailMat.opacity = 0;
    }

    // Pernas afastadas, como na pose da referência
    leftLeg.hipPivot.rotation.z = 0.13;
    rightLeg.hipPivot.rotation.z = -0.13;

    if (isMounted) {
      pelvisGroup.position.y = 0.02;
      leftLeg.hipPivot.rotation.x = -0.36;
      leftLeg.kneePivot.rotation.x = 0.58;
      rightLeg.hipPivot.rotation.x = -0.36;
      rightLeg.kneePivot.rotation.x = 0.58;
    } else if (!state.grounded) {
      pelvisGroup.position.y = 0.05;
      leftLeg.hipPivot.rotation.x = 0.45;
      leftLeg.kneePivot.rotation.x = 0.55;
      rightLeg.hipPivot.rotation.x = -0.35;
      rightLeg.kneePivot.rotation.x = 0.35;
    } else if (isMoving) {
      walkPhase += dt * 9.0;
      const step = Math.sin(walkPhase);
      pelvisGroup.position.y = -0.055 + Math.abs(step) * 0.032;
      leftLeg.hipPivot.rotation.x = -step * 0.42;
      leftLeg.kneePivot.rotation.x = 0.28 + Math.max(0, step) * 0.42;
      rightLeg.hipPivot.rotation.x = step * 0.42;
      rightLeg.kneePivot.rotation.x = 0.28 + Math.max(0, -step) * 0.42;
    } else {
      pelvisGroup.position.y = -0.065 + Math.sin(performance.now() * 0.0035) * 0.02;
      leftLeg.hipPivot.rotation.x = 0.24;
      leftLeg.kneePivot.rotation.x = 0.26;
      rightLeg.hipPivot.rotation.x = -0.26;
      rightLeg.kneePivot.rotation.x = 0.28;
    }

    if (!isAttacking) {
      const walkSwing = isMoving && !isMounted ? Math.sin(walkPhase) : 0;
      const idleBreath = !isMoving ? Math.sin(performance.now() * 0.0035) * 0.025 : 0;

      upperBodyGroup.rotation.y = isMoving ? walkSwing * 0.1 : 0.1;
      upperBodyGroup.rotation.x = isMoving ? -0.04 : -0.02;
      headGroup.rotation.y = -upperBodyGroup.rotation.y * 0.5;

      leftArm.shoulderPivot.rotation.x = walkSwing * 0.36 - 0.14 + idleBreath;
      leftArm.shoulderPivot.rotation.z = -0.17;
      leftArm.elbowPivot.rotation.x = -0.5 - Math.max(0, -walkSwing) * 0.22;
      leftArm.elbowPivot.rotation.z = 0.06;

      const mountArmX = isMounted ? -0.35 : -0.3;
      rightArm.shoulderPivot.rotation.x = mountArmX - walkSwing * 0.3 + idleBreath;
      rightArm.shoulderPivot.rotation.z = 0.17;
      rightArm.elbowPivot.rotation.x = isMounted ? -0.58 : -0.4;
      rightArm.elbowPivot.rotation.z = -0.06;

      swordPivot.rotation.set(0.85, -0.15, 0.12);
      slashTrail.rotation.set(0, Math.PI / 2, 0);
      return;
    }

    if (state.comboStep === 1) {
      slashTrail.rotation.set(0, Math.PI / 2, 0);
      upperBodyGroup.rotation.y = -0.08 + progress * 0.16;
      upperBodyGroup.rotation.x = -0.14 * Math.sin(progress * Math.PI);
      headGroup.rotation.y = 0;

      rightArm.shoulderPivot.rotation.x = -1.52 + progress * 1.26;
      rightArm.shoulderPivot.rotation.z = 0.1;
      rightArm.elbowPivot.rotation.x = -0.22;

      leftArm.shoulderPivot.rotation.x = -1.05 + progress * 0.85;
      leftArm.shoulderPivot.rotation.z = -0.14;
      leftArm.elbowPivot.rotation.x = -0.25;

      swordPivot.rotation.set(-0.38 + progress * 0.58, 0, 0);
    } else if (state.comboStep === 2) {
      slashTrail.rotation.set(Math.PI / 2, Math.PI / 2, 0);
      upperBodyGroup.rotation.y = -0.55 + progress * 1.15;
      upperBodyGroup.rotation.x = -0.04;
      headGroup.rotation.y = 0;

      rightArm.shoulderPivot.rotation.x = -0.75;
      rightArm.shoulderPivot.rotation.z = 0.3;
      rightArm.elbowPivot.rotation.x = -0.12;

      leftArm.shoulderPivot.rotation.x = -0.28;
      leftArm.shoulderPivot.rotation.z = -0.14;
      leftArm.elbowPivot.rotation.x = -0.25;

      swordPivot.rotation.set(0.08, -1.1 + progress * 2.2, 0);
    } else {
      slashTrail.rotation.set(0, 0, 0);
      const thrust = Math.sin(progress * Math.PI);
      upperBodyGroup.rotation.y = 0.05 * thrust;
      upperBodyGroup.rotation.x = -0.14 * thrust;
      headGroup.rotation.y = 0;

      rightArm.shoulderPivot.rotation.x = -0.68 - 0.38 * thrust;
      rightArm.shoulderPivot.rotation.z = 0.05;
      rightArm.elbowPivot.rotation.x = -0.05;

      leftArm.shoulderPivot.rotation.x = -0.28 - 0.16 * thrust;
      leftArm.shoulderPivot.rotation.z = -0.14;
      leftArm.elbowPivot.rotation.x = -0.18;

      swordPivot.rotation.set(0.16 * thrust, 0, 0);
    }
  }

  function updateTimersAndVisuals(dt, gameOver) {
    if (state.invuln > 0) state.invuln = Math.max(0, state.invuln - dt);
    armorRedMat.color.setHex(state.invuln > 0 ? 0xfca5a5 : 0xc9201c);

    if (gameOver) {
      playerMesh.scale.set(1, 1, 1);
      slashTrailMat.opacity = 0;
      swordPivot.rotation.set(0.85, -0.15, 0.12);
      return;
    }

    playerMesh.scale.set(1, 1, 1);

    if (state.attackTime > 0) {
      state.attackTime = Math.max(0, state.attackTime - dt);
      if (state.attackTime === 0 && state.comboQueued && state.comboStep < 3) {
        startComboAttack(state.comboStep + 1);
      }
    } else if (state.comboWindowTimer > 0) {
      state.comboWindowTimer = Math.max(0, state.comboWindowTimer - dt);
      if (state.comboWindowTimer === 0) state.comboStep = 0;
    }
  }

  function reset() {
    state.hp = 100;
    state.facingX = 0;
    state.facingZ = 1;
    state.vy = 0;
    state.grounded = true;
    state.attackTime = 0;
    state.comboStep = 0;
    state.comboWindowTimer = 0;
    state.comboQueued = false;
    state.attackHitApplied = false;
    state.invuln = 0;
    walkPhase = 0;

    playerMesh.position.set(0, 0.9, 0);
    playerMesh.rotation.set(0, 0, 0);
    playerMesh.scale.set(1, 1, 1);
    pelvisGroup.position.set(0, 0, 0);
    upperBodyGroup.rotation.set(0, 0, 0);
    headGroup.rotation.set(0, 0, 0);
    swordPivot.rotation.set(0.85, -0.15, 0.12);
    slashTrailMat.opacity = 0;
  }

  return {
    mesh: playerMesh,
    state,
    setFacing,
    requestAttack,
    updateMovement,
    updatePose,
    updateTimersAndVisuals,
    reset
  };
}
