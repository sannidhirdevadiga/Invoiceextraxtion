import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {
  createContactShadowTexture,
  createDataSlabTexture,
  createMasterInvoiceTexture,
  createReceiptTexture,
  createSecondarySheetTexture,
} from './textures.ts';

interface InvoiceSculptureProps {
  className?: string;
}

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createPaperSlab(
  width: number,
  height: number,
  depth: number,
  frontTexture: THREE.Texture,
  edgeColor: number,
  backColor: number,
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(width, height, depth);
  const edgeMat = new THREE.MeshStandardMaterial({
    color: edgeColor,
    roughness: 0.94,
    metalness: 0.0,
  });
  const frontMat = new THREE.MeshStandardMaterial({
    map: frontTexture,
    roughness: 0.72,
    metalness: 0.02,
  });
  const backMat = new THREE.MeshStandardMaterial({
    color: backColor,
    roughness: 0.88,
    metalness: 0.0,
  });

  // BoxGeometry face material indices: [+X, -X, +Y, -Y, +Z (front), -Z (back)]
  const mesh = new THREE.Mesh(geo, [
    edgeMat,
    edgeMat,
    edgeMat,
    edgeMat,
    frontMat,
    backMat,
  ]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createScannerCornerBracket(
  armLen: number,
  thickness: number,
  depth: number,
  mat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const hBar = new THREE.Mesh(new THREE.BoxGeometry(armLen, thickness, depth), mat);
  hBar.position.set(armLen / 2 - thickness / 2, 0, 0);
  const vBar = new THREE.Mesh(new THREE.BoxGeometry(thickness, armLen, depth), mat);
  vBar.position.set(0, -armLen / 2 + thickness / 2, 0);
  hBar.castShadow = true;
  vBar.castShadow = true;
  g.add(hBar, vBar);
  return g;
}

function StaticSculptureFallback() {
  return (
    <div className="relative flex h-full w-full items-center justify-center p-6">
      <div className="relative w-full max-w-[360px]">
        <div
          className="absolute -left-5 top-6 h-[390px] w-[280px] -rotate-6 border border-[#E3DDD2] bg-[#F3EFE6] shadow-sm"
          aria-hidden="true"
        />
        <div
          className="absolute -right-3 top-10 h-[380px] w-[260px] rotate-4 border border-[#E3DDD2] bg-[#EFEAE0] shadow-sm"
          aria-hidden="true"
        />
        <div className="relative border border-[#DED7CA] bg-white p-6 shadow-[0_24px_60px_rgba(32,32,30,0.09)]">
          <div className="mb-3 h-1 w-12 bg-[#C76B48]" />
          <div className="flex items-start justify-between">
            <div>
              <p className="font-serif text-lg text-[#20201E]">Atelier Vance</p>
              <p className="font-mono text-[11px] text-[#85827C]">INV-2026-0842</p>
            </div>
            <span className="font-mono text-xs text-[#2E6F4E]">VERIFIED</span>
          </div>
          <div className="my-4 h-px bg-[#E3DDD2]" />
          <div className="space-y-2.5 font-mono text-xs text-[#20201E] tabular-figures">
            <div className="flex justify-between">
              <span className="text-[#85827C]">Spatial Concept Study</span>
              <span>$4,800.00</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#85827C]">Limestone Facade Spec</span>
              <span>$4,300.00</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#85827C]">Acoustic Lighting Audit</span>
              <span>$2,650.00</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#85827C]">Curatorial Supervision</span>
              <span>$1,920.00</span>
            </div>
          </div>
          <div className="my-4 h-px bg-[#20201E]/20" />
          <div className="flex items-baseline justify-between font-mono tabular-figures">
            <span className="text-xs text-[#85827C]">Grand Total</span>
            <span className="text-lg font-semibold text-[#20201E]">$14,820.00</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function InvoiceSculpture({ className = '' }: InvoiceSculptureProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    const isMobile = window.innerWidth < 768;
    const isSoftwareGl = detectSoftwareGl();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 360);
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'pan-y';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Procedural studio environment map for crisp metallic reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 60);
    camera.position.set(0.15, 0.18, isMobile ? 7.6 : 6.45);
    camera.lookAt(0, 0.02, 0);

    // Three-point warm/cool studio lighting rig
    const hemiLight = new THREE.HemisphereLight(0xf3f5f8, 0xd8cec0, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e8, 1.55);
    keyLight.position.set(4.5, 6.2, 5.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 20;
    keyLight.shadow.camera.left = -4.5;
    keyLight.shadow.camera.right = 4.5;
    keyLight.shadow.camera.top = 4.5;
    keyLight.shadow.camera.bottom = -4.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xc76b48, 0.72);
    rimLight.position.set(-4.2, 2.6, -3.5);
    scene.add(rimLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softbox = new THREE.RectAreaLight(0xfffaf2, 2.2, 3.8, 2.6);
      softbox.position.set(-2.4, 2.8, 3.6);
      softbox.lookAt(0, 0, 0);
      scene.add(softbox);
    }

    // Dynamic scanner glow light illuminating the central sheet
    const scanLight = new THREE.PointLight(0xd9754d, 1.15, 3.6, 2);
    scanLight.position.set(0, 0.8, 0.45);
    scene.add(scanLight);

    const maxAnisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
    const disposables: Array<{ dispose: () => void }> = [envTarget];

    const masterTex = createMasterInvoiceTexture(maxAnisotropy);
    const ledgerTex = createSecondarySheetTexture('ledger', maxAnisotropy);
    const manifestTex = createSecondarySheetTexture('manifest', maxAnisotropy);
    const receiptTex = createReceiptTexture(maxAnisotropy);
    const slabTotalTex = createDataSlabTexture(
      'GRAND TOTAL',
      '$14,820.00',
      'Matches 4 line items · Diff $0.00',
      'dark',
      maxAnisotropy,
    );
    const slabTaxTex = createDataSlabTexture(
      'TAX AUDIT · VAT',
      '$1,150.00',
      'Subtotal $13,670.00 verified',
      'light',
      maxAnisotropy,
    );
    const slabReceiptTex = createDataSlabTexture(
      'RECEIPT CHECK',
      '+₹1.50 DIFF',
      'Printed ₹62.00 vs Calc ₹60.50',
      'accent',
      maxAnisotropy,
    );
    const shadowTex = createContactShadowTexture();
    disposables.push(
      masterTex,
      ledgerTex,
      manifestTex,
      receiptTex,
      slabTotalTex,
      slabTaxTex,
      slabReceiptTex,
      shadowTex,
    );

    // Root sculpture assembly
    const sculpture = new THREE.Group();
    sculpture.position.set(isMobile ? 0 : -0.1, 0.08, 0);
    scene.add(sculpture);

    // 1. Central Master Invoice Sheet (beveled crisp paper thickness)
    const masterGroup = new THREE.Group();
    const masterSheet = createPaperSlab(
      2.18,
      3.06,
      0.024,
      masterTex,
      0xe8e0d2,
      0xf4efe6,
    );
    masterGroup.add(masterSheet);

    // Precision architectural backing folio edge (gives subtle double-layer paper craftsmanship)
    const folioBacking = new THREE.Mesh(
      new THREE.BoxGeometry(2.22, 3.1, 0.012),
      new THREE.MeshStandardMaterial({
        color: 0xeae3d6,
        roughness: 0.9,
        metalness: 0.02,
      }),
    );
    folioBacking.position.set(0.035, -0.035, -0.028);
    folioBacking.castShadow = true;
    masterGroup.add(folioBacking);
    sculpture.add(masterGroup);

    // 2. Supporting Layered Financial Sheets (offset in Z and angle)
    const backSheetA = createPaperSlab(
      1.95,
      2.74,
      0.02,
      ledgerTex,
      0xded6c7,
      0xeee8dc,
    );
    backSheetA.position.set(-0.78, 0.22, -0.58);
    backSheetA.rotation.set(0.06, 0.28, 0.14);
    sculpture.add(backSheetA);

    const backSheetB = createPaperSlab(
      1.86,
      2.62,
      0.018,
      manifestTex,
      0xe2dacb,
      0xf1ece2,
    );
    backSheetB.position.set(0.76, -0.18, -0.72);
    backSheetB.rotation.set(-0.05, -0.26, -0.12);
    sculpture.add(backSheetB);

    // 3. Narrow Thermal Receipt Strip (foreground-left)
    const receiptMesh = createPaperSlab(
      0.92,
      1.74,
      0.014,
      receiptTex,
      0xe5dfd3,
      0xf3efe6,
    );
    receiptMesh.position.set(isMobile ? -1.18 : -1.48, -0.46, 0.42);
    receiptMesh.rotation.set(-0.08, 0.34, 0.09);
    sculpture.add(receiptMesh);

    // 4. Machined 3D Optical Scanner Frame (charcoal anodized metal + terracotta brass accents)
    const scannerFrame = new THREE.Group();
    const charcoalMetal = new THREE.MeshPhysicalMaterial({
      color: 0x262523,
      roughness: 0.28,
      metalness: 0.86,
      clearcoat: 0.35,
      clearcoatRoughness: 0.25,
    });
    const brassMetal = new THREE.MeshPhysicalMaterial({
      color: 0xc76b48,
      roughness: 0.24,
      metalness: 0.82,
      clearcoat: 0.4,
    });

    const frameW = 2.48;
    const frameH = 3.34;
    const bracketLen = 0.34;
    const bracketThick = 0.036;
    const bracketDepth = 0.065;

    const corners: Array<[number, number, number]> = [
      [-frameW / 2, frameH / 2, 0],
      [frameW / 2, frameH / 2, -Math.PI / 2],
      [frameW / 2, -frameH / 2, Math.PI],
      [-frameW / 2, -frameH / 2, Math.PI / 2],
    ];

    corners.forEach(([cx, cy, rz]) => {
      const bracket = createScannerCornerBracket(
        bracketLen,
        bracketThick,
        bracketDepth,
        charcoalMetal,
      );
      bracket.position.set(cx, cy, 0.14);
      bracket.rotation.z = rz;
      scannerFrame.add(bracket);
    });

    // Slender optical guide rails on left & right of frame
    const railGeo = new THREE.CylinderGeometry(0.011, 0.011, frameH - 0.52, 12);
    const leftRail = new THREE.Mesh(railGeo, charcoalMetal);
    leftRail.position.set(-frameW / 2, 0, 0.14);
    const rightRail = new THREE.Mesh(railGeo, charcoalMetal);
    rightRail.position.set(frameW / 2, 0, 0.14);
    scannerFrame.add(leftRail, rightRail);

    // Animated scanning carriage bar + GLSL optical beam shader
    const scanCarriage = new THREE.Group();
    scanCarriage.position.set(0, 0.6, 0.16);

    const carriageBar = new THREE.Mesh(
      new THREE.BoxGeometry(frameW + 0.08, 0.022, 0.045),
      brassMetal,
    );
    scanCarriage.add(carriageBar);

    const beamMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color('#C76B48') },
        uCore: { value: new THREE.Color('#FFBE9D') },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform vec3 uColor;
        uniform vec3 uCore;
        void main() {
          float dist = abs(vUv.y - 0.5) * 2.0;
          float glow = exp(-dist * dist * 7.5);
          float core = exp(-dist * dist * 80.0);
          float edgeFade = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
          vec3 col = mix(uColor, uCore, core);
          float alpha = (glow * 0.42 + core * 0.68) * edgeFade;
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const beamPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.26, 0.44),
      beamMaterial,
    );
    beamPlane.position.set(0, 0, -0.055);
    scanCarriage.add(beamPlane);
    scannerFrame.add(scanCarriage);
    masterGroup.add(scannerFrame);

    // 5. Floating Structured Data Slabs (right flank + foreground, with precision leader lines)
    const dataSlabs: Array<{
      mesh: THREE.Mesh;
      basePos: THREE.Vector3;
      baseRot: THREE.Euler;
      phase: number;
    }> = [];

    const slabDefs: Array<{
      tex: THREE.Texture;
      pos: [number, number, number];
      rot: [number, number, number];
      edge: number;
      anchor: [number, number, number];
      phase: number;
    }> = [
      {
        tex: slabTotalTex,
        pos: [isMobile ? 1.05 : 1.56, 0.72, 0.52],
        rot: [0.04, -0.32, 0.02],
        edge: 0x33322e,
        anchor: [0.78, 0.58, 0.04],
        phase: 0.4,
      },
      {
        tex: slabTaxTex,
        pos: [isMobile ? 1.0 : 1.62, -0.28, 0.36],
        rot: [-0.03, -0.26, -0.02],
        edge: 0xd9d2c5,
        anchor: [0.84, -0.38, 0.04],
        phase: 2.1,
      },
      ...(isMobile
        ? []
        : [
            {
              tex: slabReceiptTex,
              pos: [-1.42, 0.96, 0.48] as [number, number, number],
              rot: [0.05, 0.28, -0.03] as [number, number, number],
              edge: 0x52241f,
              anchor: [-0.95, -0.1, 0.32] as [number, number, number],
              phase: 3.7,
            },
          ]),
    ];

    const lineMat = new THREE.LineBasicMaterial({
      color: 0xc76b48,
      transparent: true,
      opacity: 0.48,
    });
    const leaderLines: Array<{
      line: THREE.Line;
      positions: Float32Array;
      anchor: THREE.Vector3;
      slab: THREE.Mesh;
      sideSign: number;
    }> = [];

    slabDefs.forEach((def) => {
      const slab = createPaperSlab(
        1.14,
        0.41,
        0.028,
        def.tex,
        def.edge,
        def.edge,
      );
      slab.position.set(...def.pos);
      slab.rotation.set(...def.rot);
      sculpture.add(slab);

      dataSlabs.push({
        mesh: slab,
        basePos: new THREE.Vector3(...def.pos),
        baseRot: new THREE.Euler(...def.rot),
        phase: def.phase,
      });

      const positions = new Float32Array(6);
      const lineGeo = new THREE.BufferGeometry();
      lineGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const line = new THREE.Line(lineGeo, lineMat);
      sculpture.add(line);
      leaderLines.push({
        line,
        positions,
        anchor: new THREE.Vector3(...def.anchor),
        slab,
        sideSign: def.pos[0] > 0 ? -1 : 1,
      });
    });

    // 6. Grounding radial contact shadow plane below the sculpture
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 2.2),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.65,
      }),
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.set(0, -2.02, -0.1);
    scene.add(contactShadow);

    // Pre-compile shaders on hardware GPU
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Pointer parallax & drag-to-inspect state (pre-allocated scalars, zero GC)
    let pointerX = 0;
    let pointerY = 0;
    let isDragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragTargetYaw = 0;
    let dragTargetPitch = 0;
    let currentYaw = 0;
    let currentPitch = 0;

    const onWindowPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      pointerX = THREE.MathUtils.clamp(nx, -1, 1);
      pointerY = THREE.MathUtils.clamp(ny, -1, 1);

      if (isDragging) {
        const dx = (e.clientX - dragStartX) / 220;
        const dy = (e.clientY - dragStartY) / 220;
        dragTargetYaw = THREE.MathUtils.clamp(dx, -0.68, 0.68);
        dragTargetPitch = THREE.MathUtils.clamp(dy, -0.34, 0.34);
      }
    };

    const onCanvasPointerDown = (e: PointerEvent) => {
      isDragging = true;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
    };

    const onWindowPointerUp = () => {
      isDragging = false;
      dragTargetYaw = 0;
      dragTargetPitch = 0;
    };

    window.addEventListener('pointermove', onWindowPointerMove, { passive: true });
    renderer.domElement.addEventListener('pointerdown', onCanvasPointerDown);
    window.addEventListener('pointerup', onWindowPointerUp, { passive: true });

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 280);
        const h = Math.max(entry.contentRect.height, 320);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    // Animation loop with software-WebGL afterDraw pacing
    let frameId = 0;
    let disposed = false;
    let elapsed = 0;
    let lastNow = performance.now();

    const updateScene = (t: number, dt: number) => {
      const motionScale = reducedMotion ? 0 : 1;

      // Smooth damped parallax + interactive inspection
      const targetYaw = pointerX * 0.24 + dragTargetYaw - 0.12;
      const targetPitch = pointerY * 0.14 + dragTargetPitch + 0.04;
      currentYaw = THREE.MathUtils.damp(currentYaw, targetYaw, 4.5, dt);
      currentPitch = THREE.MathUtils.damp(currentPitch, targetPitch, 4.5, dt);

      sculpture.rotation.y = currentYaw + Math.sin(t * 0.42) * 0.045 * motionScale;
      sculpture.rotation.x = currentPitch + Math.cos(t * 0.35) * 0.025 * motionScale;

      // Independent floating paper layers
      masterGroup.position.y = Math.sin(t * 0.9) * 0.075 * motionScale;

      backSheetA.position.y = 0.22 + Math.sin(t * 0.72 + 1.2) * 0.095 * motionScale;
      backSheetA.rotation.z = 0.14 + Math.sin(t * 0.48) * 0.024 * motionScale;

      backSheetB.position.y = -0.18 + Math.cos(t * 0.65 + 0.6) * 0.09 * motionScale;
      backSheetB.rotation.z = -0.12 + Math.cos(t * 0.42) * 0.026 * motionScale;

      receiptMesh.position.y = -0.46 + Math.sin(t * 1.05 + 2.4) * 0.08 * motionScale;
      receiptMesh.rotation.y = 0.34 + Math.sin(t * 0.6) * 0.05 * motionScale;

      // Sweeping optical scanner carriage
      const scanY = reducedMotion ? 0.35 : Math.sin(t * 0.85) * 1.28;
      scanCarriage.position.y = scanY;
      scanLight.position.set(
        sculpture.position.x,
        sculpture.position.y + scanY,
        0.55,
      );

      // Floating structured data slabs + live leader lines
      for (let i = 0; i < dataSlabs.length; i += 1) {
        const s = dataSlabs[i];
        s.mesh.position.y =
          s.basePos.y + Math.sin(t * 0.95 + s.phase) * 0.065 * motionScale;
        s.mesh.position.x =
          s.basePos.x + Math.cos(t * 0.55 + s.phase) * 0.03 * motionScale;
        s.mesh.rotation.y =
          s.baseRot.y + Math.sin(t * 0.6 + s.phase) * 0.035 * motionScale;
      }

      for (let i = 0; i < leaderLines.length; i += 1) {
        const l = leaderLines[i];
        l.positions[0] = l.anchor.x;
        l.positions[1] = l.anchor.y + masterGroup.position.y;
        l.positions[2] = l.anchor.z;
        l.positions[3] = l.slab.position.x + l.sideSign * 0.56;
        l.positions[4] = l.slab.position.y;
        l.positions[5] = l.slab.position.z;
        l.line.geometry.attributes.position.needsUpdate = true;
      }

      // Grounding contact shadow gently responds to elevation
      const shadowScale = 1 - masterGroup.position.y * 0.35;
      contactShadow.scale.set(shadowScale, shadowScale, 1);
    };

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 90);
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;
      elapsed += dt;

      updateScene(elapsed, dt);
      renderer.render(scene, camera);

      if (reducedMotion) return;
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onWindowPointerUp);
      renderer.domElement.removeEventListener('pointerdown', onCanvasPointerDown);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        }
      });
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className={`relative h-full w-full select-none ${className}`}>
      {webglFailed ? (
        <StaticSculptureFallback />
      ) : (
        <div
          ref={containerRef}
          className="h-full w-full cursor-grab active:cursor-grabbing"
          aria-label="Interactive 3D floating invoice sculpture"
        />
      )}
      {!webglFailed && (
        <div className="pointer-events-none absolute bottom-4 right-5 flex items-center gap-2 font-mono text-[11px] tracking-wide text-[#85827C]">
          <span>Drag to inspect</span>
          <span aria-hidden="true">·</span>
          <span>Live 3D</span>
        </div>
      )}
    </div>
  );
}
