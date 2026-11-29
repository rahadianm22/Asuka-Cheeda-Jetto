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
      if (n === 'Character_•_placement' || JETTO_ARMS.has(n)) return say(CHEER[li++ % CHEER.length], named['Character_•_placement'] || o);
      if (n === 'Biscuit_•_floppy-eared_puppy' || n === 'puppy-left' || n === 'puppy-right') return say(pick(WOOF), o);
      if (CATS.has(n) || n === 'flying-cat') return say(pick(MEOW), o);
      if (ART.has(n)) return openArt(o);
    }
  }
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  let li = 0;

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

  // ---------- live chat screen ----------
  const rnd = (list) => list[Math.floor(Math.random() * list.length)];
  function pushChat() {
    chatLog.push({ user: rnd(CHAT_USERS), color: rnd(CHAT_COLORS), text: rnd(CHAT_MSGS) });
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
