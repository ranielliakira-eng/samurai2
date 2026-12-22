// Katana do samurai (referencia do jogo: lamina curva prateada, saya vermelha).
// Origem do grupo = centro da guarda (tsuba). Lamina sobe em +Y, cabo desce em -Y.
// Dimensoes em metros (personagem ~1,75 m): lamina 0,70 + cabo 0,28.
// A saya ja esta fundida no modelo do Tripo; esta katana vai presa no osso
// da mao direita (Mixamo), entao acompanha idle/walk/ataques automaticamente.

import * as THREE from 'three';

function wrapTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2a1214'; // fundo escuro avermelhado (samegawa)
  ctx.fillRect(0, 0, 256, 256);
  // trancado em losangos (tsuka-ito) vermelho escuro
  ctx.strokeStyle = '#7a1d22';
  ctx.lineWidth = 26;
  for (let i = -4; i < 9; i++) {
    ctx.beginPath(); ctx.moveTo(i * 64 - 128, 0); ctx.lineTo(i * 64 + 128, 256); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i * 64 + 128, 0); ctx.lineTo(i * 64 - 128, 256); ctx.stroke();
  }
  // menuki dourados no centro dos losangos
  ctx.fillStyle = '#c9a227';
  for (let x = 32; x < 256; x += 64) {
    for (let y = 32; y < 256; y += 64) {
      ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function bladeGeometry() {
  // Perfil curvo (sori) no plano XY: dorso em x~0, fio em x positivo.
  const L = 0.78;          // comprimento da lamina
  const W = 0.045;         // largura
  const curve = 0.035;     // deslocamento da ponta pela curvatura
  const shape = new THREE.Shape();
  const N = 24;
  // dorso (mune), da guarda ate a ponta
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const x = curve * t * t;
    const y = L * t;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  // ponta (kissaki)
  shape.quadraticCurveTo(curve + W * 0.55, L + 0.012, curve + W * 0.92, L - 0.045);
  // fio (ha), voltando ate a guarda, afinando perto da ponta
  for (let i = N; i >= 0; i--) {
    const t = i / N;
    const taper = t > 0.93 ? 1 - (t - 0.93) / 0.07 * 0.35 : 1;
    const x = curve * t * t + W * taper;
    const y = L * t - (t > 0.93 ? (t - 0.93) * 0.6 : 0);
    shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.0055, bevelEnabled: true, bevelThickness: 0.0016,
    bevelSize: 0.0016, bevelSegments: 2, curveSegments: 8,
  });
  geo.translate(-W / 2, 0, -0.00275);
  return geo;
}

// cabo: comprimento do cabo; curto (0,15) para a mao segurar perto
// da guarda e so a pontinha do cabo sair do outro lado da mao.
export function createKatana(cabo = 0.26) {
  const katana = new THREE.Group();
  katana.name = 'katana';

  // Metalness moderado: sem mapa de ambiente no jogo, metal puro fica preto.
  const steel = new THREE.MeshStandardMaterial({
    color: 0xe9eef3, metalness: 0.35, roughness: 0.27, emissive: 0x2a3138,
  });
  const gold = new THREE.MeshStandardMaterial({
    color: 0xc9a227, metalness: 0.85, roughness: 0.35,
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x3a2e28, metalness: 0.75, roughness: 0.45,
  });

  // Lamina
  const blade = new THREE.Mesh(bladeGeometry(), steel);
  blade.name = 'blade';
  blade.castShadow = true;
  katana.add(blade);

  // Habaki (colar dourado na base da lamina)
  const habaki = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.028, 0.010), gold);
  habaki.position.y = 0.014;
  katana.add(habaki);

  // Tsuba (guarda redonda escura com aro dourado)
  const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.007, 40), darkMetal);
  tsuba.name = 'tsuba';
  tsuba.castShadow = true;
  katana.add(tsuba);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.0035, 10, 48), gold);
  rim.rotation.x = Math.PI / 2;
  katana.add(rim);

  // Fuchi (anel entre guarda e cabo)
  const fuchi = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.020, 0.018, 24), darkMetal);
  fuchi.position.y = -0.013;
  fuchi.scale.z = 0.72;
  katana.add(fuchi);

  // Cabo (tsuka) oval, levemente afilado, com trancado
  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0165, 0.0145, cabo, 24),
    new THREE.MeshStandardMaterial({ map: wrapTexture(), roughness: 0.85, metalness: 0.05 }),
  );
  handle.name = 'handle';
  handle.position.y = -(0.022 + cabo / 2);
  handle.scale.z = 0.72;
  handle.castShadow = true;
  katana.add(handle);

  // Kashira (ponteira do cabo)
  const kashira = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.0135, 0.02, 24), darkMetal);
  kashira.position.y = -(0.032 + cabo);
  kashira.scale.z = 0.72;
  katana.add(kashira);

  return katana;
}

// Acha o osso da mao direita num rig Mixamo (nomes variam conforme o export).
export function findRightHandBone(root) {
  let found = null;
  root.traverse((o) => {
    if (found || !o.isBone) return;
    if (/righthand$/i.test(o.name.replace(/[:_]/g, ''))) found = o;
  });
  return found;
}

// Prende a katana na mao direita. Posicao/rotacao sao o ponto de partida;
// o ajuste fino do angulo da empunhadura e feito olhando a previa do rig,
// porque os eixos do osso dependem do export do Mixamo.
export function attachKatanaToRightHand(root, {
  position = null, // padrao: desce do pulso para o centro da palma
  rotation = null,
  scale = null,
  cabo = 0.26,
} = {}) {
  const hand = findRightHandBone(root);
  if (!hand) return null;
  // Rig antigo do Mixamo vinha em centimetros (antebraco ~24), o modelo novo
  // vem em metros (~0,24). Detecta pela distancia do osso da mao ao pai para
  // a katana nao ficar 100x maior nem 100x menor.
  const emCm = hand.position.length() > 2;
  const fator = emCm ? 100 : 1;
  // Modelos do kit (samurai/ronin/ninja): osso RightHand sem prefixo,
  // antebraco no eixo -X local (posicao x ~ -0,22). A lamina do samurai
  // acompanha o eixo +Z da mao (medido nas poses idle/golpe/montado,
  // equivalente ao eixo da katana no modelo antigo); ronin e ninja
  // passam a rotacao propria na chamada.
  const kit = hand.position.x < -0.1;
  // O samurai/ronin do kit ja traz espadas na cintura (attach-belt):
  // esconde essa malha para nao duplicar com a katana na mao.
  root.traverse((o) => { if (o.name === 'attach-belt-mesh') o.visible = false; });
  const katana = createKatana(cabo);
  katana.position.copy(position || (kit
    ? new THREE.Vector3(-0.10, 0, 0)
    : new THREE.Vector3(0, 0.14 * fator, 0)));
  katana.rotation.copy(rotation || (kit
    ? new THREE.Euler(Math.PI / 2, 0, 0)
    : new THREE.Euler(0, 0, -Math.PI / 2)));
  katana.scale.setScalar(scale ?? fator);
  hand.add(katana);
  return katana;
}
