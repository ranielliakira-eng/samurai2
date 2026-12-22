import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Modelos repetidos e parados (arvores, muros, plantas de arroz): em vez de
// centenas de clones desenhados um a um, um InstancedMesh por modelo.
// Mesmas posicoes/escalas/giros, visual identico, muito menos trabalho pro celular.
function adicionarInstancias(scene, modelo, colocacoes) {
  modelo.updateMatrixWorld(true);
  const meshes = [];
  modelo.traverse((o) => { if (o.isMesh) meshes.push(o); });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const v = new THREE.Vector3(), s = new THREE.Vector3();
  for (const mesh of meshes) {
    const inst = new THREE.InstancedMesh(mesh.geometry, mesh.material, colocacoes.length);
    colocacoes.forEach((c, i) => {
      e.set(0, c.rotY || 0, 0); q.setFromEuler(e);
      v.set(c.x, c.y || 0, c.z);
      const esc = c.escala ?? 1; s.set(esc, esc, esc);
      m.compose(v, q, s); m.multiply(mesh.matrixWorld);
      inst.setMatrixAt(i, m);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false; // instancias espalhadas pelo mapa inteiro
    scene.add(inst);
  }
}

export const WORLD_BOUNDS = {
  minX: -54, // pode entrar ate a beira do mar
  maxX: 56,
  minZ: -215,
  maxZ: 10
};

export const ALLEY_SPAWNS = [
  { x: 12.8, z: -2.65 },
  { x: 18.3, z: -2.65 },
  { x: 23.8, z: -2.65 },
  { x: 29.5, z: -2.65 },
  { x: 35.2, z: -2.65 }
];

export const ROOF_SPAWNS = [
  { x: 27.5, z: -4.2, y: 5.1, targetZ: -1.1 },
  { x: 19.5, z: -4.2, y: 5.1, targetZ: -1.1 },
  { x: 11.5, z: -4.2, y: 5.1, targetZ: -1.1 },
  { x: 36.0, z: -4.2, y: 5.1, targetZ: -1.1 }
];

const CHUNK_WIDTH = 18;
const VIEW_RADIUS_CHUNKS = 2;

export function buildJapaneseWorld(scene) {
  scene.background = (() => { const c = document.createElement('canvas'); c.width = 16; c.height = 256; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, 256); { g.addColorStop(0, '#2e3a67'); g.addColorStop(0.45, '#b45a7a'); g.addColorStop(0.75, '#f08a4b'); g.addColorStop(1, '#ffd29a'); } x.fillStyle = g; x.fillRect(0, 0, 16, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  scene.fog = new THREE.FogExp2(0xe8a06a, 0.005);

  const hemiLight = new THREE.HemisphereLight(0xeef6ff, 0x57534e, 0.98);
  hemiLight.position.set(0, 20, 0);
  scene.add(hemiLight);

  const sun = new THREE.DirectionalLight(0xfffbeb, 1.35);
  sun.position.set(8, 14, 9);
  scene.add(sun);

  // Materiais compartilhados e equilibrados
  function groundTexture(base, spots, n = 2600) {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < n; i++) {
      g.fillStyle = spots[i % spots.length];
      g.globalAlpha = 0.25 + Math.random() * 0.5;
      const r = 1 + Math.random() * 5;
      g.beginPath(); g.ellipse(Math.random() * 256, Math.random() * 256, r, r * 0.6, Math.random() * 3, 0, 7); g.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 3);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const roadMat = new THREE.MeshStandardMaterial({ map: (() => { const t = new THREE.TextureLoader().load(new URL('../../assets/Barro.jpg?v=20261222z73', import.meta.url).href); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(8, 2); t.colorSpace = THREE.SRGBColorSpace; return t; })(), roughness: 1 });
  const sideWalkMat = new THREE.MeshStandardMaterial({ color: 0xa1a1aa, roughness: 0.85 });
  const curbStoneMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.75 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf3ede0, roughness: 0.82 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x452c1e, roughness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.68, metalness: 0.15 });
  const roofTrimMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.58 });
  const grassMat = new THREE.MeshStandardMaterial({ map: (() => { const t = new THREE.TextureLoader().load(new URL('../../assets/Terra.jpg?v=20261222z73', import.meta.url).href); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 4); t.colorSpace = THREE.SRGBColorSpace; return t; })(), roughness: 1 });
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x567d24, roughness: 0.94 });
  const toriiRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.5 });
  const lanternPaperMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.45,
    roughness: 0.7
  });

  const roadGeo = new THREE.BoxGeometry(CHUNK_WIDTH, 0.2, 8.6);
  const walkBackGeo = new THREE.BoxGeometry(CHUNK_WIDTH, 0.26, 2.2);
  const walkFrontGeo = new THREE.BoxGeometry(CHUNK_WIDTH, 0.26, 2.2);
  const curbGeo = new THREE.BoxGeometry(CHUNK_WIDTH, 0.28, 0.22);
  const grassGeo = new THREE.BoxGeometry(CHUNK_WIDTH, 0.18, 28);

  // Casas baixas e recuadas para não invadir o topo da tela
  const wallGeo = new THREE.BoxGeometry(7.6, 2.7, 2.0);
  const roofEaveGeo = new THREE.BoxGeometry(8.4, 0.14, 2.6);
  const roofMainGeo = new THREE.ConeGeometry(5.6, 1.35, 4);
  const postGeo = new THREE.CylinderGeometry(0.11, 0.13, 2.7, 8);
  const hillGeo = new THREE.ConeGeometry(9.5, 5.2, 12);

  const chunks = new Map();
  let lastCenterChunk = null;

  function createChunk(chunkIndex) {
    const group = new THREE.Group();
    const centerX = chunkIndex * CHUNK_WIDTH;
    group.position.set(centerX, 0, 0);

    // Estrada + calçadas + guias + gramado
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.position.set(0, -0.1, 0);

    const walkBack = new THREE.Mesh(walkBackGeo, sideWalkMat);
    walkBack.position.set(0, -0.06, -5.2);

    const walkFront = new THREE.Mesh(walkFrontGeo, sideWalkMat);
    walkFront.position.set(0, -0.06, 5.2);

    const curbBack = new THREE.Mesh(curbGeo, curbStoneMat);
    curbBack.position.set(0, -0.04, -4.15);

    const curbFront = new THREE.Mesh(curbGeo, curbStoneMat);
    curbFront.position.set(0, -0.04, 4.15);

    const grassBack = new THREE.Mesh(grassGeo, grassMat);
    grassBack.position.set(6, -0.22, -16);

    const grassFront = new THREE.Mesh(grassGeo, grassMat);
    grassFront.position.set(6, -0.22, 12); // encosta na rua

    // ruas antigas removidas: so ruas de cascalho do mapa

    scene.add(group);
    return group;
  }

  function updateChunks(playerX) {
    const centerChunk = Math.round(playerX / CHUNK_WIDTH);
    if (centerChunk === lastCenterChunk) return;
    lastCenterChunk = centerChunk;

    const minChunk = Math.max(
      Math.floor(WORLD_BOUNDS.minX / CHUNK_WIDTH),
      centerChunk - VIEW_RADIUS_CHUNKS
    );
    const maxChunk = Math.min(
      Math.ceil(WORLD_BOUNDS.maxX / CHUNK_WIDTH),
      centerChunk + VIEW_RADIUS_CHUNKS
    );

    const needed = new Set();
    for (let idx = minChunk; idx <= maxChunk; idx++) {
      needed.add(idx);
      if (!chunks.has(idx)) {
        chunks.set(idx, createChunk(idx));
      }
    }

    for (const [idx, group] of chunks.entries()) {
      if (!needed.has(idx)) {
        scene.remove(group);
        chunks.delete(idx);
      }
    }
  }

  window.dispatchEvent(new Event('modelo-carregado'));

  // Casas do kit + castelo no final do mapa a direita
  new GLTFLoader().load(new URL('../../assets/casarao.glb?v=20261222z73', import.meta.url).href, (g) => { window.dispatchEvent(new Event('modelo-carregado'));
    const casarao = g.scene; casarao.scale.setScalar(1.4); window.__colisores = window.__colisores || []; window.__colisores.push([-34, -174, 5]); window.__colisores.push([0, -218, 7]); window.__colisores.push([-11, -210, 3.5]); window.__colisores.push([11, -210, 3.5]); casarao.position.set(-34, 0, -174); casarao.rotation.y = 0; scene.add(casarao);
  });
  new GLTFLoader().load(new URL('../../assets/casa-praia.glb?v=20261222z73', import.meta.url).href, (g) => { window.dispatchEvent(new Event('modelo-carregado'));
    for (let r = 0; r < 4; r++) for (let i = 0; i < 8; i++) {
      const x = -42 + i * 13 + (r % 2) * 6, z = -18 - r * 13;
      if ([-32, -12, 8, 28].some(rx => Math.abs(x - rx) < 8)) continue;
      const casa = g.scene.clone(); casa.scale.setScalar(1.15); casa.position.set(x, 0, z);
      casa.rotation.y = (i + r) % 2 ? Math.PI : 0; scene.add(casa); window.__colisores = window.__colisores || []; window.__colisores.push([x, z, 2.4]);
    }
  });
  new GLTFLoader().load(new URL('../../assets/castelo.glb?v=20261222z73', import.meta.url).href, (g) => { window.dispatchEvent(new Event('modelo-carregado'));
    const castelo = g.scene; castelo.scale.setScalar(0.7); castelo.position.set(0, 0, -215); castelo.rotation.y = 0; castelo.traverse(o=>{ if(/merchant-house|townhouse|tea-house|market-roof|shrine/.test(o.name) && o.position.x!==0) o.position.x*=3.2; });
    // Sem lanternas no cenario final (praca do castelo), no jogo e no filme:
    // esconde os postes de lanterna do modelo; nao havia colisor deles.
    castelo.traverse(o=>{ if(/street-lantern-post/.test(o.name)) o.visible=false; });
    scene.add(castelo);
    // Portas do portao do castelo: a cena final deixa abertas
    window.__portasCastelo = [];
    castelo.traverse(o=>{ if(/door-(left|right)$/.test(o.name)) window.__portasCastelo.push(o); });
  });
  new GLTFLoader().load(new URL('../../assets/muro.glb?v=20261222z73', import.meta.url).href, (g) => { window.dispatchEvent(new Event('modelo-carregado'));
    // Muros das duas fileiras na mesma escala dos portoes (1,7),
    // com moderacao para nao tampar a vista do castelo: o modelo
    // tem 2 x 2 x 0,65 m e fica 3,4 m de altura e largura por
    // trecho, 1,1 m de profundidade. Os trechos vao lado a lado
    // (passo de 3,4 m, de -85 a 85) e so param onde cruza o vao
    // do portao (meio-vao de 1,79 m): nas laterais o muro encosta
    // e entra um pouco no pilar do portao, sem buraco no encontro.
    const ESCALA_MURO = 1.7;
    const muros = [];
    for (const [z, gates] of [[-150, [-12, 8]], [-182, [8]]]) {
      for (let i = 0; i < 50; i++) {
        const x = -83.3 + i * 3.4;
        if (gates.some(g => x - 1.7 < g + 1.79 && x + 1.7 > g - 1.79)) continue;
        muros.push({ x, z, escala: ESCALA_MURO });
      }
    }
    for (let x = -85; x <= 85; x += 2) muros.push({ x, z: -232 });
    // Muros em volta do portaozinho do castelo (0, -210.8), por
    // onde a filha sai na cena final: como esse portao e menor,
    // os muros ficam no tamanho original do modelo (2 m de
    // altura, trechos de 2 m), proporcionais a ele, nao os de
    // 3,4 m das fileiras. Fileira de x=-15 a 15 encostando nas
    // casas dos lados, com vao livre de 2 m no meio (x de -1 a
    // 1) para ela sair sem bloquear a passagem.
    for (let x = -14; x <= 14; x += 2) { if (x !== 0) muros.push({ x, z: -210.8 }); }
    // Laterais viradas (rotY de 90 graus) fechando o castelo:
    // dos cantos da fileira da frente (x=+-15, z=-210.8) ate o
    // muro de tras (z=-232), sem abertura lateral. Trechos de
    // 2 m lado a lado, centros de z=-211.6 a -231.6, cobrindo
    // de -210.6 a -232.6: encostam na fileira da frente e
    // entram no muro de tras, sem buraco nos cantos. Mesmo
    // tamanho menor (2 m) da fileira do portaozinho.
    for (const sx of [-15, 15]) {
      for (let i = 0; i < 11; i++) {
        muros.push({ x: sx, z: -211.6 - i * 2, rotY: Math.PI / 2 });
      }
    }
    adicionarInstancias(scene, g.scene, muros);
  });
  new GLTFLoader().load(new URL('../../assets/sakura.glb?v=20261222z73', import.meta.url).href, (g) => { window.dispatchEvent(new Event('modelo-carregado'));
    for (const [x, z] of [[-30, -146], [30, -146], [-30, -178], [30, -178]]) {
      const s2 = g.scene.clone(); s2.position.set(x, 0, z); scene.add(s2);
    }
  });
  new GLTFLoader().load(new URL('../../assets/portao.glb?v=20261222z73', import.meta.url).href, (g) => { window.dispatchEvent(new Event('modelo-carregado'));
    // Portao maior COMO UM TODO, proporcional (nada de esticar so
    // a altura, senao parece uma torre): escala 1,7 em largura,
    // altura e profundidade. O modelo original tem 6 x 6 x 4 m e
    // vao de 2,1 m; escalado fica 10,2 x 10,2 x 6,8 m, com vao de
    // ~3,6 m de altura e largura: o samurai passa montado reto,
    // com folga, sem bater a cabeca e sem abaixar. Telhado,
    // pilares e folhas crescem junto, na mesma proporcao.
    const ESCALA_PORTAO = 1.7;
    for (const [x, z] of [[-12, -150], [8, -150], [8, -182]]) {
      const portao = g.scene.clone();
      portao.scale.setScalar(ESCALA_PORTAO);
      portao.position.set(x, 0, z); scene.add(portao);
      // Portas (door-l/door-r) com pivo na borda externa de cada
      // folha, para abrirem girando: no gameplay, ao completar a
      // etapa de cada muro; na cena final, ja abertas.
      for (const nome of ['door-l', 'door-r']) {
        const folha = portao.getObjectByName(nome);
        if (!folha || !folha.children[0]) continue;
        const lado = nome === 'door-l' ? 1 : -1;
        folha.position.x = lado * 1.05;
        folha.children[0].position.x = -lado * 1.05;
      }
      window.__portoes = window.__portoes || [];
      window.__portoes.push({ x, z, grupo: portao, abertura: 0 });
      if (x === 8 && z === -182) window.__portaoSegundoMuro = portao;
    }
  });

  // Praia a esquerda, atras do inicio
  const sand = new THREE.Mesh(new THREE.BoxGeometry(150, 0.18, 16), new THREE.MeshStandardMaterial({ map: (() => { const t = new THREE.TextureLoader().load(new URL('../../assets/Areia.jpg?v=20261222z73', import.meta.url).href); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6); t.colorSpace = THREE.SRGBColorSpace; return t; })(), roughness: 1 }));
  sand.position.set(0, 0.08, 7); // fundo alinhado, agua sobe por cima // faixa de praia, nao cobre a rua
  scene.add(sand);
  const sea = new THREE.Mesh(new THREE.BoxGeometry(170, 0.14, 46), new THREE.MeshStandardMaterial({ map: groundTexture('#2e7fb8', ['#3f97cc','#256f9f','#5fb2dd','#ffffff'], 900), roughness: 0.25, metalness: 0.15 }));
  sea.position.set(0, 0.22, 35); // beira em x=-46, molha os pes // beira do mar em x=-50
  scene.add(sea);
  setInterval(() => { // loop de movimento das ondas
    const t = performance.now() / 1000;
    sea.material.map.offset.x = (t * 0.008) % 1;
    sea.material.map.offset.y = Math.sin(t * 0.35) * 0.015;
    sea.position.y = 0.22 + Math.sin(t * 0.45) * 0.02;
    sea.position.z = 35 + Math.sin(t * 0.3) * 0.8; // avanca e recua na areia
  }, 50);

  updateChunks(0);

  return {
    sun,
    updateChunks
  };
}

export function mapaUnico(scene) {
  const chaoGrama = new THREE.Mesh(new THREE.BoxGeometry(300, 0.1, 420), new THREE.MeshStandardMaterial({ map: (() => { const t = new THREE.TextureLoader().load(new URL('../../assets/Terra.jpg?v=20261222z73', import.meta.url).href); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(40, 56); t.colorSpace = THREE.SRGBColorSpace; return t; })(), roughness: 1 }));
  chaoGrama.position.set(0, -0.16, -130); scene.add(chaoGrama);
  // ruas transversais e vielas (mapa nao e reta)
  const ruaMat = new THREE.MeshStandardMaterial({ map: (() => { const t = new THREE.TextureLoader().load(new URL('../../assets/Barro.jpg?v=20261222z73', import.meta.url).href); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 24); t.colorSpace = THREE.SRGBColorSpace; return t; })(), roughness: 1 });
  for (const x of [-32, -12, 8, 28]) {
    const temPonte = (x === -12 || x === 8);
    const rua = new THREE.Mesh(new THREE.BoxGeometry(5, 0.1, temPonte ? 156 : 62), ruaMat);
    rua.position.set(x, 0.03, temPonte ? -72 : -33); scene.add(rua);
  }
  // floresta nos extremos esquerdo e direito (pinheiros)
  window.__colisores = window.__colisores || [];
  for (let z = 8; z >= -166; z -= 4) { window.__colisores.push([-50, z, 1.6]); window.__colisores.push([58, z, 1.6]); }
  new GLTFLoader().load(new URL('../../assets/arvore.glb?v=20261222z73', import.meta.url).href, (gltf) => { window.dispatchEvent(new Event('modelo-carregado'));
    const arvores = [];
    for (let x = -80; x <= 80; x += 8) { arvores.push({ x, y: 2.5, z: -242, escala: 4.2 }); arvores.push({ x: x + 4, y: 3.1, z: -254, escala: 5.2 }); }
    for (let z = 8; z >= -166; z -= 7) {
      for (const x of [-65, -57, -49, 53, 61, 69]) {
        const escala = 4.2 + ((z * 13 + x) % 3) * 0.5;
        arvores.push({ x: x + ((z * 7) % 3), y: 0.6 * escala, z, escala, rotY: (z * 1.7 + x) % 6.28 });
      }
    }
    adicionarInstancias(scene, gltf.scene, arvores);
  });
  // rio atravessando o mapa
  const rio = new THREE.Mesh(new THREE.BoxGeometry(110, 0.12, 3.5), new THREE.MeshStandardMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#2e7fb8'; g.fillRect(0,0,256,256); for (let i=0;i<70;i++){ g.strokeStyle = i%3?'rgba(255,255,255,0.35)':'rgba(20,70,120,0.5)'; g.lineWidth = 2; g.beginPath(); const y = Math.random()*256; g.moveTo(0,y); for(let x=0;x<=256;x+=32) g.lineTo(x, y + Math.sin(x*0.05+i)*4); g.stroke(); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(18,1); t.colorSpace = THREE.SRGBColorSpace; return t; })(), roughness: 0.2 }));
  rio.position.set(0, 0.05, -66); scene.add(rio);
  const beiradaMat = new THREE.MeshStandardMaterial({ map: (() => { const t = new THREE.TextureLoader().load(new URL('../../assets/Barro.jpg?v=20261222z73', import.meta.url).href); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(24, 1); t.colorSpace = THREE.SRGBColorSpace; return t; })(), roughness: 1 });
  for (const dz of [-2.6, 2.6]) {
    const beirada = new THREE.Mesh(new THREE.BoxGeometry(112, 0.14, 1.8), beiradaMat);
    beirada.position.set(0, 0.04, -66 + dz); scene.add(beirada);
  }
  setInterval(() => { if (rio.material.map) rio.material.map.offset.x += 0.004; }, 50);
  // pontes sobre o rio
  new GLTFLoader().load(new URL('../../assets/ponte.glb?v=20261222z73', import.meta.url).href, (g) => { window.dispatchEvent(new Event('modelo-carregado'));
    for (const x of [-12, 8]) {
      const ponte = g.scene.clone(true);
      ponte.scale.set(0.85, 0.85, 1.5); ponte.rotation.y = Math.PI / 2;
      ponte.position.set(x, -1.55, -66); scene.add(ponte);
    }
  });
  // campos de arroz
  for (let i = 0; i < 8; i += 1) for (let j = 0; j < 7; j += 2) {
    if ([-12, 8].some((rx) => Math.abs((-38 + i * 11) - rx) < 6)) continue; const campo = new THREE.Mesh(new THREE.BoxGeometry(9, 0.15, 9), new THREE.MeshStandardMaterial({ map: (() => { const t = new THREE.TextureLoader().load(new URL('../../assets/Barro.jpg?v=20261222z73', import.meta.url).href); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2); t.colorSpace = THREE.SRGBColorSpace; return t; })(), color: j ? 0xbfe3a8 : 0xd6efc0, roughness: 0.55 }));
    campo.position.set(i === 3 ? -2 : -38 + i * 11 + (i < 3 ? 4 : 0), 0.04, -76 - j * 10); scene.add(campo);
  }
  new GLTFLoader().load(new URL('../../assets/planta-arroz.glb?v=20261222z73', import.meta.url).href, (g) => { window.dispatchEvent(new Event('modelo-carregado'));
    const plantas = [];
    for (let i = 0; i < 8; i += 1) for (let j = 0; j < 7; j += 2) {
      if ([-12, 8].some((rx) => Math.abs((-38 + i * 11) - rx) < 6)) continue;
      for (let a = 0; a < 14; a++) {
        plantas.push({
          x: (i === 3 ? -2 : -38 + i * 11 + (i < 3 ? 4 : 0)) + (a % 5 - 2) * 2.1,
          y: 0.1,
          z: -76 - j * 10 + (Math.floor(a / 5) - 1) * 2.2,
          escala: 0.9 + (a % 3) * 0.15,
          rotY: a * 1.3,
        });
      }
    }
    adicionarInstancias(scene, g.scene, plantas);
  });
}
export function mulherNoCastelo(scene) {
  new GLTFLoader().load(new URL('../../assets/mulher.glb?v=20261222z73', import.meta.url).href, (gltf) => { window.dispatchEvent(new Event('modelo-carregado'));
    const mulher = gltf.scene; mulher.scale.setScalar(0.9); mulher.position.set(3, 0, -204); // kit ~1,77 m x 0,90 = ~1,59 m, origem no chao
    mulher.rotation.y = 0;
    mulher.visible = false; // refem presa dentro do castelo: so aparece a atriz saindo na cena final
    scene.add(mulher); window.__mulherCastelo = mulher;
    // Pose natural parada (Idle, bracos abaixados) em vez de T-pose,
    // no gameplay e ao fundo da cena do ronin.
    const idle = gltf.animations.find((c) => c.name === 'Idle' || c.name === 'idle');
    if (idle) {
      const mixer = new THREE.AnimationMixer(mulher);
      mixer.clipAction(idle).play();
      let ultimo = performance.now();
      setInterval(() => {
        const agora = performance.now();
        mixer.update(Math.min(0.05, (agora - ultimo) / 1000));
        ultimo = agora;
      }, 33);
    }
  });
}
export function cenarioPraia(scene) {
  window.__colisores = (window.__colisores || []).concat([
    [-38, 9, 1.6], [-14, 11, 1.6], [12, 9, 1.6], [34, 11, 1.6], [-2, 12, 1.6],
    [-30, 5, 0.9], [-6, 4, 0.9], [20, 5, 0.9], [40, 4, 0.9], [-44, 6, 0.9],
    [-34, 7, 0.6], [-32.5, 7.6, 0.6], [4, 6, 0.6], [26, 7, 0.6], [-20, 5, 0.6], [44, 8, 0.6],
    [-22, -8, 3.0], [-2, -8, 3.0], [18, -8, 3.0], [38, -8, 3.0],
    [-22, -4.6, 0.4], [-2, -4.6, 0.4], [18, -4.6, 0.4], [38, -4.6, 0.4],
  ]);
  const madeira = new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.9 });
  const madeiraEscura = new THREE.MeshStandardMaterial({ color: 0x5d3d22, roughness: 0.9 });
  function barco(x, z, rot, cor) {
    const g = new THREE.Group();
    const casco = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.7, 1.2), new THREE.MeshStandardMaterial({ color: cor, roughness: 0.8 }));
    casco.position.y = 0.45; g.add(casco);
    const proa = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.2, 4), casco.material);
    proa.rotation.z = -Math.PI / 2; proa.rotation.y = Math.PI / 4; proa.position.set(2.1, 0.45, 0); g.add(proa);
    const mastro = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6), madeiraEscura);
    mastro.position.y = 1.8; g.add(mastro);
    g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g);
  }
  new GLTFLoader().load(new URL('../../assets/barco.glb?v=20261222z73', import.meta.url).href, (g) => { window.dispatchEvent(new Event('modelo-carregado'));
    for (const [x, z, rot] of [[-38, 9, 0.4], [-14, 11, -0.3], [12, 9, 0.9], [34, 11, 0.2], [-2, 12, 1.4]]) {
      const b = g.scene.clone(); b.scale.setScalar(1.0); b.position.set(x, 0.28, z); b.rotation.y = rot; scene.add(b);
      // O barco em frente a rua da vila e o da cena de abertura:
      // o guarda puxa ele para a areia e ajuda a mulher a descer.
      if (x === -14) window.__barcoCena = b;
    }
  });
  new GLTFLoader().load(new URL('../../assets/rede.glb?v=20261222z73', import.meta.url).href, (g) => { window.dispatchEvent(new Event('modelo-carregado'));
    for (const [x, z, rot] of [[-30, 5, 0.3], [-6, 4, -0.2], [20, 5, 0.5], [40, 4, 0.1], [-44, 6, 0.8]]) {
      const r = g.scene.clone(); r.position.set(x, 0, z); r.rotation.y = rot; scene.add(r);
    }
  });
  new GLTFLoader().load(new URL('../../assets/caixote.glb?v=20261222z73', import.meta.url).href, (g) => { window.dispatchEvent(new Event('modelo-carregado'));
    for (const [x, z] of [[-34, 7], [-32.5, 7.6], [4, 6], [26, 7], [-20, 5], [44, 8]]) {
      const c = g.scene.clone(); c.position.set(x, 0, z); c.rotation.y = Math.random() * 3; scene.add(c);
    }
  });
  new GLTFLoader().load(new URL('../../assets/casa-praia.glb?v=20261222z73', import.meta.url).href, (g) => { window.dispatchEvent(new Event('modelo-carregado'));
    for (const [x, z, rot] of [[-22, -8, 0.2], [-2, -8, -0.1], [18, -8, 0.15], [38, -8, -0.15]]) {
      const c = g.scene.clone(); c.scale.setScalar(0.9); c.position.set(x, 0, z); c.rotation.y = rot; scene.add(c); window.__colisores = window.__colisores || []; window.__colisores.push([x, z, 2.2]);
      // Casa de onde o samurai sai na abertura: folhas da porta p/ cena abrir
      if (x === -22 && z === -8) window.__portasCasa = [c.getObjectByName('door-l'), c.getObjectByName('door-r')];
    }
  });
}
