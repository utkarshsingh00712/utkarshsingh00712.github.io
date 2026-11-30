// EDIT: tweak these values to adjust the scene without changing its logic.
const CONFIG = {
  desktopParticleCount: 1200,
  mobileParticleCount: 400,
  mobileBreakpoint: 768,
  particleSize: 0.09,
  particleOpacity: 0.32,
  particleRotationSpeed: 0.018,
  shapeRotationSpeed: 0.12,
  shapeOpacity: 0.08,
  shapeFloatDistance: 0.16,
  mouseInfluence: 0.2,
  mouseEase: 0.035,
  colours: ["#7C3AED", "#EC4899", "#38BDF8", "#FBBF24"],
};

const hero = document.querySelector("#home.hero");
const background = document.querySelector("#bg3d");

const saveDataEnabled = navigator.connection?.saveData === true;
const reducedMotionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");

function startSceneWhenIdle() {
  if (!hero || !background || reducedMotionPreference.matches || saveDataEnabled) {
    return;
  }

  const startScene = () => {
    if (reducedMotionPreference.matches || saveDataEnabled) {
      return;
    }

    import("three")
      .then((THREE) => createScene(THREE))
      .catch(() => {
        // The CSS gradient remains visible if Three.js cannot be loaded.
      });
  };

  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(startScene, { timeout: 2000 });
  } else {
    window.setTimeout(startScene, 250);
  }
}

startSceneWhenIdle();

function createScene(THREE) {
  let renderer;

  try {
    renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
    });
  } catch {
    // Keep the CSS gradient fallback when WebGL is unavailable.
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0xFAF8FF, 0);
  background.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 100);
  camera.position.z = 12;

  const sceneGroup = new THREE.Group();
  scene.add(sceneGroup);

  const particleTexture = createSoftParticleTexture(THREE);
  let particleField;
  let particleMaterial;
  const floatingShapes = createFloatingShapes(THREE, sceneGroup);
  const pointer = { x: 0, y: 0 };
  const targetPointer = { x: 0, y: 0 };
  const isTouchDevice = window.matchMedia("(pointer: coarse)").matches;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  let isHeroVisible = false;
  let frameId = 0;
  let previousTime = 0;
  let elapsedTime = 0;
  let observer;
  let scrollProgress = 0;
  let particleRotationX = 0;
  let particleRotationY = 0;

  window.setScrollProgress = (value) => {
    scrollProgress = Math.max(0, Math.min(1, value));
  };

  function makeParticleField() {
    if (particleField) {
      sceneGroup.remove(particleField);
      particleField.geometry.dispose();
      particleMaterial.dispose();
    }

    const count = window.innerWidth < CONFIG.mobileBreakpoint
      ? CONFIG.mobileParticleCount
      : CONFIG.desktopParticleCount;
    const positions = new Float32Array(count * 3);
    const colours = new Float32Array(count * 3);
    const colour = new THREE.Color();

    for (let index = 0; index < count; index += 1) {
      const offset = index * 3;
      positions[offset] = (Math.random() - 0.5) * 17;
      positions[offset + 1] = (Math.random() - 0.5) * 9;
      positions[offset + 2] = (Math.random() - 0.5) * 12;

      colour.set(CONFIG.colours[Math.floor(Math.random() * CONFIG.colours.length)]);
      colours[offset] = colour.r;
      colours[offset + 1] = colour.g;
      colours[offset + 2] = colour.b;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));

    particleMaterial = new THREE.PointsMaterial({
      size: CONFIG.particleSize,
      map: particleTexture,
      vertexColors: true,
      transparent: true,
      opacity: CONFIG.particleOpacity,
      alphaTest: 0.03,
      depthWrite: false,
      sizeAttenuation: true,
    });

    particleField = new THREE.Points(geometry, particleMaterial);
    sceneGroup.add(particleField);
  }

  function resizeScene() {
    const width = Math.max(background.clientWidth, 1);
    const height = Math.max(background.clientHeight, 1);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);

    const useMobilePositions = window.innerWidth < CONFIG.mobileBreakpoint;
    floatingShapes.forEach((shape) => {
      const position = useMobilePositions ? shape.mobilePosition : shape.desktopPosition;
      shape.mesh.position.set(position.x, position.y, position.z);
      shape.baseY = position.y;
    });

    const expectedCount = window.innerWidth < CONFIG.mobileBreakpoint
      ? CONFIG.mobileParticleCount
      : CONFIG.desktopParticleCount;
    if (!particleField || particleField.geometry.attributes.position.count !== expectedCount) {
      makeParticleField();
    }

    renderFrame();
  }

  function renderFrame() {
    renderer.render(scene, camera);
  }

  function animate(time) {
    frameId = 0;

    if (!isHeroVisible || document.hidden || reducedMotion.matches) {
      return;
    }

    const delta = previousTime ? Math.min((time - previousTime) / 1000, 0.05) : 0;
    previousTime = time;
    elapsedTime += delta;

    particleRotationY += CONFIG.particleRotationSpeed * delta;
    particleRotationX += CONFIG.particleRotationSpeed * delta * 0.35;
    particleField.rotation.y = particleRotationY + scrollProgress * 0.06;
    particleField.rotation.x = particleRotationX + scrollProgress * 0.035;

    floatingShapes.forEach((shape) => {
      shape.rotationX += shape.rotationSpeed.x * delta;
      shape.rotationY += shape.rotationSpeed.y * delta;
      shape.mesh.rotation.x = shape.rotationX + scrollProgress * 0.04;
      shape.mesh.rotation.y = shape.rotationY + scrollProgress * 0.04;
      shape.mesh.position.y = shape.baseY
        + Math.sin(elapsedTime * shape.floatSpeed + shape.phase) * CONFIG.shapeFloatDistance
        - scrollProgress * 0.18;
    });

    pointer.x += (targetPointer.x - pointer.x) * CONFIG.mouseEase;
    pointer.y += (targetPointer.y - pointer.y) * CONFIG.mouseEase;
    sceneGroup.position.x = pointer.x * CONFIG.mouseInfluence;
    sceneGroup.position.y = pointer.y * CONFIG.mouseInfluence;

    renderFrame();
    frameId = window.requestAnimationFrame(animate);
  }

  function updateAnimationState() {
    const shouldAnimate = isHeroVisible && !document.hidden && !reducedMotion.matches;

    if (shouldAnimate && !frameId) {
      previousTime = 0;
      frameId = window.requestAnimationFrame(animate);
    } else if (!shouldAnimate && frameId) {
      window.cancelAnimationFrame(frameId);
      frameId = 0;
    }
  }

  function disposeScene() {
    if (frameId) {
      window.cancelAnimationFrame(frameId);
      frameId = 0;
    }

    observer?.disconnect();
    window.removeEventListener("pointermove", handlePointerMove);
    window.removeEventListener("resize", resizeScene);
    document.removeEventListener("visibilitychange", updateAnimationState);
    reducedMotion.removeEventListener("change", updateAnimationState);
    if (window.setScrollProgress) {
      delete window.setScrollProgress;
    }

    if (particleField) {
      sceneGroup.remove(particleField);
      particleField.geometry.dispose();
      particleMaterial.dispose();
    }
    floatingShapes.forEach(({ mesh }) => {
      sceneGroup.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    });
    particleTexture.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  }

  function handlePointerMove(event) {
    const bounds = hero.getBoundingClientRect();
    targetPointer.x = Math.max(-1, Math.min(1, ((event.clientX - bounds.left) / bounds.width - 0.5) * 2));
    targetPointer.y = Math.max(-1, Math.min(1, -((event.clientY - bounds.top) / bounds.height - 0.5) * 2));
  }

  makeParticleField();
  resizeScene();

  if (!isTouchDevice) {
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
  }
  window.addEventListener("resize", resizeScene, { passive: true });
  document.addEventListener("visibilitychange", updateAnimationState);
  reducedMotion.addEventListener("change", updateAnimationState);
  window.addEventListener("pagehide", disposeScene, { once: true });

  if ("IntersectionObserver" in window) {
    observer = new IntersectionObserver(([entry]) => {
      isHeroVisible = entry.isIntersecting;
      updateAnimationState();
    });
    observer.observe(hero);
  } else {
    isHeroVisible = true;
    updateAnimationState();
  }
}

function createSoftParticleTexture(THREE) {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;

  const context = canvas.getContext("2d");
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "rgba(255, 255, 255, 1)");
  gradient.addColorStop(0.25, "rgba(255, 255, 255, 0.82)");
  gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

function createFloatingShapes(THREE, sceneGroup) {
  const shapeDefinitions = [
    {
      geometry: new THREE.IcosahedronGeometry(0.78, 0),
      colour: CONFIG.colours[0],
      desktopPosition: { x: 3.2, y: 2, z: -1.5 },
      mobilePosition: { x: -1.25, y: 5.15, z: -1.5 },
    },
    {
      geometry: new THREE.TorusGeometry(0.62, 0.12, 8, 24),
      colour: CONFIG.colours[1],
      desktopPosition: { x: 5.2, y: 1.1, z: -2 },
      mobilePosition: { x: 1.25, y: 5.15, z: -2 },
    },
    {
      geometry: new THREE.OctahedronGeometry(0.72),
      colour: CONFIG.colours[2],
      desktopPosition: { x: 3.2, y: -1.8, z: -1 },
      mobilePosition: { x: -0.45, y: 4.55, z: -1 },
    },
    {
      geometry: new THREE.TorusGeometry(0.46, 0.09, 8, 20),
      colour: CONFIG.colours[3],
      desktopPosition: { x: 5.2, y: -2.1, z: -2.5 },
      mobilePosition: { x: 0.45, y: 4.55, z: -2.5 },
    },
  ];

  return shapeDefinitions.map((definition, index) => {
    const material = new THREE.MeshBasicMaterial({
      color: definition.colour,
      transparent: true,
      opacity: CONFIG.shapeOpacity,
      wireframe: true,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(definition.geometry, material);
    mesh.position.set(
      definition.desktopPosition.x,
      definition.desktopPosition.y,
      definition.desktopPosition.z,
    );
    sceneGroup.add(mesh);

    return {
      mesh,
      desktopPosition: definition.desktopPosition,
      mobilePosition: definition.mobilePosition,
      baseY: definition.desktopPosition.y,
      phase: index * 1.7,
      floatSpeed: 0.7 + index * 0.08,
      rotationX: 0,
      rotationY: 0,
      rotationSpeed: {
        x: CONFIG.shapeRotationSpeed * (index % 2 ? 0.75 : 1),
        y: CONFIG.shapeRotationSpeed,
      },
    };
  });
}
