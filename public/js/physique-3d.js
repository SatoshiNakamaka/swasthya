// Swasthya Shareera — Seamless Centerpiece 3D Physique, Floating Icon Dock,
// Live 7-Day Volume Heatmap (Calibrated Anatomy), Streamed GLB Progress & Deterministic Framing

import * as THREE from 'https://esm.sh/three@0.170.0';
import { OrbitControls } from 'https://esm.sh/three@0.170.0/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'https://esm.sh/three@0.170.0/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'https://esm.sh/three@0.170.0/examples/jsm/environments/RoomEnvironment.js';
import {
  MUSCLE_ATLAS,
  MUSCLE_IDS,
  resolveMuscleId,
  getAllWeeklyMuscleStats,
  getWeeklyMuscleStats
} from './muscle-data.js';
import { showGlobalErrorBanner } from './error-codes.js';

const PROFILE_KEYS = ['swasthya_profile_v1', 'desi_akhada_profile_v1'];
const MODE_STORAGE_KEY = 'swasthya_shareera_view_mode_v1';

// Flip to -1 if a generated single-mesh GLB faces -Z (front/back muscles swapped)
const GLB_FRONT_Z = {
  male: 1,
  female: 1
};

const DEFAULT_BOUNDS = { x: 1.02, y: 1.82, z: 0.52 };

let physiqueInstance = null;

function emitBootProgress(percent, status) {
  window.dispatchEvent(
    new CustomEvent('swasthya:3d-progress', {
      detail: { percent: Math.max(0, Math.min(100, Math.round(percent))), status }
    })
  );
}

function emitBootReady(detail = {}) {
  window.__swasthya3DReady = true;
  window.dispatchEvent(new CustomEvent('swasthya:3d-ready', { detail }));
}

function getProfileGender() {
  for (const key of PROFILE_KEYS) {
    try {
      const rawJson = localStorage.getItem(key);
      if (!rawJson) continue;
      const prof = JSON.parse(rawJson);
      const raw = String(prof?.gender || prof?.sex || '').toLowerCase();
      if (raw.startsWith('f')) return 'female';
      if (raw.startsWith('m')) return 'male';
    } catch {
      // ignore malformed profile entry
    }
  }
  return 'male';
}

function getThemePalette() {
  const dark = document.documentElement.dataset.theme === 'dark';
  if (dark) {
    return {
      baseColor: 0x2c2825,
      muscleColor: 0x3b3531,
      hoverColor: 0xf06529,
      selectColor: 0xfb923c,
      pedestalColor: 0xef6228,
      heatmap: {
        neglected: 0x526072,
        building: 0xd99b26,
        optimal: 0xef6228
      },
      keyLight: 0xfff3e0,
      rimLight: 0xef6228,
      fillLight: 0x7c8aa6,
      ambientIntensity: 0.78,
      envIntensity: 0.58
    };
  }
  return {
    baseColor: 0xd7cdc0,
    muscleColor: 0xc5b7a6,
    hoverColor: 0xc2410c,
    selectColor: 0x9a3412,
    pedestalColor: 0xc2410c,
    heatmap: {
      neglected: 0x64748b,
      building: 0xc98212,
      optimal: 0xc2410c
    },
    keyLight: 0xfff8ee,
    rimLight: 0xd9531e,
    fillLight: 0x9fb8d1,
    ambientIntensity: 0.86,
    envIntensity: 0.68
  };
}

function createPedestalRing(palette) {
  const group = new THREE.Group();

  const ringGeo = new THREE.TorusGeometry(0.46, 0.007, 12, 72);
  const ringMat = new THREE.MeshStandardMaterial({
    color: palette.pedestalColor,
    emissive: palette.pedestalColor,
    emissiveIntensity: 0.28,
    roughness: 0.4,
    transparent: true,
    opacity: 0.68
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.rotation.x = Math.PI / 2;
  group.add(ringMesh);

  const outerGeo = new THREE.TorusGeometry(0.6, 0.003, 8, 72);
  const outerMat = new THREE.MeshStandardMaterial({
    color: palette.pedestalColor,
    emissive: palette.pedestalColor,
    emissiveIntensity: 0.15,
    roughness: 0.5,
    transparent: true,
    opacity: 0.3
  });
  const outerMesh = new THREE.Mesh(outerGeo, outerMat);
  outerMesh.rotation.x = Math.PI / 2;
  group.add(outerMesh);

  return { ringMesh: group, ringMat, extraMats: [outerMat] };
}

// Calibrated 14-zone anatomical classifier (ny: 0 = soles, 1 = crown; ax = |x|/height; nz = front-facing normal)
function classifySingleMeshVertex(ny, ax, nz) {
  // Exclude head/hair-bun above neck base and feet/ankles at bottom
  if (ny > 0.865 || ny < 0.070) return null;

  // 1. ARMS & HANDS (checked first by lateral distance ax so limbs stay cleanly separated from torso)
  if (ny >= 0.765 && ny <= 0.860 && ax >= 0.095) {
    return 'shoulders';
  }
  if (ny >= 0.650 && ny < 0.765 && ax >= 0.118) {
    return nz >= -0.05 ? 'biceps' : 'triceps';
  }
  if (ny >= 0.545 && ny < 0.650 && ax >= 0.142) {
    return 'forearms';
  }
  // Explicit hand / wrist / palm exclusion zone in A-pose
  if (ny >= 0.360 && ny < 0.545 && ax >= 0.135) {
    return null;
  }

  // 2. UPPER TRAPS & NECK LINE (exclude front throat/chin)
  if (ny >= 0.805 && ny <= 0.865) {
    if (ax < 0.048 && nz > 0.15) return null;
    return 'traps';
  }

  // 3. CHEST, MID-TRAPS & UPPER LATS (chest terminates cleanly at lower pec line above upper abs)
  if (ny >= 0.705 && ny < 0.805) {
    if (nz >= 0.08) return 'chest';
    if (ny >= 0.760 && ax < 0.075) return 'traps';
    return 'lats';
  }

  // 4. LOWER LATS & UPPER CORE TRANSITION
  if (ny >= 0.665 && ny < 0.705) {
    if (nz < -0.05) return 'lats';
    if (ax >= 0.064 && nz < 0.62) return 'obliques';
    return 'abs';
  }

  // 5. MID CORE, OBLIQUES & LOWER BACK (ERECTORS)
  if (ny >= 0.575 && ny < 0.665) {
    if (nz < -0.20) return 'lower_back';
    if (ax >= 0.064 && nz < 0.62) return 'obliques';
    return 'abs';
  }

  // 6. LOWER ABS & UPPER GLUTES
  if (ny >= 0.525 && ny < 0.575) {
    if (nz < -0.08) return 'glutes';
    if (ax >= 0.066 && nz < 0.55) return 'obliques';
    return 'abs';
  }

  // 7. LOWER GLUTES & UPPER QUADS
  if (ny >= 0.475 && ny < 0.525) {
    return nz < -0.08 ? 'glutes' : 'quads';
  }

  // 8. THIGHS (QUADS & HAMSTRINGS)
  if (ny >= 0.280 && ny < 0.475) {
    return nz >= -0.05 ? 'quads' : 'hamstrings';
  }

  // 9. CALVES
  return 'calves';
}

function attachMuscleOverlayShader(material) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec3 aZoneColor;\nattribute float aZoneWeight;\nvarying vec3 vZoneColor;\nvarying float vZoneWeight;'
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvZoneColor = aZoneColor;\nvZoneWeight = aZoneWeight;'
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vZoneColor;\nvarying float vZoneWeight;'
      )
      .replace(
        '#include <map_fragment>',
        '#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vZoneColor, clamp(vZoneWeight * 0.56, 0.0, 0.74));'
      )
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vZoneColor * (vZoneWeight * 0.34);'
      );
  };

  material.customProgramCacheKey = () => 'swasthya-muscle-heatmap-v2';
  material.needsUpdate = true;
}

function buildSculptedPhysique(gender, palette) {
  const isFemale = gender === 'female';
  const root = new THREE.Group();
  const muscleMeshes = [];
  const allMaterials = [];

  const baseMat = new THREE.MeshStandardMaterial({
    color: palette.baseColor,
    roughness: 0.62,
    metalness: 0.06
  });
  allMaterials.push(baseMat);

  const muscleMatMap = new Map();
  function getMuscleMaterial(muscleId) {
    if (!muscleMatMap.has(muscleId)) {
      const m = new THREE.MeshStandardMaterial({
        color: palette.muscleColor,
        emissive: 0x000000,
        emissiveIntensity: 0,
        roughness: 0.52,
        metalness: 0.08
      });
      muscleMatMap.set(muscleId, m);
      allMaterials.push(m);
    }
    return muscleMatMap.get(muscleId);
  }

  function addPart(geom, { pos = [0, 0, 0], scale = [1, 1, 1], rot = [0, 0, 0], muscleId = null }) {
    const mat = muscleId ? getMuscleMaterial(muscleId) : baseMat;
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.scale.set(scale[0], scale[1], scale[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    if (muscleId) {
      mesh.userData.muscleId = muscleId;
      muscleMeshes.push(mesh);
    }
    root.add(mesh);
    return mesh;
  }

  function addMirror(geom, opts) {
    const [x, y, z] = opts.pos;
    const [rx, ry, rz] = opts.rot || [0, 0, 0];
    addPart(geom, { ...opts, pos: [x, y, z], rot: [rx, ry, rz] });
    addPart(geom, { ...opts, pos: [-x, y, z], rot: [rx, -ry, -rz] });
  }

  const sphere = new THREE.SphereGeometry(1, 28, 22);
  const capsule = new THREE.CapsuleGeometry(1, 1.2, 12, 22);

  const shW = isFemale ? 0.25 : 0.305;
  const chestW = isFemale ? 0.175 : 0.21;
  const waistW = isFemale ? 0.145 : 0.175;
  const hipW = isFemale ? 0.195 : 0.165;
  const legX = isFemale ? 0.125 : 0.12;
  const armS = isFemale ? 0.82 : 1.0;

  addPart(sphere, { pos: [0, 1.66, 0.01], scale: [0.115, 0.145, 0.125] });
  addPart(new THREE.CylinderGeometry(0.056, 0.068, 0.14, 20), { pos: [0, 1.49, -0.005] });
  addPart(sphere, { pos: [0, 1.22, -0.01], scale: [chestW * 0.98, 0.23, 0.135] });
  addPart(sphere, { pos: [0, 0.94, 0], scale: [waistW * 0.92, 0.16, 0.11] });
  addPart(sphere, { pos: [0, 0.78, -0.01], scale: [hipW * 0.98, 0.13, 0.125] });
  addMirror(sphere, { pos: [legX, 0.35, 0.015], scale: [0.062, 0.065, 0.065] });
  addMirror(sphere, { pos: [legX, 0.04, 0.055], scale: [0.052, 0.036, 0.115] });
  addMirror(sphere, { pos: [shW + 0.105, 0.72, 0.03], scale: [0.038 * armS, 0.068 * armS, 0.045 * armS], rot: [0, 0, -0.06] });

  addMirror(sphere, {
    muscleId: 'chest',
    pos: [isFemale ? 0.088 : 0.102, isFemale ? 1.255 : 1.275, isFemale ? 0.118 : 0.112],
    scale: isFemale ? [0.088, 0.078, 0.068] : [0.112, 0.086, 0.062],
    rot: [0.12, 0.24, -0.08]
  });
  addMirror(sphere, {
    muscleId: 'shoulders',
    pos: [shW, 1.335, 0.0],
    scale: [0.084 * armS, 0.095 * armS, 0.086 * armS],
    rot: [0, 0, -0.22]
  });
  addMirror(capsule, {
    muscleId: 'traps',
    pos: [0.095, 1.41, -0.045],
    scale: [0.055, 0.085, 0.052],
    rot: [0.18, 0, 0.92]
  });
  addPart(sphere, {
    muscleId: 'traps',
    pos: [0, 1.34, -0.105],
    scale: [isFemale ? 0.11 : 0.14, 0.105, 0.055]
  });
  addMirror(sphere, {
    muscleId: 'lats',
    pos: [isFemale ? 0.135 : 0.168, 1.18, -0.075],
    scale: [isFemale ? 0.085 : 0.108, 0.185, 0.075],
    rot: [0.08, -0.42, 0.22]
  });
  addMirror(capsule, {
    muscleId: 'lower_back',
    pos: [0.056, 0.97, -0.092],
    scale: [0.048, 0.095, 0.044],
    rot: [-0.08, 0, -0.06]
  });

  const abRows = [
    { y: 1.12, s: [0.054, 0.046, 0.036] },
    { y: 1.03, s: [0.052, 0.045, 0.036] },
    { y: 0.94, s: [0.048, 0.046, 0.034] }
  ];
  for (const row of abRows) {
    addMirror(sphere, {
      muscleId: 'abs',
      pos: [0.048, row.y, 0.108],
      scale: isFemale ? [row.s[0] * 0.86, row.s[1] * 0.92, row.s[2] * 0.85] : row.s
    });
  }
  addPart(sphere, {
    muscleId: 'abs',
    pos: [0, 0.855, 0.1],
    scale: [isFemale ? 0.072 : 0.082, 0.055, 0.038]
  });
  addMirror(capsule, {
    muscleId: 'obliques',
    pos: [waistW * 0.96, 0.985, 0.025],
    scale: [0.046, 0.095, 0.068],
    rot: [0, 0.25, isFemale ? 0.18 : 0.08]
  });
  addMirror(capsule, {
    muscleId: 'biceps',
    pos: [shW + 0.052, 1.135, 0.028],
    scale: [0.047 * armS, 0.095, 0.048 * armS],
    rot: [0.05, 0, -0.14]
  });
  addMirror(capsule, {
    muscleId: 'triceps',
    pos: [shW + 0.054, 1.14, -0.026],
    scale: [0.049 * armS, 0.105, 0.05 * armS],
    rot: [-0.04, 0, -0.14]
  });
  addMirror(capsule, {
    muscleId: 'forearms',
    pos: [shW + 0.088, 0.895, 0.015],
    scale: [0.042 * armS, 0.108, 0.044 * armS],
    rot: [0.1, 0, -0.11]
  });
  addMirror(sphere, {
    muscleId: 'glutes',
    pos: [isFemale ? 0.098 : 0.088, 0.74, isFemale ? -0.096 : -0.082],
    scale: isFemale ? [0.108, 0.118, 0.102] : [0.098, 0.105, 0.088],
    rot: [0.1, -0.15, 0]
  });
  addMirror(capsule, {
    muscleId: 'quads',
    pos: [legX + 0.008, 0.545, 0.036],
    scale: isFemale ? [0.082, 0.155, 0.076] : [0.088, 0.158, 0.082],
    rot: [0.03, 0, 0.04]
  });
  addMirror(capsule, {
    muscleId: 'hamstrings',
    pos: [legX, 0.54, -0.038],
    scale: isFemale ? [0.076, 0.15, 0.07] : [0.08, 0.152, 0.074],
    rot: [-0.04, 0, 0.03]
  });
  addMirror(capsule, {
    muscleId: 'calves',
    pos: [legX, 0.2, -0.022],
    scale: isFemale ? [0.052, 0.122, 0.056] : [0.058, 0.125, 0.062],
    rot: [-0.06, 0, -0.02]
  });

  const { ringMesh, ringMat, extraMats } = createPedestalRing(palette);
  ringMesh.position.y = 0.005;
  allMaterials.push(ringMat, ...extraMats);
  root.add(ringMesh);
  root.position.y = -0.9;

  return {
    mode: 'procedural',
    root,
    boundsSize: { x: 0.96, y: 1.82, z: 0.48 },
    muscleMeshes,
    muscleMatMap,
    baseMat,
    ringMat,
    extraRingMats: extraMats,
    allMaterials,
    singleMeshZoneTargets: []
  };
}

async function fetchGlbBuffer(gender, reportProgress) {
  const candidates = [
    `./models/${gender}-physique.glb`,
    `/models/${gender}-physique.glb`
  ];

  for (const url of candidates) {
    try {
      const res = await fetch(url, { method: 'GET' });
      if (!res.ok) continue;
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (ct.includes('text/html') || ct.includes('application/json')) continue;

      const totalBytes = Number(res.headers.get('content-length')) || 0;

      if (res.body && totalBytes > 0 && typeof res.body.getReader === 'function') {
        const reader = res.body.getReader();
        const chunks = [];
        let received = 0;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          received += value.byteLength;
          if (reportProgress) {
            const pct = 22 + Math.min(62, (received / totalBytes) * 62);
            emitBootProgress(pct, 'Downloading 3D Shareera model...');
          }
        }

        const merged = new Uint8Array(received);
        let offset = 0;
        for (const chunk of chunks) {
          merged.set(chunk, offset);
          offset += chunk.byteLength;
        }
        if (merged.byteLength >= 64) {
          return { url, buffer: merged.buffer };
        }
      } else {
        if (reportProgress) emitBootProgress(52, 'Downloading 3D Shareera model...');
        const buffer = await res.arrayBuffer();
        if (buffer.byteLength >= 64) {
          if (reportProgress) emitBootProgress(82, 'Mapping 14 anatomical muscle zones...');
          return { url, buffer };
        }
      }
    } catch {
      // Try next candidate
    }
  }
  return null;
}

async function tryLoadCustomGlb(gender, palette, reportProgress) {
  const fetched = await fetchGlbBuffer(gender, reportProgress);
  if (!fetched) {
    console.warn(`[Shareera 3D] GLB not found for "${gender}" at ./models/${gender}-physique.glb — using fallback.`);
    return null;
  }

  try {
    if (reportProgress) emitBootProgress(86, 'Mapping 14 anatomical muscle zones...');
    const loader = new GLTFLoader();
    const gltf = await new Promise((resolve, reject) => {
      loader.parse(fetched.buffer, '', resolve, reject);
    });

    const modelScene = gltf.scene;
    const wrapper = new THREE.Group();
    wrapper.add(modelScene);

    modelScene.updateMatrixWorld(true);
    const rawBox = new THREE.Box3().setFromObject(modelScene);
    const rawSize = new THREE.Vector3();
    const rawCenter = new THREE.Vector3();
    rawBox.getSize(rawSize);
    rawBox.getCenter(rawCenter);

    const targetHeight = 1.82;
    const scale = targetHeight / Math.max(rawSize.y, 0.001);
    modelScene.scale.setScalar(scale);
    modelScene.position.set(
      -rawCenter.x * scale,
      -rawBox.min.y * scale - targetHeight / 2,
      -rawCenter.z * scale
    );
    wrapper.updateMatrixWorld(true);

    const meshes = [];
    let namedMuscleCount = 0;
    modelScene.traverse((obj) => {
      if (!obj.isMesh) return;
      meshes.push(obj);
      if (resolveMuscleId(obj.name) || resolveMuscleId(obj.parent?.name)) {
        namedMuscleCount++;
      }
    });

    const allMaterials = [];
    const muscleMeshes = [];
    const muscleMatMap = new Map();
    const singleMeshZoneTargets = [];

    const normBox = new THREE.Box3().setFromObject(modelScene);
    const normSize = new THREE.Vector3();
    const normCenter = new THREE.Vector3();
    normBox.getSize(normSize);
    normBox.getCenter(normCenter);
    const frontSign = GLB_FRONT_Z[gender] ?? 1;

    if (namedMuscleCount >= 3) {
      for (const mesh of meshes) {
        const muscleId = resolveMuscleId(mesh.name) || resolveMuscleId(mesh.parent?.name);
        const origMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        const hasTexture = Boolean(origMat?.map);

        if (muscleId) {
          let mat = muscleMatMap.get(muscleId);
          if (!mat) {
            mat = hasTexture
              ? origMat.clone()
              : new THREE.MeshStandardMaterial({
                  color: palette.muscleColor,
                  roughness: 0.52,
                  metalness: 0.08
                });
            mat.userData.preserveTexture = hasTexture;
            muscleMatMap.set(muscleId, mat);
            allMaterials.push(mat);
          }
          mesh.material = mat;
          mesh.userData.muscleId = muscleId;
          muscleMeshes.push(mesh);
        } else if (origMat) {
          allMaterials.push(origMat);
        }
      }
    } else {
      const vPos = new THREE.Vector3();
      const vNorm = new THREE.Vector3();
      const normalMat = new THREE.Matrix3();

      for (const mesh of meshes) {
        const geom = mesh.geometry;
        const posAttr = geom.getAttribute('position');
        if (!posAttr) continue;

        if (!geom.getAttribute('normal')) {
          geom.computeVertexNormals();
        }
        const normAttr = geom.getAttribute('normal');
        const count = posAttr.count;
        const vertexMuscles = new Array(count);
        const zoneColorArray = new Float32Array(count * 3);
        const zoneWeightArray = new Float32Array(count);

        normalMat.getNormalMatrix(mesh.matrixWorld);

        for (let i = 0; i < count; i++) {
          vPos.fromBufferAttribute(posAttr, i).applyMatrix4(mesh.matrixWorld);
          vNorm.fromBufferAttribute(normAttr, i).applyMatrix3(normalMat).normalize();

          const ny = (vPos.y - normBox.min.y) / Math.max(normSize.y, 0.001);
          const ax = Math.abs(vPos.x - normCenter.x) / Math.max(normSize.y, 0.001);
          const nz = vNorm.z * frontSign;

          vertexMuscles[i] = classifySingleMeshVertex(ny, ax, nz);
        }

        const zoneColorAttr = new THREE.BufferAttribute(zoneColorArray, 3);
        const zoneWeightAttr = new THREE.BufferAttribute(zoneWeightArray, 1);
        zoneColorAttr.setUsage(THREE.DynamicDrawUsage);
        zoneWeightAttr.setUsage(THREE.DynamicDrawUsage);
        geom.setAttribute('aZoneColor', zoneColorAttr);
        geom.setAttribute('aZoneWeight', zoneWeightAttr);

        const origMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        const mat = origMat ? origMat.clone() : new THREE.MeshStandardMaterial({ color: palette.baseColor, roughness: 0.6 });
        if (mat.isMeshStandardMaterial) {
          mat.roughness = Math.max(mat.roughness ?? 0.6, 0.55);
        }
        attachMuscleOverlayShader(mat);
        mesh.material = mat;
        mesh.userData.vertexMuscles = vertexMuscles;

        allMaterials.push(mat);
        muscleMeshes.push(mesh);
        singleMeshZoneTargets.push({
          mesh,
          vertexMuscles,
          zoneColorAttr,
          zoneWeightAttr,
          lastPaintKey: ''
        });
      }
    }

    const { ringMesh, ringMat, extraMats } = createPedestalRing(palette);
    ringMesh.position.y = normBox.min.y + 0.004;
    allMaterials.push(ringMat, ...extraMats);
    wrapper.add(ringMesh);

    if (reportProgress) emitBootProgress(94, 'Calibrating lighting & shaders...');

    return {
      mode: namedMuscleCount >= 3 ? 'glb-segmented' : 'glb-single',
      root: wrapper,
      boundsSize: {
        x: Math.max(normSize.x, 0.92),
        y: Math.max(normSize.y, targetHeight),
        z: Math.max(normSize.z, 0.45)
      },
      muscleMeshes,
      muscleMatMap,
      baseMat: null,
      ringMat,
      extraRingMats: extraMats,
      allMaterials,
      singleMeshZoneTargets
    };
  } catch (err) {
    console.error(`[Shareera 3D] Failed to parse GLB (${fetched.url}):`, err);
    return null;
  }
}

function createMuscleInspectorSheet() {
  const existing = document.getElementById('muscleInspectorSheet');
  if (existing) existing.remove();

  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  backdrop.id = 'muscleInspectorSheet';
  backdrop.setAttribute('aria-hidden', 'true');

  backdrop.innerHTML = `
    <div class="focus-sheet sheet-muscle" role="dialog" aria-modal="true" aria-label="Muscle Details">
      <div class="sheet-grab" aria-hidden="true"></div>
      <div class="sheet-head">
        <div>
          <span class="angle-badge" id="miDesiName">Shareera • Muscle</span>
          <h2 class="sheet-title" id="miTitle">Muscle Group</h2>
        </div>
        <button type="button" class="sb-close-btn" id="miCloseBtn" aria-label="Close">✕</button>
      </div>
      <div class="sheet-body">
        <div class="muscle-meta-grid">
          <div class="muscle-stat-box">
            <strong id="miWeeklySets">0</strong>
            <span>Sets (7 Days)</span>
          </div>
          <div class="muscle-stat-box">
            <strong id="miWeeklyTarget">10–16</strong>
            <span>Weekly Target</span>
          </div>
          <div class="muscle-stat-box">
            <strong id="miLastTrained">—</strong>
            <span>Last Trained</span>
          </div>
        </div>

        <div class="muscle-info-block">
          <h4>Primary Function</h4>
          <p id="miRole"></p>
        </div>

        <div class="muscle-info-block">
          <h4>Key Form Cue & Biomechanics</h4>
          <p id="miCue"></p>
          <div class="muscle-cue-meta">
            <span class="muscle-tempo-pill" id="miTempo">Tempo 3-1-X</span>
            <span id="miFault"></span>
          </div>
        </div>

        <div class="muscle-info-block">
          <h4>Top Movements (Tap to Quick Log)</h4>
          <div class="muscle-ex-chips" id="miExerciseChips"></div>
        </div>

        <div class="muscle-popup-actions">
          <button type="button" class="btn btn-primary" id="miQuickLogBtn">+ Log Set</button>
          <button type="button" class="btn btn-ghost" id="miBrowseBtn">Exercise Library</button>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(backdrop);
  return backdrop;
}

export function initPhysique3D() {
  if (physiqueInstance) return physiqueInstance;

  const mount = document.getElementById('physiqueCanvasMount');
  const stageHost = document.getElementById('physiqueStageHost');
  const placeholder = document.getElementById('physiquePlaceholder');
  const homeView = document.getElementById('homeView');

  if (!mount || !stageHost) {
    console.error('[Shareera 3D] Missing #physiqueCanvasMount or #physiqueStageHost in index.html.');
    emitBootReady({ mode: 'missing-mount' });
    return null;
  }

  if (placeholder) placeholder.hidden = true;

  let viewMode = 'inspect';
  try {
    const savedMode = localStorage.getItem(MODE_STORAGE_KEY);
    if (savedMode === 'heatmap' || savedMode === 'inspect') {
      viewMode = savedMode;
    }
  } catch {
    viewMode = 'inspect';
  }

  const modeToggleBtn = document.getElementById('shareeraModeToggleBtn');
  const spinToggleBtn = document.getElementById('physiqueSpinToggleBtn');
  const genderToggleBtn = document.getElementById('shareeraGenderToggleBtn');
  const genderBadge = document.getElementById('homeGenderBadge');

  let hoverChip = mount.querySelector('.physique-hover-chip');
  if (!hoverChip) {
    hoverChip = document.createElement('div');
    hoverChip.className = 'physique-hover-chip';
    mount.appendChild(hoverChip);
  }

  let heatmapBar = mount.querySelector('.physique-heatmap-bar');
  if (!heatmapBar) {
    heatmapBar = document.createElement('div');
    heatmapBar.className = 'physique-heatmap-bar';
    heatmapBar.innerHTML = `
      <div class="hm-legend">
        <span class="hm-item"><i class="hm-dot neglected"></i>0 sets</span>
        <span class="hm-item"><i class="hm-dot building"></i>Building</span>
        <span class="hm-item"><i class="hm-dot optimal"></i>Target hit</span>
      </div>
      <span class="hm-summary" id="shareeraHeatmapSummary">0/14 trained (7d)</span>
    `;
    mount.appendChild(heatmapBar);
  }
  const heatmapSummaryEl = heatmapBar.querySelector('#shareeraHeatmapSummary');

  const focusTrainedBadge = document.getElementById('homeFocusTrainedBadge');
  const focusBarsHost = document.getElementById('homeFocusBars');
  const focusMissedWrap = document.getElementById('homeFocusMissedWrap');
  const focusMissedChips = document.getElementById('homeFocusMissedChips');
  const homeOpenGraphsLink = document.getElementById('homeOpenGraphsLink');

  homeOpenGraphsLink?.addEventListener('click', () => {
    document.getElementById('openAnalyticsBtn')?.click();
  });

  const sheet = createMuscleInspectorSheet();
  const miDesiName = sheet.querySelector('#miDesiName');
  const miTitle = sheet.querySelector('#miTitle');
  const miWeeklySets = sheet.querySelector('#miWeeklySets');
  const miWeeklyTarget = sheet.querySelector('#miWeeklyTarget');
  const miLastTrained = sheet.querySelector('#miLastTrained');
  const miRole = sheet.querySelector('#miRole');
  const miCue = sheet.querySelector('#miCue');
  const miTempo = sheet.querySelector('#miTempo');
  const miFault = sheet.querySelector('#miFault');
  const miExerciseChips = sheet.querySelector('#miExerciseChips');
  const miQuickLogBtn = sheet.querySelector('#miQuickLogBtn');
  const miBrowseBtn = sheet.querySelector('#miBrowseBtn');
  const miCloseBtn = sheet.querySelector('#miCloseBtn');

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (err) {
    console.error('[Shareera 3D] WebGL initialization failed:', err);
    if (placeholder) placeholder.hidden = false;
    showGlobalErrorBanner('SW-3D-302', 8000);
    emitBootReady({ mode: 'webgl-unavailable' });
    return null;
  }

  emitBootProgress(18, 'Initializing 3D Shareera stage...');

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  mount.appendChild(renderer.domElement);

  const scene = new THREE.Scene();

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();

  const CAMERA_FOV = 34;
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.1, 30);
  camera.position.set(0, 0.06, 3.65);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.minPolarAngle = Math.PI * 0.34;
  controls.maxPolarAngle = Math.PI * 0.64;
  controls.target.set(0, 0.0, 0);

  let palette = getThemePalette();
  scene.environmentIntensity = palette.envIntensity;

  const ambientLight = new THREE.AmbientLight(0xffffff, palette.ambientIntensity);
  const keyLight = new THREE.DirectionalLight(palette.keyLight, 1.35);
  keyLight.position.set(2.4, 3.6, 3.2);

  const fillLight = new THREE.DirectionalLight(palette.fillLight, 0.6);
  fillLight.position.set(-2.8, 1.4, 2.0);

  const rimLight = new THREE.DirectionalLight(palette.rimLight, 1.05);
  rimLight.position.set(-1.6, 2.2, -3.2);

  scene.add(ambientLight, keyLight, fillLight, rimLight);

  const turntable = new THREE.Group();
  scene.add(turntable);

  let activeRig = null;
  let currentGender = stageHost.dataset.gender || getProfileGender();
  let hoveredMuscleId = null;
  let selectedMuscleId = null;
  let userPausedSpin = false;
  let isDragging = false;
  let isPopupOpen = false;
  let activeMuscleObj = null;
  let weeklySnapshot = getAllWeeklyMuscleStats();
  let initialBootSignaled = false;
  let lastValidWidth = 0;
  let lastValidHeight = 0;

  function syncDockState() {
    const isHeatmap = viewMode === 'heatmap';

    if (modeToggleBtn) {
      modeToggleBtn.classList.toggle('active', isHeatmap);
      modeToggleBtn.setAttribute('aria-pressed', String(isHeatmap));
      modeToggleBtn.dataset.tooltip = isHeatmap ? 'Switch to Inspect Mode' : '7-Day Volume Heatmap';
    }

    if (spinToggleBtn) {
      spinToggleBtn.classList.toggle('is-paused', userPausedSpin);
      spinToggleBtn.setAttribute('aria-pressed', String(userPausedSpin));
      spinToggleBtn.dataset.tooltip = userPausedSpin ? 'Resume Turntable' : 'Pause Turntable';
    }

    if (genderToggleBtn) {
      genderToggleBtn.dataset.gender = currentGender;
      genderToggleBtn.dataset.tooltip =
        currentGender === 'female' ? 'Switch to Male Model' : 'Switch to Female Model';
    }

    if (genderBadge) {
      genderBadge.textContent = currentGender === 'female' ? 'Female Model' : 'Male Model';
    }
    stageHost.dataset.gender = currentGender;

    mount.classList.toggle('heatmap-active', isHeatmap);
    if (heatmapBar) heatmapBar.hidden = !isHeatmap;
  }

  function renderRightRailFocusCard() {
    if (!focusBarsHost) return;
    const { byMuscle, trainedCount, undertrained } = weeklySnapshot;

    if (focusTrainedBadge) {
      focusTrainedBadge.textContent = `${trainedCount} / ${MUSCLE_IDS.length}`;
    }

    const trainedList = MUSCLE_IDS
      .map((id) => ({ id, info: MUSCLE_ATLAS[id], stat: byMuscle[id] }))
      .filter((item) => item.stat.sets > 0)
      .sort((a, b) => b.stat.sets - a.stat.sets)
      .slice(0, 4);

    focusBarsHost.innerHTML = '';
    if (!trainedList.length) {
      focusBarsHost.innerHTML =
        '<p class="focus-empty-hint">No sets logged in the last 7 days. Tap any muscle on the 3D model or log a workout to track weekly balance.</p>';
    } else {
      for (const item of trainedList) {
        const pct = Math.min(100, Math.round((item.stat.sets / Math.max(1, item.info.targetMin)) * 100));
        const shortName = item.info.name.replace(/\s*\(.+?\)/, '');
        const row = document.createElement('div');
        row.className = 'focus-bar-row';
        row.title = `Inspect ${item.info.name}`;
        row.innerHTML = `
          <div class="focus-bar-meta">
            <strong>${shortName}</strong>
            <span>${item.stat.sets} / ${item.info.targetMin} sets</span>
          </div>
          <div class="focus-bar-track">
            <i class="${item.stat.status === 'building' ? 'is-building' : ''}" style="width:${pct}%"></i>
          </div>
        `;
        row.addEventListener('click', () => openMuscleSheet(item.id));
        focusBarsHost.appendChild(row);
      }
    }

    if (focusMissedChips && focusMissedWrap) {
      if (!undertrained.length) {
        focusMissedWrap.hidden = true;
      } else {
        focusMissedWrap.hidden = false;
        focusMissedChips.innerHTML = '';
        for (const id of undertrained.slice(0, 4)) {
          const info = MUSCLE_ATLAS[id];
          if (!info) continue;
          const chip = document.createElement('button');
          chip.type = 'button';
          chip.className = 'focus-missed-chip';
          chip.textContent = info.name.replace(/\s*\(.+?\)/, '');
          chip.addEventListener('click', () => openMuscleSheet(id));
          focusMissedChips.appendChild(chip);
        }
      }
    }
  }

  function refreshWeeklySnapshot() {
    weeklySnapshot = getAllWeeklyMuscleStats();
    if (heatmapSummaryEl) {
      const { trainedCount, undertrained } = weeklySnapshot;
      if (trainedCount === 0) {
        heatmapSummaryEl.textContent = '0/14 trained • Log a set to light up';
      } else if (undertrained.length === 0) {
        heatmapSummaryEl.textContent = '14/14 groups trained (7d)';
      } else {
        const sample = undertrained
          .slice(0, 3)
          .map((id) => MUSCLE_ATLAS[id]?.name.split(' ')[0] || id)
          .join(', ');
        heatmapSummaryEl.textContent = `${trainedCount}/14 trained • Missed: ${sample}`;
      }
    }
    renderRightRailFocusCard();
  }

  function setViewMode(nextMode) {
    viewMode = nextMode === 'heatmap' ? 'heatmap' : 'inspect';
    try {
      localStorage.setItem(MODE_STORAGE_KEY, viewMode);
    } catch {
      // ignore
    }
    syncDockState();
    refreshWeeklySnapshot();
    applyHighlightColors();
  }

  function disposeActiveRig() {
    if (!activeRig) return;
    turntable.remove(activeRig.root);
    activeRig.root.traverse((obj) => {
      if (obj.isMesh && obj.geometry) obj.geometry.dispose();
    });
    for (const mat of activeRig.allMaterials || []) {
      if (!mat) continue;
      mat.map?.dispose?.();
      mat.normalMap?.dispose?.();
      mat.roughnessMap?.dispose?.();
      mat.metalnessMap?.dispose?.();
      mat.dispose?.();
    }
    activeRig = null;
  }

  const tmpColor = new THREE.Color();

  function resolveZoneVisual(muscleId) {
    if (!muscleId) return null;

    if (muscleId === selectedMuscleId) {
      return { hex: palette.selectColor, weight: 0.96 };
    }
    if (muscleId === hoveredMuscleId) {
      return { hex: palette.hoverColor, weight: 0.82 };
    }
    if (viewMode !== 'heatmap') {
      return null;
    }

    const stat = weeklySnapshot.byMuscle[muscleId];
    if (!stat || stat.status === 'neglected') {
      return { hex: palette.heatmap.neglected, weight: 0.36 };
    }
    if (stat.status === 'building') {
      return { hex: palette.heatmap.building, weight: 0.56 };
    }
    return { hex: palette.heatmap.optimal, weight: 0.78 };
  }

  function applyHighlightColors() {
    if (!activeRig) return;
    palette = getThemePalette();
    scene.environmentIntensity = palette.envIntensity;

    if (activeRig.baseMat) activeRig.baseMat.color.setHex(palette.baseColor);
    if (activeRig.ringMat) {
      activeRig.ringMat.color.setHex(palette.pedestalColor);
      activeRig.ringMat.emissive.setHex(palette.pedestalColor);
    }
    for (const rm of activeRig.extraRingMats || []) {
      rm.color.setHex(palette.pedestalColor);
      rm.emissive.setHex(palette.pedestalColor);
    }

    for (const [mId, mat] of activeRig.muscleMatMap.entries()) {
      const keepTex = Boolean(mat.userData?.preserveTexture);
      const vis = resolveZoneVisual(mId);

      if (vis) {
        if (!keepTex) mat.color.setHex(vis.hex);
        mat.emissive.setHex(vis.hex);
        mat.emissiveIntensity = keepTex ? vis.weight * 0.45 : vis.weight * 0.38;
      } else {
        if (!keepTex) mat.color.setHex(palette.muscleColor);
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
      }
    }

    const themeKey = document.documentElement.dataset.theme || 'light';
    const paintKey = `${themeKey}|${viewMode}|${hoveredMuscleId || ''}|${selectedMuscleId || ''}|${weeklySnapshot.totalSets}|${weeklySnapshot.trainedCount}`;

    for (const target of activeRig.singleMeshZoneTargets || []) {
      if (target.lastPaintKey === paintKey) continue;
      target.lastPaintKey = paintKey;

      const visualCache = {};
      for (const mId of MUSCLE_IDS) {
        const vis = resolveZoneVisual(mId);
        if (vis) {
          tmpColor.setHex(vis.hex);
          visualCache[mId] = [tmpColor.r, tmpColor.g, tmpColor.b, vis.weight];
        } else {
          visualCache[mId] = null;
        }
      }

      const vMuscles = target.vertexMuscles;
      const cArr = target.zoneColorAttr.array;
      const wArr = target.zoneWeightAttr.array;

      for (let i = 0; i < vMuscles.length; i++) {
        const mId = vMuscles[i];
        const entry = mId ? visualCache[mId] : null;
        const cIdx = i * 3;
        if (entry) {
          cArr[cIdx] = entry[0];
          cArr[cIdx + 1] = entry[1];
          cArr[cIdx + 2] = entry[2];
          wArr[i] = entry[3];
        } else {
          wArr[i] = 0.0;
        }
      }

      target.zoneColorAttr.needsUpdate = true;
      target.zoneWeightAttr.needsUpdate = true;
    }

    ambientLight.intensity = palette.ambientIntensity;
    keyLight.color.setHex(palette.keyLight);
    fillLight.color.setHex(palette.fillLight);
    rimLight.color.setHex(palette.rimLight);
  }

  // Deterministic bounding-box camera fit
  const camOffset = new THREE.Vector3();
  function syncSize(forceReframe = false) {
    if (homeView && homeView.hidden) return false;

    const rect = mount.getBoundingClientRect();
    const w = Math.round(rect.width);
    const h = Math.round(rect.height);

    if (w < 80 || h < 80) return false;

    const sizeChanged = w !== lastValidWidth || h !== lastValidHeight;
    if (!sizeChanged && !forceReframe) return true;

    lastValidWidth = w;
    lastValidHeight = h;

    const aspect = w / h;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);

    const bounds = activeRig?.boundsSize || DEFAULT_BOUNDS;
    const vFovHalfRad = THREE.MathUtils.degToRad(CAMERA_FOV * 0.5);
    const tanHalfV = Math.tan(vFovHalfRad);

    const distVertical = (bounds.y * 1.16) / (2 * tanHalfV);
    const distHorizontal = (bounds.x * 1.22) / (2 * tanHalfV * Math.max(aspect, 0.45));
    const idealDist = Math.max(distVertical, distHorizontal) + bounds.z * 0.32;

    controls.target.set(0, 0, 0);
    controls.minDistance = idealDist;
    controls.maxDistance = idealDist;

    camOffset.copy(camera.position).sub(controls.target);
    if (camOffset.lengthSq() < 0.001 || forceReframe) {
      camOffset.set(0, 0.05, 1);
    }
    camOffset.setLength(idealDist);
    camera.position.copy(controls.target).add(camOffset);
    controls.update();

    return true;
  }

  let loadToken = 0;
  async function loadPhysique(gender, isInitial = false) {
    const token = ++loadToken;
    currentGender = gender === 'female' ? 'female' : 'male';
    palette = getThemePalette();
    hoveredMuscleId = null;
    hoverChip.classList.remove('visible');
    syncDockState();

    const customGlb = await tryLoadCustomGlb(currentGender, palette, isInitial);
    if (token !== loadToken) return;

    disposeActiveRig();
    if (customGlb) {
      activeRig = customGlb;
    } else {
      activeRig = buildSculptedPhysique(currentGender, palette);
      showGlobalErrorBanner('SW-3D-301', 6000);
    }

    turntable.add(activeRig.root);
    refreshWeeklySnapshot();
    applyHighlightColors();

    if (syncSize(true)) {
      renderer.render(scene, camera);
    }

    if (!initialBootSignaled) {
      initialBootSignaled = true;
      emitBootProgress(100, 'Shareera Atlas ready');
      requestAnimationFrame(() => {
        syncSize(true);
        renderer.render(scene, camera);
        emitBootReady({ mode: activeRig.mode, gender: currentGender });
      });
    }
  }

  function openQuickLogWithExercise(exName) {
    closeMuscleSheet();
    document.getElementById('openQuickLogBtn')?.click();
    setTimeout(() => {
      const input = document.getElementById('vyExNameInput');
      if (input) {
        input.value = exName;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.focus();
      }
    }, 80);
  }

  function openMuscleSheet(muscleId) {
    const muscle = MUSCLE_ATLAS[muscleId];
    if (!muscle) return;

    activeMuscleObj = muscle;
    selectedMuscleId = muscleId;
    isPopupOpen = true;
    refreshWeeklySnapshot();
    applyHighlightColors();

    const stats = getWeeklyMuscleStats(muscleId);
    let lastLabel = 'Not yet';
    if (stats.lastTrainedDaysAgo === 0) lastLabel = 'Today';
    else if (stats.lastTrainedDaysAgo === 1) lastLabel = 'Yesterday';
    else if (stats.lastTrainedDaysAgo !== null) lastLabel = `${stats.lastTrainedDaysAgo}d ago`;

    miDesiName.textContent = muscle.desiName;
    miTitle.textContent = muscle.name;
    miWeeklySets.textContent = String(stats.sets);
    miWeeklyTarget.textContent = muscle.weeklyTarget;
    miLastTrained.textContent = lastLabel;
    miRole.textContent = muscle.role;
    miCue.textContent = muscle.cue;
    if (miTempo) miTempo.textContent = `Tempo ${muscle.tempo || '3-1-X'}`;
    if (miFault) miFault.textContent = muscle.commonFault ? `Avoid: ${muscle.commonFault}` : '';

    miExerciseChips.innerHTML = '';
    for (const ex of muscle.topExercises) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'muscle-ex-chip';
      chip.textContent = ex;
      chip.addEventListener('click', () => openQuickLogWithExercise(ex));
      miExerciseChips.appendChild(chip);
    }

    sheet.classList.add('open');
    sheet.setAttribute('aria-hidden', 'false');
    document.body.classList.add('sheet-open');
  }

  function closeMuscleSheet() {
    isPopupOpen = false;
    selectedMuscleId = null;
    applyHighlightColors();
    sheet.classList.remove('open');
    sheet.setAttribute('aria-hidden', 'true');
    if (!document.querySelector('.sheet-backdrop.open')) {
      document.body.classList.remove('sheet-open');
    }
  }

  miCloseBtn.addEventListener('click', closeMuscleSheet);
  sheet.addEventListener('click', (e) => {
    if (e.target === sheet) closeMuscleSheet();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && sheet.classList.contains('open')) {
      closeMuscleSheet();
    }
  });

  miQuickLogBtn.addEventListener('click', () => {
    if (!activeMuscleObj) return;
    openQuickLogWithExercise(activeMuscleObj.topExercises[0] || activeMuscleObj.name);
  });

  miBrowseBtn.addEventListener('click', () => {
    const query = activeMuscleObj?.searchQuery || '';
    closeMuscleSheet();
    document.getElementById('openExercisePickerBtn')?.click();
    setTimeout(() => {
      const search = document.getElementById('searchInput');
      if (search && query) {
        search.value = query;
        search.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }, 90);
  });

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerDownPos = null;

  function hitTestMuscle(clientX, clientY) {
    if (!activeRig || !activeRig.muscleMeshes.length) return null;
    const rect = renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;

    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(activeRig.muscleMeshes, false);
    if (!hits.length) return null;

    const hit = hits[0];
    if (hit.object?.userData?.muscleId) {
      return hit.object.userData.muscleId;
    }

    const vMuscles = hit.object?.userData?.vertexMuscles;
    if (vMuscles && hit.face) {
      return vMuscles[hit.face.a] || vMuscles[hit.face.b] || vMuscles[hit.face.c] || null;
    }

    return null;
  }

  renderer.domElement.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || isDragging) return;
    const hitId = hitTestMuscle(e.clientX, e.clientY);
    if (hitId !== hoveredMuscleId) {
      hoveredMuscleId = hitId;
      applyHighlightColors();
      renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
      if (hitId && MUSCLE_ATLAS[hitId]) {
        const m = MUSCLE_ATLAS[hitId];
        const sets = weeklySnapshot.byMuscle[hitId]?.sets ?? 0;
        hoverChip.textContent =
          viewMode === 'heatmap'
            ? `${m.name} • ${sets} sets (7d)`
            : `${m.name} • Tap for details`;
        hoverChip.classList.add('visible');
      } else {
        hoverChip.classList.remove('visible');
      }
    }
  });

  renderer.domElement.addEventListener('pointerleave', () => {
    if (hoveredMuscleId) {
      hoveredMuscleId = null;
      applyHighlightColors();
    }
    hoverChip.classList.remove('visible');
  });

  renderer.domElement.addEventListener('pointerdown', (e) => {
    pointerDownPos = { x: e.clientX, y: e.clientY };
  });

  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!pointerDownPos) return;
    const dx = e.clientX - pointerDownPos.x;
    const dy = e.clientY - pointerDownPos.y;
    pointerDownPos = null;

    if (Math.hypot(dx, dy) > 7) return;

    const hitId = hitTestMuscle(e.clientX, e.clientY);
    if (hitId) {
      openMuscleSheet(hitId);
    }
  });

  controls.addEventListener('start', () => {
    isDragging = true;
    hoverChip.classList.remove('visible');
  });
  controls.addEventListener('end', () => {
    isDragging = false;
  });

  modeToggleBtn?.addEventListener('click', () => {
    setViewMode(viewMode === 'heatmap' ? 'inspect' : 'heatmap');
  });

  spinToggleBtn?.addEventListener('click', () => {
    userPausedSpin = !userPausedSpin;
    syncDockState();
  });

  genderToggleBtn?.addEventListener('click', () => {
    const nextGender = currentGender === 'female' ? 'male' : 'female';
    loadPhysique(nextGender, false);
    window.dispatchEvent(new CustomEvent('swasthya:gender-preview', { detail: { gender: nextGender } }));
  });

  window.addEventListener('swasthya:gender-preview', (e) => {
    const nextGender = e.detail?.gender;
    if (nextGender && nextGender !== currentGender) {
      loadPhysique(nextGender, false);
    }
  });

  const handleLogRefresh = () => {
    refreshWeeklySnapshot();
    applyHighlightColors();
  };
  window.addEventListener('storage', handleLogRefresh);
  window.addEventListener('focus', handleLogRefresh);
  window.addEventListener('swasthya:logs-updated', handleLogRefresh);
  window.addEventListener('swasthya:workout-logged', handleLogRefresh);

  window.addEventListener('swasthya:boot-complete', () => {
    requestAnimationFrame(() => syncSize(true));
  });
  window.addEventListener('resize', () => {
    requestAnimationFrame(() => syncSize(false));
  });

  const bodyClassObserver = new MutationObserver(() => {
    if (!document.body.classList.contains('auth-open') && !document.body.classList.contains('is-booting')) {
      requestAnimationFrame(() => syncSize(true));
    }
  });
  bodyClassObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });

  const themeObserver = new MutationObserver(() => applyHighlightColors());
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme']
  });

  const ro = new ResizeObserver(() => {
    requestAnimationFrame(() => syncSize(false));
  });
  ro.observe(mount);

  if (homeView) {
    const visObserver = new MutationObserver(() => {
      if (!homeView.hidden) {
        refreshWeeklySnapshot();
        applyHighlightColors();
        requestAnimationFrame(() => syncSize(true));
      }
    });
    visObserver.observe(homeView, { attributes: true, attributeFilter: ['hidden', 'class'] });
  }

  syncDockState();
  syncSize(true);

  let lastTime = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (document.hidden || (homeView && homeView.hidden)) return;

    if (lastValidWidth === 0 || lastValidHeight === 0) {
      syncSize(true);
    }

    if (!userPausedSpin && !isDragging && !hoveredMuscleId && !isPopupOpen) {
      turntable.rotation.y += dt * 0.42;
    }

    controls.update();
    renderer.render(scene, camera);
  }

  loadPhysique(currentGender, true);
  requestAnimationFrame(animate);

  physiqueInstance = {
    setGender: (g) => loadPhysique(g, false),
    openMuscle: openMuscleSheet,
    setViewMode,
    refreshHeatmap: handleLogRefresh,
    reframe: () => syncSize(true)
  };
  return physiqueInstance;
}

function autoBootPhysique3D() {
  if (!physiqueInstance && document.getElementById('physiqueCanvasMount')) {
    initPhysique3D();
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', autoBootPhysique3D, { once: true });
} else {
  queueMicrotask(autoBootPhysique3D);
}