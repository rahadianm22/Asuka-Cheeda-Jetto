// Jetto's room, loaded from a Blender export (public/models/jetto-room.glb, three r128 API).
// createRoom(refs) returns { setPlaying(on), dispose() }, same contract as the old hand-built lib/room.js.
//
// NOTE node names below are as three.js reads them (spaces become underscores).
// The model is Draco-compressed with PNG textures (r128's GLTFLoader has no WebP support). Its animations all play
// on loop. Taps are matched by node name (see tap()), so keep these names in Blender: "Character • placement" (Jetto),
// the cats ("Kitten • placement", "Marmalade • tabby on perch", "Miso • route", "Pearl • curled sleeping cat", "Pepper • tuxedo",
// "flying-cat"), the dogs ("Biscuit • floppy-eared puppy", "puppy-left", "puppy-right") and the wall art "sheet", "poster",
// "portrait", "gallery".
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { isAnniversary } from '@/lib/anniversary';

const MODEL = '/models/jetto-room.glb';
const RUG_IMAGE = '/kamar/rug-cinna-new.jpg';
const GAME_VIDEO = '/kamar/gameplay.webm';

const MEOW = ['Meow!', 'Nyaa~', 'Mrrp!', 'Miaw!'];
const WOOF = ['Guk!', 'Guk guk!', 'Arf!', 'Woof!'];
const CHEER = ['Awoo Suakatachi', 'Valo kuy!', 'Lagi push rank nih', 'Bentar, satu ronde lagi', 'GG!', 'Mau mabar?',
  'Clutch dulu, woof!', 'Ada cheater? Booo, payah!', 'Awoo! Ace!'];
// Lines in her persona: half-husky vet, greets her Suaka fam with "Awoo", Cipet is her assistant, Cheeda her tiny form,
// and her likes/dislikes from the profile (plain milk, Padang satay, Mondays).
const CHAT = ['Awoo awoo~', 'Awoo Suakatachi', 'Udah makan belum, Suaka?', 'Jangan lupa minum air ya~',
  'Minum susu putih dulu~', 'Makasih udah mampir!', 'Dokter Jetto siap periksa~', 'Anabulmu sehat kan?',
  'Jangan begadang ya!', 'Kucingnya lucu kan?', 'Cipet, jangan nempel terus~', 'Elus kepala Cheeda dong~',
  'Pengen sate padang...', 'Hari Senin lagi? Huhu', 'Semangat hari ini! Woof~', 'Valo kuy!'];

// First-anniversary mode (12.12): balloons, falling confetti, a party hat and congratulation lines.
const PARTY_CHEER = ['Terima kasih udah nemenin setahun, Suaka!', 'Setahun! Awoo~', 'Happy anniversary buat aku sendiri!', 'Makasih ya, kalian terbaik~',
  'Mau kue? Jangan kasih Cipet~', 'Awoo awoo! 1 tahun!', 'Tahun depan masih bareng ya?'];
const PARTY_CHAT = ['SELAMAT 1 TAHUN JETTO!!', 'happy anniversary dok!', '#OneYearJettogether', 'congrats kak jetto!', 'setahun udah!', 'awoo selamat!!',
  'panjang umur dokter!', 'HBD debut~', 'lanjut sampai tahun2 berikutnya', 'kapan meet lagi kak', 'love u jetto', 'Time flies so fast'];
const LEG_DROP = 0.1; // how far the lower legs sit below the thigh line, so they rest on the seat
const THIGH_SCALE = 0.6; // how much of the sculpted thigh length to keep
const HAIR_TONE = 0xa98ad6, HAIR_GLOW = 0.3, EAR_TONE = 0x5d4a86, EAR_GLOW = 0.3;
const BALLOON_COLORS = [0xc1a1cf, 0xff8fb1, 0xf6c66b, 0x9fd0ff, 0x7be0b4, 0xdcc4e6];

const CATS = new Set(['Kitten_•_placement', 'Marmalade_•_tabby_on_perch', 'Miso_•_route', 'Pearl_•_curled_sleeping_cat', 'Pepper_•_tuxedo']);
// her arms and hands are separate nodes next to the character group, so they count as Jetto too
const JETTO_ARMS = new Set(['Left_arm_•_forearm', 'Left_arm_•_upper', 'Left_hand_•_wrist', 'Right_arm_•_forearm', 'Right_arm_•_upper', 'Right_hand_•_wrist']);
// Jetto's own animation tracks (her, the chair, arms, hands, keys, mouse) are one 8 s take baked in Blender:
// 0-1 s she faces us, 1-2.5 s she rolls over to the desk, 2.5-5 s she types, 5-7 s she rolls back, 7-8 s she faces us.
// We scrub that take ourselves so the "Main" button can send her to the desk and back. Everything else just loops.
const JETTO_CLIP = /^(Character|Swivel|Gas lift|Keycap|Mouse|Wheel|Caster|(Left|Right) (arm|hand|leg|•)|(Finger|Thumb) pivot)/;
const T_DESK_IN = 2.5, T_DESK_OUT = 5.0; // typing loops between these
const T_IDLE_FROM = 7.0, T_IDLE_TO = 0.9; // facing us: loops from 7.0 through the wrap to 0.9
const T_LEAVE = 1.0, T_RETURN = 7.0; // end of the idle hold / start of it again

// The portrait monitor ("chat") shows a live stream chat: new messages arrive at the bottom and push the rest up.
const CHAT_USERS = ['mochi_suaka', 'dokter_hewan', 'kopi_susu', 'awoo_fam', 'nami22', 'rahmat.gg', 'pixel_paw', 'siomay_kuah', 'luna.vt', 'bang_jago'];
const CHAT_COLORS = ['#7be0b4', '#f6c66b', '#ff8fb1', '#9fd0ff', '#c1a1cf'];
const CHAT_MSGS = ['gg!', 'wkwkwk', 'ace!!', 'lanjut bos', 'woof woof', 'hype!!', 'clutch!!', 'awoo~', 'Jetto lucu banget', 'semangat dok!',
  'GG WP', 'kucingnya lucu', 'halo dari Surabaya', 'udah makan belum?', 'Valo kuy', '1v5 gila', 'awoo awoo', 'nice!!', 'pawsome', 'ayo push rank'];
const CHAT_W = 340, CHAT_H = 720, CHAT_ROW = 54, CHAT_HEAD = 44;

const ART = new Set(['sheet', 'poster', 'portrait', 'gallery']);

export function createRoom(refs) {
  const { stage, bubble, lightbox, lbImg, btnWave } = refs;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const party = isAnniversary();

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }) // transparent, so the page's paw pattern shows behind the room;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7aa0, 0.8));

  // ---------- state filled in once the model arrives ----------
  const center = new THREE.Vector3();
  let radius = 10; // distance that frames the whole room
  let zoomMin = 4, zoomMax = 20, zoom = 10;
  let model = null;
  let mixer = null;
  const jettoActions = [];
  let jettoLen = 8, jettoT = 0.3, atDesk = false;
  let video = null, videoTex = null;
  let chatCanvas = null, chatCtx = null, chatTex = null;
  const chatLog = []; // { user, color, text }
  let chatNext = 0, chatScroll = 0, chatDrawAt = 0;
  let disposed = false;
  const named = {};
  const partyObjs = []; // everything the party adds to the scene, removed on dispose
  let partyTick = null;

  const draco = new DRACOLoader();
  draco.setDecoderPath('/draco/');
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  loader.load(MODEL, (gltf) => {
    if (disposed) return;
    model = gltf.scene;
    scene.add(model);
    // three turns spaces in node names into underscores, so look names up in that form
    model.traverse((o) => { if (o.name) named[o.name] = named[o.name] || o; });
    // The coat's painted layer ("Coat L/R | artwork") has dark smears along its edges where the projected artwork ran
    // past the coat. Drop those dark texels; the plain white coat mesh underneath shows through instead.
    const dropDark = (name, sides, fromInnerEdge, belowY = -1e3) => {
      const mesh = named[name], m = mesh && mesh.material;
      if (!m || !m.emissiveMap) return;
      // sides: only drop dark texels out at the shoulders, further than this fraction of the half width from the middle
      let cx = 0, hx = 1;
      if (sides) {
        mesh.geometry.computeBoundingBox(); const bb = mesh.geometry.boundingBox;
        if (fromInnerEdge) { cx = bb.max.x; hx = bb.max.x - bb.min.x; } // measured from the edge next to her chest
        else { cx = (bb.min.x + bb.max.x) / 2; hx = (bb.max.x - bb.min.x) / 2; }
      }
      m.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vSideX;')
          .replace('#include <begin_vertex>', `#include <begin_vertex>\n  vSideX = position.y < ${belowY.toFixed(3)} ? 9.0 : abs(position.x - (${cx.toFixed(4)})) / ${hx.toFixed(4)};`);
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSideX;')
          .replace('#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>\n  if (vSideX >= ${(sides || 0).toFixed(3)} && dot(totalEmissiveRadiance, vec3(0.299, 0.587, 0.114)) < 0.22) discard;`);
      };
      m.customProgramCacheKey = () => 'dropDark:' + name; // three caches programs by the callback's source, which is the same for all three
      m.needsUpdate = true;
    };
    // the left coat half carries the stethoscope's dark tube near her chest: keep that strip (down to the chestpiece),
    // clean everything further out and everything below it
    dropDark('Coat_L_1', 0.22, true, 2.26); dropDark('Coat_R_1');
    // her black top is painted on the torso and spills onto the shoulders, where it pokes out from under the coat
    dropDark('Torso_and_uniform_1', 0.62);
    // The Blender file keeps a few leftover layers that are switched off for rendering there, but the export brought
    // them along: the posed arms ("Raised arm" grips a second stethoscope) that double up with the animated arm nodes,
    // the hand-held stethoscope, the flat painted hair slab behind the sculpted bob, and two extra tails. Drop them all.
    ['Raised_arm', 'Right_arm', 'Stethoscope_-_flexible_tube', 'Stethoscope_chestpiece', 'Hair_-_bob_foundation',
      'Plume_-_sweeping_foreground_curl', 'Plume_-_rear_curl', 'Tail_•_curling_sculpted_plume', 'Center_back_seam',
    ].forEach((n) => { const o = named[n]; if (o && o.parent) o.parent.remove(o); });
    // The painted hair in front glows at full brightness while the sculpted back of her head and the backs of her ears
    // are lit normally, so they came out darker and read as a second head behind the first. Give them the painted tones.
    const retone = (names, hex, glow) => {
      const mat = new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: glow, roughness: 0.6 });
      names.forEach((n) => { if (named[n] && named[n].isMesh) named[n].material = mat; });
    };
    retone(['Bob_•_sculpted_crown,_sides_and_nape', 'Bob_•_swept_temple_strand', 'Bob_•_swept_temple_strand001',
      'Bob_•_swept_temple_strand002', 'Bob_•_swept_temple_strand003'], HAIR_TONE, HAIR_GLOW);
    retone(['Ear_L_•_rear_cartilage', 'Ear_R_•_rear_cartilage'], EAR_TONE, EAR_GLOW);
    // Her thighs reach far past the seat: shorten them from the hip. Below the knee the model only has a flat painted
    // relief, which looks like a slab from the side, so swap it for real shins, socks and shoes.
    const hipZ = -0.3, kneeZ = hipZ + (1.5 - hipZ) * THIGH_SCALE;
    const jettoNode = named['Character_•_placement'];
    ['Left', 'Right'].forEach((side) => {
      const thigh = named[side + '_•_seated_thigh'], flat = named[side + '_leg_and_shoe'];
      if (!thigh || !flat || !jettoNode) return;
      // measure the thigh by hand: its vertices are stored packed, which three's own bounding box does not unpack
      const tp = thigh.geometry.attributes.position, tv = new THREE.Vector3();
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      thigh.updateMatrix();
      for (let i = 0; i < tp.count; i++) {
        tv.fromBufferAttribute(tp, i).applyMatrix4(thigh.matrix);
        x0 = Math.min(x0, tv.x); x1 = Math.max(x1, tv.x); y0 = Math.min(y0, tv.y); y1 = Math.max(y1, tv.y);
      }
      const x = (x0 + x1) / 2, y = (y0 + y1) / 2;
      thigh.position.z = hipZ * (1 - THIGH_SCALE) + THIGH_SCALE * thigh.position.z; thigh.scale.z *= THIGH_SCALE;
      flat.visible = false;
      const flatMat = (hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.7 });
      // skin reuses the thigh's own material, with every new vertex pointed at the thigh's swatch on the palette
      const skin = thigh.material, tuv = thigh.geometry.attributes.uv;
      const su = tuv ? tuv.getX(0) : 0, sv = tuv ? tuv.getY(0) : 0;
      const skinGeo = (g) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, su, sv); return g; };
      const leg = new THREE.Group();
      leg.position.set(x, y - LEG_DROP, kneeZ - 0.08); leg.rotation.x = -1.25; // legs stick out along the seat, toes up
      const add = (geo, mat, px, py, pz, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); m.scale.set(sx, sy, sz); m.castShadow = true; leg.add(m); return m; };
      add(skinGeo(new THREE.SphereGeometry(0.31, 20, 14)), skin, 0, 0, 0);                                   // knee
      add(skinGeo(new THREE.CylinderGeometry(0.29, 0.22, 0.72, 20)), skin, 0, -0.38, 0);                     // shin
      add(new THREE.CylinderGeometry(0.235, 0.235, 0.2, 20), flatMat(0x3b2f5c), 0, -0.78, 0);       // sock
      add(new THREE.SphereGeometry(0.3, 20, 14), flatMat(0xf4f1fa), 0, -1.0, 0.12, 0.92, 0.7, 1.35); // shoe
      add(new THREE.SphereGeometry(0.3, 20, 10), flatMat(0xb9a3e6), 0, -1.15, 0.12, 0.88, 0.22, 1.3);  // sole
      [-0.05, 0.1].forEach((dz) => add(new THREE.BoxGeometry(0.58, 0.05, 0.07), flatMat(0x8f6fd6), 0, -0.98, dz + 0.1)); // stripes
      if (side === 'Left') { // the crossed plaster on her knee, painted on a patch that wraps the shin
        const cv = document.createElement('canvas'); cv.width = cv.height = 256;
        const g = cv.getContext('2d');
        const strip = (rot) => {
          g.save(); g.translate(128, 128); g.rotate(rot);
          const pill = (w, h, fill) => { g.fillStyle = fill; g.beginPath(); g.moveTo(-w / 2 + h / 2, -h / 2); g.arcTo(w / 2, -h / 2, w / 2, h / 2, h / 2); g.arcTo(w / 2, h / 2, -w / 2, h / 2, h / 2); g.arcTo(-w / 2, h / 2, -w / 2, -h / 2, h / 2); g.arcTo(-w / 2, -h / 2, w / 2, -h / 2, h / 2); g.closePath(); g.fill(); };
          pill(228, 76, '#dda67c'); pill(212, 62, '#e8b48a');
          g.restore();
        };
        strip(0.7); strip(-0.7);
        g.fillStyle = '#efc49c'; g.beginPath(); g.arc(128, 128, 30, 0, Math.PI * 2); g.fill(); // the pad where they cross
        const tex = new THREE.CanvasTexture(cv); tex.encoding = THREE.sRGBEncoding;
        const patch = add(new THREE.CylinderGeometry(0.325, 0.29, 0.46, 20, 1, true, -0.76, 1.52),
          new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.5, roughness: 0.8 }), 0, -0.26, 0);
        patch.castShadow = false;
      }
      jettoNode.add(leg);
    });

    // frame the whole room
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    box.getCenter(center);
    radius = Math.max(size.x, size.y, size.z) * 1.7;
    zoom = radius;
    zoomMin = radius * 0.4;
    zoomMax = radius * 1.5;

    mixer = new THREE.AnimationMixer(model);
    gltf.animations.forEach((clip) => {
      const a = mixer.clipAction(clip);
      if (JETTO_CLIP.test(clip.name)) {
        a.paused = true; // time is set by hand in tick()
        a.play();
        jettoActions.push(a);
        jettoLen = Math.max(jettoLen, clip.duration);
      } else {
        a.timeScale = reduce ? 0.35 : 1;
        a.play();
      }
    });
    jettoT = 0.3;
    jettoActions.forEach((a) => { a.time = jettoT; });
    if (party) addParty(box, size);

    // the round rug carries a Cinnamoroll picture; swap it for the one in /public/kamar
    const rug = named['Cyan_mascot_rug'];
    if (rug && rug.material) {
      new THREE.TextureLoader().load(RUG_IMAGE, (tex) => {
        if (disposed) return;
        tex.flipY = false; // glTF UVs
        tex.encoding = THREE.sRGBEncoding;
        tex.anisotropy = 4;
        const m = rug.material;
        if (m.emissiveMap) m.emissiveMap = tex;
        if (m.map) m.map = tex;
        m.needsUpdate = true;
      });
    }

    // the portrait monitor becomes a moving live chat, drawn on a canvas
    const chatMesh = named.chat;
    if (chatMesh && chatMesh.material) {
      chatCanvas = document.createElement('canvas');
      chatCanvas.width = CHAT_W; chatCanvas.height = CHAT_H;
      chatCtx = chatCanvas.getContext('2d');
      chatTex = new THREE.CanvasTexture(chatCanvas);
      chatTex.flipY = false; // glTF UVs
      chatTex.encoding = THREE.sRGBEncoding;
      const m = chatMesh.material;
      if (m.emissiveMap) m.emissiveMap = chatTex;
      if (m.map) m.map = chatTex;
      m.needsUpdate = true;
      for (let i = 0; i < 12; i++) pushChat();
      drawChat(0);
    }

    // the monitor shows her gameplay clip instead of the still frame
    const game = named.game;
    if (game && game.material) {
      video = document.createElement('video');
      Object.assign(video, { src: GAME_VIDEO, muted: true, loop: true, playsInline: true, autoplay: true });
      video.play().catch(() => window.addEventListener('pointerdown', kick, { once: true }));
      videoTex = new THREE.VideoTexture(video);
      videoTex.flipY = false; // glTF UVs
      videoTex.encoding = THREE.sRGBEncoding;
      const ref = game.material.emissiveMap || game.material.map;
      if (ref) {
        ref.image && (videoTex.wrapS = ref.wrapS, videoTex.wrapT = ref.wrapT);
        if (game.material.emissiveMap) game.material.emissiveMap = videoTex;
        if (game.material.map) game.material.map = videoTex;
        game.material.needsUpdate = true;
      }
    }
    onReady();
  }, undefined, (err) => console.error('room model failed to load', err));
  const kick = () => { if (video && video.paused) video.play().catch(() => {}); };
  let onReady = () => {};

  // ---------- interaction ----------
  let yaw = 0, yawVel = 0, pitch = 0, dragging = false, lastX = 0, lastY = 0, moved = 0;
  const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
  const clampZoom = (z) => Math.max(zoomMin, Math.min(zoomMax, z));
  const onWheel = (e) => { e.preventDefault(); zoom = clampZoom(zoom * Math.exp(e.deltaY * 0.0012)); };
  stage.addEventListener('wheel', onWheel, { passive: false });
  const touches = new Map();
  let pinchStart = 0, zoomStart = zoom;
  const pinchDist = () => { const [a, b] = [...touches.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };

  stage.addEventListener('pointerdown', (e) => {
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 2) { pinchStart = pinchDist(); zoomStart = zoom; moved = 99; }
    dragging = true; lastX = e.clientX; lastY = e.clientY; if (touches.size === 1) moved = 0;
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', (e) => {
    if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 2) { zoom = clampZoom(zoomStart * pinchStart / pinchDist()); return; }
    if (!dragging) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    yaw = Math.max(-0.9, Math.min(0.9, yaw + dx * 0.006)); yawVel = dx * 0.006;
    pitch = Math.max(-0.25, Math.min(0.3, pitch + dy * 0.003));
  });
  stage.addEventListener('pointerup', (e) => {
    touches.delete(e.pointerId);
    dragging = touches.size > 0; lastX = e.clientX; lastY = e.clientY;
    if (dragging || moved >= 6 || !model) return;
    const r = stage.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObject(model, true)[0];
    if (hit) tap(hit.object);
  });
  stage.addEventListener('pointercancel', (e) => { touches.delete(e.pointerId); dragging = false; });

  // which tappable thing is this mesh part of? Walk up until a known name turns up.
  function tap(obj) {
    for (let o = obj; o && o !== model; o = o.parent) {
      const n = o.name;
      if (n === 'Character_•_placement' || JETTO_ARMS.has(n)) return say(nextCheer(), named['Character_•_placement'] || o);
      if (n === 'Biscuit_•_floppy-eared_puppy' || n === 'puppy-left' || n === 'puppy-right') return say(pick(WOOF), o);
      if (CATS.has(n) || n === 'flying-cat') return say(pick(MEOW), o);
      if (ART.has(n)) return openArt(o);
    }
  }
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  let li = 0;
  // on the anniversary every other tap is a thank-you line
  const nextCheer = () => { const n = li++; return party && n % 2 === 0 ? PARTY_CHEER[(n / 2) % PARTY_CHEER.length] : CHEER[n % CHEER.length]; };

  // wall art opens large: draw its texture onto a canvas and show that
  function openArt(mesh) {
    const m = mesh.material;
    const tex = m && (m.map || m.emissiveMap);
    const img = tex && tex.image;
    if (!img || !(img.width > 0)) return;
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    c.getContext('2d').drawImage(img, 0, 0);
    lbImg.src = c.toDataURL('image/png');
    lightbox.classList.add('on');
  }
  const closeBox = () => lightbox.classList.remove('on');
  const onKey = (e) => { if (e.key === 'Escape') closeBox(); };
  lightbox.addEventListener('click', closeBox);
  document.addEventListener('keydown', onKey);

  let bubbleTimer;
  let bubbleAnchor = null;
  const bubbleBox = new THREE.Box3(), tmp = new THREE.Vector3();
  function say(text, anchor) {
    bubbleAnchor = anchor || named['Character_•_placement'] || null;
    bubble.textContent = text; bubble.classList.add('on');
    // longer lines stay up longer so they can be read
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => bubble.classList.remove('on'), Math.max(1400, 600 + text.length * 70));
  }

  // the "Awoo Jetto" button: a different line each time (never the same one twice running)
  let lastChat = -1;
  const onWave = () => {
    let i; do { i = Math.floor(Math.random() * CHAT.length); } while (i === lastChat);
    lastChat = i; say(CHAT[i], named['Character_•_placement']);
  };
  btnWave.addEventListener('click', onWave);

  // "Main" sends her to the desk, "Udahan main" brings her back to face the visitor
  function setPlaying(on) {
    atDesk = !!on;
    say(on ? 'Valo kuy!' : 'Udahan dulu~', named['Character_•_placement']);
  }

  // Moves her take forward or backward depending on where she is and where she should be.
  function stepJetto(dt) {
    const sp = dt * (reduce ? 0.5 : 1);
    let t = jettoT;
    const inIdle = t >= T_IDLE_FROM || t <= T_LEAVE;
    if (atDesk) {
      if (t > T_DESK_OUT && t < T_RETURN) t = Math.max(T_DESK_OUT, t - sp); // heading home: turn back to the desk
      else if (t >= T_DESK_IN && t <= T_DESK_OUT) { t += sp; if (t > T_DESK_OUT) t = T_DESK_IN + (t - T_DESK_OUT); } // typing
      else t += sp; // from facing us to the desk, forwards through the take
    } else if (t > T_LEAVE && t < T_DESK_IN) {
      t = Math.max(T_LEAVE, t - sp); // was rolling to the desk: roll back
    } else if (inIdle) {
      t += sp;
      if (t >= jettoLen) t -= jettoLen;
      if (t > T_IDLE_TO && t < T_DESK_IN) t = T_IDLE_FROM + (t - T_IDLE_TO); // stay in the idle stretch
    } else t += sp; // from the desk back to facing us
    if (t >= jettoLen) t -= jettoLen;
    jettoT = t;
    jettoActions.forEach((a) => { a.time = t; });
  }

  // ---------- anniversary decorations ----------
  function addParty(box, size) {
    const group = new THREE.Group();
    scene.add(group); partyObjs.push(group);
    const unit = size.y; // room height, everything below is sized off it

    // balloons float high in the room. Each one, string included, is kept clear of the furniture: every spot is
    // checked against the boxes of the room's meshes and moved up or toward the middle until it is free.
    // The shell (floor, walls) is skipped: its boxes span the whole room.
    const solids = [];
    model.updateMatrixWorld(true);
    model.traverse((o) => {
      if (!o.isMesh) return;
      const bb = new THREE.Box3().setFromObject(o), bs = bb.getSize(new THREE.Vector3());
      const wide = [bs.x / size.x, bs.y / unit, bs.z / size.z].filter((f) => f > 0.6).length;
      if (wide < 2) solids.push(bb);
    });
    const STRING = unit * 0.22;
    const clear = (x, y, z, r) => {
      const ball = new THREE.Sphere(new THREE.Vector3(x, y, z), r * 1.5);
      const str = new THREE.Box3(new THREE.Vector3(x - r * 0.05, y - r * 1.2 - STRING, z - r * 0.05), new THREE.Vector3(x + r * 0.05, y - r, z + r * 0.05));
      return solids.every((bb) => !bb.intersectsSphere(ball) && !bb.intersectsBox(str));
    };
    const balloons = [];
    // the left third of the room is Jetto's desk and PC: no balloons there
    const deskEdge = box.min.x + size.x * 0.32;
    const spots = [[0.38, 0.1, 0.8], [0.48, 0.14, 0.88], [0.64, 0.1, 0.78], [0.88, 0.18, 0.86], [0.9, 0.5, 0.78], [0.74, 0.22, 0.7]];
    spots.forEach(([fx, fz, fy], i) => {
      const r = unit * (0.05 + (i % 3) * 0.007);
      let x = 0, y = 0, z = 0, ok = false;
      // walk the spot toward the room centre, and up, until nothing is in the way
      for (let step = 0; step < 12 && !ok; step++) {
        const k = step * 0.04;
        x = box.min.x + size.x * (fx + (0.5 - fx) * k * 2);
        z = box.min.z + size.z * (fz + (0.5 - fz) * k * 2);
        for (let up = 0; up < 4 && !ok; up++) {
          y = box.min.y + unit * Math.min(0.95, fy + up * 0.05);
          ok = x - r * 1.5 > deskEdge && clear(x, y, z, r);
        }
      }
      if (!ok) return; // no free spot: leave this one out rather than poke through something
      const b = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 16), new THREE.MeshStandardMaterial({
        color: BALLOON_COLORS[i % BALLOON_COLORS.length], roughness: 0.35, metalness: 0,
        emissive: BALLOON_COLORS[i % BALLOON_COLORS.length], emissiveIntensity: 0.25,
      }));
      b.scale.y = 1.22;
      const baseY = y;
      b.position.set(x, baseY, z);
      const string = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -r * 1.2, 0), new THREE.Vector3(0, -r * 1.2 - STRING, 0)]),
        new THREE.LineBasicMaterial({ color: 0xede6ec })
      );
      b.add(string);
      group.add(b);
      balloons.push({ mesh: b, baseY, phase: i * 1.7 });
    });

    // falling confetti inside the room volume
    const N = 160;
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), vel = new Float32Array(N);
    const tint = new THREE.Color();
    for (let i = 0; i < N; i++) {
      pos[i * 3] = box.min.x + Math.random() * size.x;
      pos[i * 3 + 1] = box.min.y + Math.random() * unit * 1.1;
      pos[i * 3 + 2] = box.min.z + Math.random() * size.z;
      tint.setHex(BALLOON_COLORS[i % BALLOON_COLORS.length]);
      col.set([tint.r, tint.g, tint.b], i * 3);
      vel[i] = 0.25 + Math.random() * 0.35;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const confettiPts = new THREE.Points(geo, new THREE.PointsMaterial({ size: unit * 0.014, vertexColors: true, sizeAttenuation: true }));
    confettiPts.frustumCulled = false;
    group.add(confettiPts);

    // party hat: a child of Jetto's own node, so it turns and rolls with her. It is sized and placed from her
    // hair crown, measured in her local space (her node is scaled, so world units would be off).
    const jetto = named['Character_•_placement'];
    let crown = null;
    if (jetto) jetto.traverse((o) => { if (!crown && o.isMesh && /sculpted_crown/.test(o.name)) crown = o; });
    if (jetto && crown) {
      crown.geometry.computeBoundingBox();
      const cb = crown.geometry.boundingBox.clone().applyMatrix4(crown.matrix); // crown is a direct child: matrix = local to Jetto
      const cs = cb.getSize(new THREE.Vector3()), cc = cb.getCenter(new THREE.Vector3());
      const r = Math.min(cs.x, cs.z) * 0.26, h = r * 2.5;
      // pink and white stripes wrapping the cone
      const sc = document.createElement('canvas'); sc.width = 64; sc.height = 128;
      const sx = sc.getContext('2d');
      sx.fillStyle = '#ff8fb1'; sx.fillRect(0, 0, 64, 128);
      sx.fillStyle = '#fff4f8'; for (let y = 8; y < 128; y += 32) sx.fillRect(0, y, 64, 12);
      sx.fillStyle = '#f6c66b'; for (let x = 6; x < 64; x += 16) for (let y = 26; y < 128; y += 32) { sx.beginPath(); sx.arc(x, y, 3, 0, 7); sx.fill(); }
      const stripes = new THREE.CanvasTexture(sc); stripes.encoding = THREE.sRGBEncoding;
      const hat = new THREE.Group();
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 28, 1, true), new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.6, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: stripes, emissiveIntensity: 0.2 }));
      cone.position.y = h / 2;
      const brim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.98, r * 0.16, 10, 28), new THREE.MeshStandardMaterial({ color: 0xfff4f8, roughness: 0.9, emissive: 0xffffff, emissiveIntensity: 0.15 }));
      brim.rotation.x = Math.PI / 2;
      const pom = new THREE.Mesh(new THREE.SphereGeometry(r * 0.3, 14, 10), new THREE.MeshStandardMaterial({ color: 0xf6c66b, roughness: 0.8, emissive: 0xf6c66b, emissiveIntensity: 0.3 }));
      pom.position.y = h + r * 0.15;
      hat.add(cone, brim, pom);
      // on top of the crown between the ears, sunk a little into the hair and tipped to one side
      hat.position.set(cc.x + cs.x * 0.08, cb.max.y - r * 0.35, cc.z);
      hat.rotation.set(0, 0, -0.32);
      jetto.add(hat);
    }

    partyTick = (dt, time) => {
      balloons.forEach((b) => { b.mesh.position.y = b.baseY + Math.sin(time * 0.9 + b.phase) * unit * 0.012; b.mesh.rotation.z = Math.sin(time * 0.7 + b.phase) * 0.06; });
      const p = geo.attributes.position;
      for (let i = 0; i < N; i++) {
        let y = p.getY(i) - vel[i] * dt * unit * 0.25;
        if (y < box.min.y) y += unit * 1.1;
        p.setY(i, y);
        p.setX(i, p.getX(i) + Math.sin(time + i) * dt * unit * 0.01);
      }
      p.needsUpdate = true;
    };
  }

  // ---------- live chat screen ----------
  const rnd = (list) => list[Math.floor(Math.random() * list.length)];
  function pushChat() {
    chatLog.push({ user: rnd(CHAT_USERS), color: rnd(CHAT_COLORS), text: party && Math.random() < 0.55 ? rnd(PARTY_CHAT) : rnd(CHAT_MSGS) });
    if (chatLog.length > 16) chatLog.shift();
    chatScroll = CHAT_ROW; // the log jumps up by one row, then eases back down
  }
  function drawChat(dt) {
    chatScroll = Math.max(0, chatScroll - dt * 160);
    const c = chatCtx;
    c.fillStyle = '#120d1c'; c.fillRect(0, 0, CHAT_W, CHAT_H);
    c.font = '20px monospace'; c.textBaseline = 'middle';
    // newest message sits at the bottom; older ones stack upwards and slide as the log moves
    for (let i = 0; i < chatLog.length; i++) {
      const fromBottom = chatLog.length - 1 - i;
      const y = CHAT_H - 30 - fromBottom * CHAT_ROW + chatScroll;
      if (y < CHAT_HEAD + 10 || y > CHAT_H) continue;
      const m = chatLog[i];
      c.globalAlpha = Math.min(1, (y - CHAT_HEAD) / 90);
      c.fillStyle = m.color; c.fillText(m.user + ':', 14, y - 12);
      c.fillStyle = '#ede6ec'; c.fillText(m.text, 14, y + 12);
    }
    c.globalAlpha = 1;
    c.fillStyle = '#c1a1cf'; c.fillRect(0, 0, CHAT_W, CHAT_HEAD);
    c.fillStyle = '#120d1c'; c.font = 'bold 22px monospace'; c.fillText('LIVE  CHAT', 14, CHAT_HEAD / 2 + 1);
    c.fillStyle = '#ff5d73'; c.beginPath(); c.arc(CHAT_W - 28, CHAT_HEAD / 2, 7, 0, Math.PI * 2); c.fill(); // live dot
    chatTex.needsUpdate = true;
  }

  // ---------- resize ----------
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.fov = w / h < 1.45 ? Math.min(75, 2 * Math.atan(0.46 / (w / h)) * 180 / Math.PI) : 37;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize); ro.observe(stage); resize();

  // ---------- loop ----------
  const clock = new THREE.Clock();
  let rafId = 0;
  function tick() {
    const dt = Math.min(clock.getDelta(), 0.05);
    if (mixer) { stepJetto(dt); mixer.update(dt); }
    if (partyTick) partyTick(dt, clock.elapsedTime);
    if (chatCtx) {
      chatNext -= dt;
      if (chatNext <= 0) { pushChat(); chatNext = (reduce ? 2.4 : 0.8) + Math.random() * 1.1; }
      chatDrawAt += dt;
      if (chatDrawAt >= 1 / 30) { drawChat(chatDrawAt); chatDrawAt = 0; } // 30 fps is plenty for text
    }

    if (!dragging) { yawVel *= 0.9; yaw = Math.max(-0.9, Math.min(0.9, yaw + yawVel)); }
    const baseYaw = Math.PI / 4 + 0.15 + yaw, basePitch = 0.42 + pitch;
    camera.position.set(
      center.x + Math.sin(baseYaw) * Math.cos(basePitch) * zoom,
      center.y + Math.sin(basePitch) * zoom,
      center.z + Math.cos(baseYaw) * Math.cos(basePitch) * zoom
    );
    camera.lookAt(center);

    // the speech bubble rides above whatever was tapped
    if (bubbleAnchor) {
      bubbleBox.setFromObject(bubbleAnchor);
      bubbleBox.getCenter(tmp); tmp.y = bubbleBox.max.y;
      tmp.project(camera);
      bubble.style.left = ((tmp.x * 0.5 + 0.5) * stage.clientWidth) + 'px';
      bubble.style.top = ((-tmp.y * 0.5 + 0.5) * stage.clientHeight) + 'px';
    }

    renderer.render(scene, camera);
    rafId = requestAnimationFrame(tick);
  }
  tick();

  return {
    setPlaying,
    onReady(fn) { onReady = fn; if (model) fn(); },
    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(bubbleTimer);
      window.removeEventListener('pointerdown', kick);
      if (chatTex) chatTex.dispose();
      if (video) { video.pause(); video.removeAttribute('src'); video.load(); }
      ro.disconnect();
      document.removeEventListener('keydown', onKey);
      lightbox.removeEventListener('click', closeBox);
      btnWave.removeEventListener('click', onWave);
      stage.removeEventListener('wheel', onWheel);
      draco.dispose();
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
            ['map', 'emissiveMap'].forEach((k) => m[k] && m[k].dispose());
            m.dispose();
          });
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
