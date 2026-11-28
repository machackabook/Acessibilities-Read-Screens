import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Compass,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  TreeDeciduous,
  Activity,
  Layers,
  Zap,
  Grid,
  Crosshair,
  Monitor,
  ExternalLink,
  Box,
  ZoomIn,
  ZoomOut,
  Eye,
  EyeOff,
} from 'lucide-react';

interface MerkleForestCanvasProps {
  forestMode: 'rolling' | 'merkle_yggdrasil';
  onToggleForestMode: () => void;
  voidActive: boolean;
  onToggleVoid: () => void;
  zeroMotion: boolean;
  onToggleZeroMotion: () => void;
  isHalvedSplitState: boolean;
  telemetryHue: number;
  computationRate: number;
  camera4D: { x: number; y: number; z: number; w: number };
  onCameraChange: (cam: { x: number; y: number; z: number; w: number }) => void;
  onVocalize: (text: string) => void;
}

// Vector3 Class from the uploaded WebGL Six-Axis Sierpinski specification
class Vector3 {
  x: number;
  y: number;
  z: number;

  constructor(x = 0, y = 0, z = 0) {
    this.x = x;
    this.y = y;
    this.z = z;
  }

  clone() {
    return new Vector3(this.x, this.y, this.z);
  }

  add(v: Vector3) {
    this.x += v.x;
    this.y += v.y;
    this.z += v.z;
    return this;
  }

  multiplyScalar(s: number) {
    this.x *= s;
    this.y *= s;
    this.z *= s;
    return this;
  }

  divideScalar(s: number) {
    this.x /= s;
    this.y /= s;
    this.z /= s;
    return this;
  }

  dot(v: Vector3) {
    return this.x * v.x + this.y * v.y + this.z * v.z;
  }
}

interface TreeNode {
  radius: number;
  theta: number;
  speed: number;
  lengthFactor: number;
  angleSpeed: number;
  branchDensity: number;
}

export const MerkleForestCanvas: React.FC<MerkleForestCanvasProps> = ({
  forestMode,
  onToggleForestMode,
  voidActive,
  onToggleVoid,
  zeroMotion,
  onToggleZeroMotion,
  isHalvedSplitState,
  telemetryHue,
  computationRate,
  camera4D,
  onCameraChange,
  onVocalize,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const webglCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const graphCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showLattice, setShowLattice] = useState(true);
  const [latticeOpacity, setLatticeOpacity] = useState(0.85);

  // Frame centering & display mode for the uploaded HTML inside the instance
  const [frameSource, setFrameSource] = useState<'uploaded_html' | 'sephiroth_lattice' | 'native_canvas' | 'split_overlay'>('sephiroth_lattice');
  const [frameAspect, setFrameAspect] = useState<'fill' | '16_9' | '1_1' | '4_3'>('fill');
  const [showCenterReticle, setShowCenterReticle] = useState(true);
  const [hideAllUI, setHideAllUI] = useState<boolean>(false);

  // Keyboard shortcut 'H' to toggle Hide All UI
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const activeEl = document.activeElement as HTMLElement | null;
      if (activeEl?.tagName === 'INPUT' || activeEl?.tagName === 'TEXTAREA') return;
      if (e.key === 'h' || e.key === 'H') {
        setHideAllUI((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  // Scale zoom states to find exact perfect ratio size to fit screen & resolution
  const [scaleZoom, setScaleZoom] = useState<number>(1.0);
  const [isAutoFit, setIsAutoFit] = useState<boolean>(true);

  const animFrameRef = useRef<number>(0);
  const webglAnimFrameRef = useRef<number>(0);
  const runTimeOffsetRef = useRef<number>(0);
  const treeNodesRef = useRef<TreeNode[]>([]);

  // Static lattice orientation - NO drifting motion
  const latticeRotationRef = useRef({ x: 0.4, y: 0.5 });
  const isDraggingRef = useRef(false);
  const prevMouseRef = useRef({ x: 0, y: 0 });

  // Initialize rolling forest matrix nodes anchored to center origin 0.0.0.0
  useEffect(() => {
    const nodes: TreeNode[] = [];
    const count = 52;
    for (let i = 0; i < count; i++) {
      nodes.push({
        radius: 35 + i * 5.4 + (i % 4) * 8,
        theta: (i * (Math.PI * 2 / 13)) + (i % 2 === 0 ? 0.2 : -0.2),
        speed: 0.002 + (i % 4) * 0.0015,
        lengthFactor: 16 + (i % 5) * 4,
        angleSpeed: 0.01 + (i % 3) * 0.008,
        branchDensity: (i % 3) + 2,
      });
    }
    treeNodesRef.current = nodes;
  }, []);

  // Keyboard navigation for 4D WASD + Arrow Keys
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement as HTMLElement | null;
      if (activeEl?.tagName === 'INPUT' || activeEl?.tagName === 'TEXTAREA') return;

      const step = 0.08;
      const keyUpper = e.key.toUpperCase();

      if (keyUpper === 'W') {
        onCameraChange({ ...camera4D, y: camera4D.y - step });
      } else if (keyUpper === 'S') {
        onCameraChange({ ...camera4D, y: camera4D.y + step });
      } else if (keyUpper === 'A') {
        onCameraChange({ ...camera4D, x: camera4D.x - step });
      } else if (keyUpper === 'D') {
        onCameraChange({ ...camera4D, x: camera4D.x + step });
      } else if (e.key === 'ArrowUp') {
        onCameraChange({ ...camera4D, z: camera4D.z + step });
      } else if (e.key === 'ArrowDown') {
        onCameraChange({ ...camera4D, z: camera4D.z - step });
      } else if (e.key === 'ArrowLeft') {
        onCameraChange({ ...camera4D, w: camera4D.w - step });
      } else if (e.key === 'ArrowRight') {
        onCameraChange({ ...camera4D, w: camera4D.w + step });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [camera4D, onCameraChange]);

  // =========================================================================
  // LAYER 1: Raw WebGL Six-Axis Sierpinski Background Lattice (from thebasegrid)
  // Center-aligned intersection at the 50% mark of canvas center, NO drifting motion
  // =========================================================================
  useEffect(() => {
    const canvas = webglCanvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl');
    if (!gl) return;

    // Generate Six-Axis Sierpinski data
    const sierpinskiLinePositions: number[] = [];
    const fractalFaceCenters: number[] = [];
    const fractalEdgePoints: number[] = [];

    function buildSixSierpinski(center: Vector3, size: number, depth: number) {
      const baseAxes = [
        new Vector3(1, 0, 0),
        new Vector3(-1, 0, 0),
        new Vector3(0, 1, 0),
        new Vector3(0, -1, 0),
        new Vector3(0, 0, 1),
        new Vector3(0, 0, -1),
      ];

      if (depth === 0) {
        const localVertices = baseAxes.map((axis) => axis.clone().multiplyScalar(size).add(center));

        for (let i = 0; i < baseAxes.length; i++) {
          for (let j = i + 1; j < baseAxes.length; j++) {
            if (baseAxes[i].dot(baseAxes[j]) === 0) {
              sierpinskiLinePositions.push(localVertices[i].x, localVertices[i].y, localVertices[i].z);
              sierpinskiLinePositions.push(localVertices[j].x, localVertices[j].y, localVertices[j].z);
            }
          }
        }

        const triangularFaceCombinations = [
          [0, 2, 4],
          [0, 2, 5],
          [0, 3, 4],
          [0, 3, 5],
          [1, 2, 4],
          [1, 2, 5],
          [1, 3, 4],
          [1, 3, 5],
        ];

        triangularFaceCombinations.forEach((combination) => {
          const centroid = new Vector3()
            .add(localVertices[combination[0]])
            .add(localVertices[combination[1]])
            .add(localVertices[combination[2]])
            .divideScalar(3);
          fractalFaceCenters.push(centroid.x, centroid.y, centroid.z);
        });

        const edgeCombinations = [
          [0, 2],
          [0, 3],
          [0, 4],
          [0, 5],
          [1, 2],
          [1, 3],
          [1, 4],
          [1, 5],
          [2, 4],
          [2, 5],
          [3, 4],
          [3, 5],
        ];

        edgeCombinations.forEach((edge) => {
          const midpoint = new Vector3()
            .add(localVertices[edge[0]])
            .add(localVertices[edge[1]])
            .divideScalar(2);
          fractalEdgePoints.push(midpoint.x, midpoint.y, midpoint.z);
        });
        return;
      }

      const nextSize = size * 0.5;
      baseAxes.forEach((axis) => {
        buildSixSierpinski(axis.clone().multiplyScalar(size * 0.5).add(center), nextSize, depth - 1);
      });
    }

    buildSixSierpinski(new Vector3(0, 0, 0), 2.5, 3);

    // Shaders from uploaded specification
    const vsSource = `
      attribute vec3 aPosition;
      uniform mat4 uMVP;
      void main() {
        gl_Position = uMVP * vec4(aPosition, 1.0);
        gl_PointSize = 3.0;
      }
    `;

    const fsSource = `
      precision mediump float;
      uniform vec4 uColor;
      void main() {
        gl_FragColor = uColor;
      }
    `;

    function createShader(glCtx: WebGLRenderingContext, type: number, source: string) {
      const shader = glCtx.createShader(type);
      if (!shader) return null;
      glCtx.shaderSource(shader, source);
      glCtx.compileShader(shader);
      if (!glCtx.getShaderParameter(shader, glCtx.COMPILE_STATUS)) {
        console.error(glCtx.getShaderInfoLog(shader));
        glCtx.deleteShader(shader);
        return null;
      }
      return shader;
    }

    const vertexShader = createShader(gl, gl.VERTEX_SHADER, vsSource);
    const fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fsSource);
    if (!vertexShader || !fragmentShader) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    gl.useProgram(program);

    const aPosition = gl.getAttribLocation(program, 'aPosition');
    const uMVP = gl.getUniformLocation(program, 'uMVP');
    const uColor = gl.getUniformLocation(program, 'uColor');

    function createStaticBuffer(glCtx: WebGLRenderingContext, data: number[]) {
      const buffer = glCtx.createBuffer();
      glCtx.bindBuffer(glCtx.ARRAY_BUFFER, buffer);
      glCtx.bufferData(glCtx.ARRAY_BUFFER, new Float32Array(data), glCtx.STATIC_DRAW);
      return buffer;
    }

    const lineBuffer = createStaticBuffer(gl, sierpinskiLinePositions);
    const faceBuffer = createStaticBuffer(gl, fractalFaceCenters);
    const edgeBuffer = createStaticBuffer(gl, fractalEdgePoints);

    function getPerspectiveMatrix(fovy: number, aspect: number, near: number, far: number) {
      const f = 1.0 / Math.tan(fovy / 2);
      const nf = 1 / (near - far);
      return [
        f / aspect, 0, 0, 0,
        0, f, 0, 0,
        0, 0, (far + near) * nf, -1,
        0, 0, (2 * far * near) * nf, 0,
      ];
    }

    function multiplyMatrices(a: number[], b: number[]) {
      const out = new Array(16);
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 4; col++) {
          let sum = 0;
          for (let i = 0; i < 4; i++) {
            sum += a[row * 4 + i] * b[i * 4 + col];
          }
          out[row * 4 + col] = sum;
        }
      }
      return out;
    }

    const handleResize = () => {
      if (!canvas || !gl) return;
      canvas.width = canvas.parentElement?.clientWidth || window.innerWidth;
      canvas.height = canvas.parentElement?.clientHeight || window.innerHeight;
      gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    };

    window.addEventListener('resize', handleResize);
    handleResize();

    const glCtx = gl;

    const renderLattice = () => {
      if (!glCtx || !canvas) return;

      // Clear with obsidian background #030712
      glCtx.clearColor(0.011, 0.027, 0.071, 1.0);
      glCtx.clear(glCtx.COLOR_BUFFER_BIT | glCtx.DEPTH_BUFFER_BIT);
      glCtx.enable(glCtx.DEPTH_TEST);
      glCtx.enable(glCtx.BLEND);
      glCtx.blendFunc(glCtx.SRC_ALPHA, glCtx.ONE); // Additive blending for rich glow

      // Symmetric aspect ratio centered exactly at the 50% viewport center
      const aspect = glCtx.canvas.width / glCtx.canvas.height;
      const projection = getPerspectiveMatrix((45 * Math.PI) / 180, aspect, 0.1, 100);

      // EXACT REQUIREMENT: NO DRIFTING MOTION
      // Rotation remains fixed at reference angles unless user manually drags
      const rot = latticeRotationRef.current;
      const cosX = Math.cos(rot.x);
      const sinX = Math.sin(rot.x);
      const cosY = Math.cos(rot.y);
      const sinY = Math.sin(rot.y);

      const rotXMat = [
        1, 0, 0, 0,
        0, cosX, -sinX, 0,
        0, sinX, cosX, 0,
        0, 0, 0, 1,
      ];

      const rotYMat = [
        cosY, 0, sinY, 0,
        0, 1, 0, 0,
        -sinY, 0, cosY, 0,
        0, 0, 0, 1,
      ];

      // Camera positioned straight back along Z axis so origin [0,0,0] is at exact 50% screen center
      const translationMat = [
        1, 0, 0, 0,
        0, 1, 0, 0,
        0, 0, 1, -6,
        0, 0, 0, 1,
      ];

      let modelView = multiplyMatrices(rotXMat, rotYMat);
      modelView = multiplyMatrices(translationMat, modelView);
      const mvp = multiplyMatrices(projection, modelView);

      glCtx.uniformMatrix4fv(uMVP, false, new Float32Array(mvp));
      glCtx.enableVertexAttribArray(aPosition);

      // Scale opacity by user state
      const opacMult = showLattice ? latticeOpacity : 0.0;

      if (opacMult > 0.01) {
        // 1. Draw Lines (Cyan Layer)
        glCtx.bindBuffer(glCtx.ARRAY_BUFFER, lineBuffer);
        glCtx.vertexAttribPointer(aPosition, 3, glCtx.FLOAT, false, 0, 0);
        glCtx.uniform4f(uColor, 0.02, 0.71, 0.83, 0.55 * opacMult);
        glCtx.drawArrays(glCtx.LINES, 0, sierpinskiLinePositions.length / 3);

        // 2. Draw Face Centers (Pink Layer)
        glCtx.bindBuffer(glCtx.ARRAY_BUFFER, faceBuffer);
        glCtx.vertexAttribPointer(aPosition, 3, glCtx.FLOAT, false, 0, 0);
        glCtx.uniform4f(uColor, 0.96, 0.25, 0.37, 0.95 * opacMult);
        glCtx.drawArrays(glCtx.POINTS, 0, fractalFaceCenters.length / 3);

        // 3. Draw Edge Midpoints (Emerald Layer)
        glCtx.bindBuffer(glCtx.ARRAY_BUFFER, edgeBuffer);
        glCtx.vertexAttribPointer(aPosition, 3, glCtx.FLOAT, false, 0, 0);
        glCtx.uniform4f(uColor, 0.06, 0.73, 0.51, 0.95 * opacMult);
        glCtx.drawArrays(glCtx.POINTS, 0, fractalEdgePoints.length / 3);
      }

      webglAnimFrameRef.current = requestAnimationFrame(renderLattice);
    };

    webglAnimFrameRef.current = requestAnimationFrame(renderLattice);

    return () => {
      cancelAnimationFrame(webglAnimFrameRef.current);
      window.removeEventListener('resize', handleResize);
    };
  }, [showLattice, latticeOpacity]);

  // Optional manual drag listener for lattice inspection without autonomous drift
  const handleMouseDown = (e: React.MouseEvent) => {
    isDraggingRef.current = true;
    prevMouseRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDraggingRef.current) return;
    const deltaX = e.clientX - prevMouseRef.current.x;
    const deltaY = e.clientY - prevMouseRef.current.y;
    prevMouseRef.current = { x: e.clientX, y: e.clientY };

    latticeRotationRef.current.y += deltaX * 0.005;
    latticeRotationRef.current.x += deltaY * 0.005;
  };

  const handleMouseUp = () => {
    isDraggingRef.current = false;
  };

  // =========================================================================
  // LAYER 2: 2D Graph Overlay (Merkle-Yggdrasil Geodesic Tree / Rolling Forest)
  // Transparently overlaps the background Six-Axis Sierpinski lattice
  // =========================================================================
  useEffect(() => {
    const canvas = graphCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = (canvas.width = canvas.parentElement?.clientWidth || 600);
    let height = (canvas.height = canvas.parentElement?.clientHeight || 600);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentBoxSize && canvas) {
          width = canvas.width = entry.contentRect.width;
          height = canvas.height = entry.contentRect.height;
        }
      }
    });

    if (canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }

    const renderGraph = () => {
      const speedModifier = zeroMotion ? 0 : isHalvedSplitState ? 0.025 : 0.006;
      runTimeOffsetRef.current += speedModifier;
      const offset = runTimeOffsetRef.current;

      // Transparent clear so the background WebGL Six-Axis Sierpinski lattice shines through
      ctx.clearRect(0, 0, width, height);

      const primaryHue = telemetryHue;
      const accentColor = `hsl(${primaryHue}, 90%, 55%)`;

      if (voidActive || forestMode === 'merkle_yggdrasil') {
        // ==========================================
        // 4D MERKLE-YGGDRASIL GEODESIC TREE ENGINE
        // Center aligned with the 50% screen center
        // ==========================================
        const cx = width / 2 + (voidActive ? 0 : camera4D.x * 40);
        const cy = height * 0.85 + (voidActive ? 0 : camera4D.y * 30);
        const tipX = width / 2;
        const tipY = height * 0.12;

        // Draw 45-degree slope tethers to the 4 corners
        ctx.save();
        ctx.strokeStyle = `hsla(${primaryHue}, 70%, 50%, 0.3)`;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 6]);

        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        ctx.lineTo(0, 0); // Top-left
        ctx.moveTo(tipX, tipY);
        ctx.lineTo(width, 0); // Top-right
        ctx.moveTo(tipX, tipY);
        ctx.lineTo(0, height); // Bottom-left
        ctx.moveTo(tipX, tipY);
        ctx.lineTo(width, height); // Bottom-right
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        // Recursive Yggdrasil Merkle Tree branching vertically from flat Y-plane
        const drawMerkleBranch = (
          x: number,
          y: number,
          length: number,
          angle: number,
          depth: number,
          maxDepth: number
        ) => {
          if (depth > maxDepth) return;

          const dynamicAngle = zeroMotion ? angle : angle + Math.sin(offset + depth) * 0.04;
          const endX = x + Math.sin(dynamicAngle) * length;
          const endY = y - Math.cos(dynamicAngle) * length;

          const branchRatio = depth / maxDepth;
          ctx.strokeStyle = isHalvedSplitState
            ? depth % 2 === 0
              ? 'rgba(251, 191, 36, 0.75)'
              : 'rgba(244, 63, 94, 0.75)'
            : `hsla(${(primaryHue + depth * 35) % 360}, 85%, ${70 - depth * 4}%, ${0.9 - branchRatio * 0.25})`;

          ctx.lineWidth = Math.max(1.2, 5 - depth * 0.8);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(endX, endY);
          ctx.stroke();

          // Merkle Hash Node at branch intersection
          ctx.fillStyle = depth === 0 ? '#ffffff' : depth === maxDepth ? '#38bdf8' : accentColor;
          const nodeRadius = Math.max(2.5, 5.5 - depth * 0.5);
          ctx.beginPath();
          ctx.arc(endX, endY, nodeRadius, 0, Math.PI * 2);
          ctx.fill();

          if (depth === maxDepth) {
            ctx.fillStyle = '#10b981';
            ctx.fillRect(endX - 1.5, endY - 1.5, 3, 3);
          }

          const nextLength = length * 0.72;
          const spreadAngle = 0.45; // 45-degree slope ratio
          drawMerkleBranch(endX, endY, nextLength, dynamicAngle - spreadAngle, depth + 1, maxDepth);
          drawMerkleBranch(endX, endY, nextLength, dynamicAngle + spreadAngle, depth + 1, maxDepth);
        };

        const trunkHeight = height * 0.22;
        drawMerkleBranch(cx, cy, trunkHeight, 0, 0, 5);

        // Render Merkle Root Apex Node at top
        ctx.save();
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = accentColor;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(tipX, tipY, 6.5, 0, Math.PI * 2);
        ctx.fill();

        // 4-Point Star on Root Apex
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 1.8;
        const starSize = 11;
        ctx.beginPath();
        ctx.moveTo(tipX - starSize, tipY);
        ctx.lineTo(tipX + starSize, tipY);
        ctx.moveTo(tipX, tipY - starSize);
        ctx.lineTo(tipX, tipY + starSize);
        ctx.stroke();
        ctx.restore();

        // Flat Y-plane ground baseline centered across both sides
        ctx.strokeStyle = `hsla(${primaryHue}, 75%, 45%, 0.45)`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, cy);
        ctx.lineTo(width, cy);
        ctx.stroke();

        // 50% Center Intersection Crosshair Reticle Indicator
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 5]);
        ctx.beginPath();
        ctx.moveTo(width / 2 - 20, height / 2);
        ctx.lineTo(width / 2 + 20, height / 2);
        ctx.moveTo(width / 2, height / 2 - 20);
        ctx.lineTo(width / 2, height / 2 + 20);
        ctx.stroke();
        ctx.restore();

      } else {
        // ==========================================
        // ROLLING FOREST MATRIX VISUALIZER (LUMBERYARD)
        // Strictly anchored to origin (0, 0, 0, 0) at center viewpanel
        // Auto-resizing with dynamic scale zoom to fit screen resolution
        // ==========================================
        const originX = width / 2;
        const originY = height / 2;
        const autoRatio = Math.min(width, height) / 580;
        const effectiveScale = isAutoFit ? autoRatio : autoRatio * scaleZoom;

        // 1. Concentric Radial Matrix Coordinate Rings centered on 0.0.0.0
        ctx.save();
        ctx.strokeStyle = `hsla(${primaryHue}, 65%, 45%, 0.16)`;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 6]);
        [60, 120, 180, 240, 300].forEach((r) => {
          ctx.beginPath();
          ctx.arc(originX, originY, r * effectiveScale, 0, Math.PI * 2);
          ctx.stroke();
        });

        // 2. 4D Coordinate Radial Axes through 0.0.0.0 Origin
        ctx.strokeStyle = `hsla(${primaryHue}, 75%, 55%, 0.2)`;
        ctx.setLineDash([3, 5]);
        ctx.beginPath();
        // Horizontal & Vertical axes
        ctx.moveTo(originX - 280 * effectiveScale, originY);
        ctx.lineTo(originX + 280 * effectiveScale, originY);
        ctx.moveTo(originX, originY - 240 * effectiveScale);
        ctx.lineTo(originX, originY + 240 * effectiveScale);
        // Diagonal 45-degree axes
        const diagR = 200 * effectiveScale;
        ctx.moveTo(originX - diagR, originY - diagR);
        ctx.lineTo(originX + diagR, originY + diagR);
        ctx.moveTo(originX - diagR, originY + diagR);
        ctx.lineTo(originX + diagR, originY - diagR);
        ctx.stroke();
        ctx.setLineDash([]);

        // Origin 0.0.0.0 Anchor Reticle
        ctx.fillStyle = '#38bdf8';
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(originX, originY, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        ctx.font = '9px monospace';
        ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
        ctx.fillText('0.0.0.0 // ORIGIN', originX + 7, originY - 7);
        ctx.restore();

        // 3. Compute Nodes radiating around 0.0.0.0 center
        const nodes = treeNodesRef.current;
        const count = nodes.length;
        const computedPoints: { x: number; y: number; branchX: number; branchY: number; len: number }[] = [];

        for (let i = 0; i < count; i++) {
          const node = nodes[i];
          const curTheta = zeroMotion ? node.theta : node.theta + offset * node.speed;
          const r = node.radius * effectiveScale;

          const nx = originX + Math.cos(curTheta) * r;
          const ny = originY + Math.sin(curTheta) * r;
          const branchLen = node.lengthFactor * effectiveScale;
          const branchX = nx + (zeroMotion ? 0 : Math.sin(offset * 2 + i) * (branchLen * 0.45));
          const branchY = ny - branchLen;

          computedPoints.push({ x: nx, y: ny, branchX, branchY, len: branchLen });

          // Render stem and node
          ctx.beginPath();
          ctx.moveTo(nx, ny);
          ctx.lineTo(branchX, branchY);
          ctx.strokeStyle = isHalvedSplitState
            ? i % 2 === 0
              ? 'rgba(245, 158, 11, 0.55)'
              : 'rgba(168, 85, 247, 0.5)'
            : `hsla(${primaryHue}, 75%, 55%, 0.38)`;
          ctx.lineWidth = 1.2;
          ctx.stroke();

          ctx.fillStyle = isHalvedSplitState ? '#fbbf24' : 'rgba(56, 189, 248, 0.75)';
          ctx.fillRect(nx - 1.5, ny - 1.5, 3, 3);
        }

        // 4. Connecting lattice chords between nearby nodes
        for (let i = 0; i < count; i++) {
          const ptA = computedPoints[i];
          for (let j = i + 1; j < count; j++) {
            const ptB = computedPoints[j];
            const dist = Math.hypot(ptA.x - ptB.x, ptA.y - ptB.y);
            const threshold = 75 * effectiveScale;

            if (dist < threshold) {
              const alpha = (1 - dist / threshold) * 0.32;
              ctx.strokeStyle = isHalvedSplitState
                ? `rgba(251, 191, 36, ${alpha})`
                : `hsla(${primaryHue}, 80%, 60%, ${alpha})`;
              ctx.beginPath();
              ctx.setLineDash([3, 5]);
              ctx.moveTo(ptA.x, ptA.y);
              ctx.lineTo(ptB.x, ptB.y);
              ctx.stroke();
              ctx.setLineDash([]);
            }
          }
        }
      }

      animFrameRef.current = requestAnimationFrame(renderGraph);
    };

    animFrameRef.current = requestAnimationFrame(renderGraph);

    return () => {
      cancelAnimationFrame(animFrameRef.current);
      resizeObserver.disconnect();
    };
  }, [forestMode, voidActive, zeroMotion, isHalvedSplitState, telemetryHue, camera4D, showLattice]);

  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen);
    onVocalize(isFullscreen ? 'RESTORED STANDARD WORKSPACE CANVAS' : 'FULL SCREEN VIEWPORT ACTIVE');
  };

  const handleResetLatticeOrigin = () => {
    latticeRotationRef.current = { x: 0.4, y: 0.5 };
    onVocalize('BACKGROUND LATTICE CENTER-ALIGNED AT 50 PERCENT MARK. NO DRIFT.');
  };

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="4D Merkle-Yggdrasil Canvas with Background Six-Axis Sierpinski Lattice at 50% Center"
      className={`relative flex flex-col bg-slate-950 border border-slate-800 rounded-lg overflow-hidden font-mono select-none transition-all duration-300 ${
        isFullscreen ? 'fixed inset-0 z-50 rounded-none' : 'w-full h-full'
      }`}
    >
      {/* Top Header Controls for Left Canvas (Hidden in Zen/Pure Mode) */}
      {!hideAllUI && (
        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-slate-950/90 border-b border-slate-800 text-xs backdrop-blur-md z-20">
          <div className="flex items-center gap-2">
            <TreeDeciduous className="w-4 h-4 text-rose-400" />
            <span className="font-bold tracking-wider text-slate-200 uppercase text-xs">
              {frameSource === 'sephiroth_lattice'
                ? 'Graphed Sephiroth Lattice // 10 Nodes & 22 Paths'
                : voidActive
                ? 'void(0.0.0.0) // 4D Merkle-Yggdrasil Geodesic'
                : forestMode === 'merkle_yggdrasil'
                ? '4D Merkle-Yggdrasil Geodesic'
                : 'Rolling Forest Matrix Visualizer'}
            </span>
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded font-mono border ${
                frameSource === 'sephiroth_lattice'
                  ? 'bg-amber-950/60 text-amber-300 border-amber-800'
                  : isHalvedSplitState
                  ? 'bg-rose-950/60 text-rose-300 border-rose-800 animate-pulse'
                  : 'bg-sky-950/60 text-sky-300 border-sky-800'
              }`}
            >
              {frameSource === 'sephiroth_lattice'
                ? 'Kabbalistic Sacred Geometry'
                : isHalvedSplitState
                ? '32bit:64bit Halved [ACTIVE]'
                : 'Inverse Stable Sequence'}
            </span>
          </div>

          {/* View & Math Controls */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Background Lattice Toggle */}
            <button
              onClick={() => {
                setShowLattice(!showLattice);
                onVocalize(showLattice ? 'BACKGROUND LATTICE CONCEALED' : 'SIX-AXIS SIERPINSKI LATTICE ACTIVE AT 50% CENTER');
              }}
              className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-bold border transition-colors cursor-pointer ${
                showLattice
                  ? 'bg-cyan-950 text-cyan-300 border-cyan-500 shadow-sm shadow-cyan-950/40'
                  : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'
              }`}
              title="Toggle raw WebGL Six-Axis Sierpinski background lattice (center-aligned at 50% mark, no drifting motion)"
            >
              <Grid className="w-3 h-3 text-cyan-400" />
              <span>{showLattice ? 'LATTICE: 50% CENTER' : 'LATTICE: OFF'}</span>
            </button>

            {/* Mode Switcher */}
            <button
              onClick={() => {
                onToggleForestMode();
                onVocalize(
                  forestMode === 'rolling'
                    ? 'SWITCHED TO 4D MERKLE YGGDRASIL GEODESIC TREE'
                    : 'SWITCHED TO LUMBERYARD ROLLING FOREST'
                );
              }}
              className={`px-2 py-1 rounded text-[11px] font-bold border transition-colors cursor-pointer ${
                forestMode === 'merkle_yggdrasil'
                  ? 'bg-rose-950 text-rose-300 border-rose-500'
                  : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
              }`}
            >
              {forestMode === 'merkle_yggdrasil' ? 'MERKLE TREE' : 'LUMBERYARD'}
            </button>

            {/* void() Freeze at 0.0.0.0 */}
            <button
              onClick={() => {
                onToggleVoid();
                onVocalize(voidActive ? 'VOID RELEASED. TRAVERSAL ACTIVE' : 'VOID ACTIVATED: FROZEN AT 0.0.0.0 FLAT PLANE OVERLAPPING LATTICE');
              }}
              className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-bold border transition-colors cursor-pointer ${
                voidActive
                  ? 'bg-emerald-950 text-emerald-300 border-emerald-500 shadow-md shadow-emerald-950/50'
                  : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-emerald-500'
              }`}
              title="void() Function: Freezes rendering at 0.0.0.0 flat plane, overlapping the background lattice at 50% center"
              aria-pressed={voidActive}
            >
              <Zap className="w-3 h-3 text-emerald-400" />
              <span>{voidActive ? 'void(0.0.0.0) [ON]' : 'void() FREEZE'}</span>
            </button>

            {/* Zero-Motion Accessibility Toggle */}
            <button
              onClick={() => {
                onToggleZeroMotion();
                onVocalize(zeroMotion ? 'MOTION RESTORED' : 'ZERO MOTION ACTIVE: KINETIC ANIMATIONS HALTED');
              }}
              className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-bold border transition-colors cursor-pointer ${
                zeroMotion
                  ? 'bg-amber-950 text-amber-300 border-amber-500'
                  : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'
              }`}
              title="Zero-Motion Accessibility Mode: Halts particle turbulence for motion sensitivity and screen reader focus"
              aria-pressed={zeroMotion}
            >
              {zeroMotion ? <Play className="w-3 h-3 text-amber-400" /> : <Pause className="w-3 h-3" />}
              <span>{zeroMotion ? 'ZERO MOTION [ON]' : 'PAUSE MOTION'}</span>
            </button>

            {/* Reset Lattice Angle */}
            <button
              onClick={handleResetLatticeOrigin}
              className="p-1 rounded bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-700 cursor-pointer"
              title="Reset background lattice to canonical 50% center perspective (no drift)"
            >
              <RotateCcw className="w-3 h-3 text-cyan-400" />
            </button>

            {/* Fullscreen Toggle */}
            <button
              onClick={toggleFullscreen}
              className="p-1 rounded bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-700 cursor-pointer"
              aria-label={isFullscreen ? 'Exit full screen canvas' : 'Maximize canvas to full screen viewable'}
              title={isFullscreen ? 'Exit Full Screen' : 'Full Screen Viewable'}
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      )}

      {/* Frame Centering & Source Subheader Toolbar (Hidden when hideAllUI is active) */}
      {!hideAllUI && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-slate-950/95 border-b border-cyan-950 text-[11px] font-mono z-20">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-slate-400 text-[10px] uppercase tracking-wider font-bold">Lattice:</span>
            
            {/* Frame Source Toggle */}
            <div className="inline-flex rounded border border-cyan-900/60 bg-slate-900/80 p-0.5">
              <button
                onClick={() => {
                  setFrameSource('sephiroth_lattice');
                  onVocalize('DISPLAYING GRAPHED SEPHIROTH LATTICE');
                }}
                className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer ${
                  frameSource === 'sephiroth_lattice'
                    ? 'bg-amber-400 text-slate-950 shadow-sm'
                    : 'text-amber-400 hover:text-white'
                }`}
                title="View Graphed Sephiroth Lattice (Tree of Life & 22 Sacred Paths)"
              >
                SEPHIROTH LATTICE
              </button>
              <button
                onClick={() => {
                  setFrameSource('uploaded_html');
                  onVocalize('DISPLAYING CENTERED UPLOADED HTML FRAME: THEBASEGRID');
                }}
                className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer ${
                  frameSource === 'uploaded_html'
                    ? 'bg-cyan-500 text-slate-950 shadow-sm'
                    : 'text-cyan-400 hover:text-white'
                }`}
                title="View uploaded standalone HTML (thebasegrid.html) centered inside the instance"
              >
                SIERPINSKI (BASEGRID)
              </button>
              <button
                onClick={() => {
                  setFrameSource('native_canvas');
                  onVocalize('DISPLAYING NATIVE CENTERED DUAL-CANVAS');
                }}
                className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer ${
                  frameSource === 'native_canvas'
                    ? 'bg-rose-500 text-slate-950 shadow-sm'
                    : 'text-rose-400 hover:text-white'
                }`}
                title="View native WebGL Sierpinski + Merkle Graph canvas centered inside the instance"
              >
                NATIVE DUAL-CANVAS
              </button>
              <button
                onClick={() => {
                  setFrameSource('split_overlay');
                  onVocalize('DISPLAYING HYBRID OVERLAY: UPLOADED HTML + MERKLE GRAPH');
                }}
                className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer ${
                  frameSource === 'split_overlay'
                    ? 'bg-emerald-500 text-slate-950 shadow-sm'
                    : 'text-emerald-400 hover:text-white'
                }`}
                title="View uploaded HTML frame with overlaid 4D Merkle-Yggdrasil graph"
              >
                HYBRID OVERLAY
              </button>
            </div>

            {/* HIDE ALL UI BUTTON */}
            <button
              onClick={() => {
                setHideAllUI(true);
                onVocalize('ALL UI CONTROLS HIDDEN. PRESS H KEY OR CLICK RESTORE IN TOP CORNER TO RETURN');
              }}
              className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-slate-900 text-rose-300 hover:text-white border border-rose-900/60 hover:border-rose-500 cursor-pointer transition-colors"
              title="Hide all UI controls for pure unencumbered visualization (Keyboard shortcut: 'H')"
            >
              <EyeOff className="w-3 h-3 text-rose-400" />
              <span>HIDE ALL UI [H]</span>
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Centering 50% Lock Indicator */}
            <div className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded bg-cyan-950/50 border border-cyan-800 text-cyan-300">
              <Crosshair className="w-3 h-3 text-cyan-400" />
              <span>ORIGIN: 0.0.0.0 (50% CENTER)</span>
            </div>

          {/* Scale Zoom & Auto-Ratio Controls */}
          <div className="flex items-center gap-1 bg-slate-900/90 border border-cyan-800/80 rounded px-1.5 py-0.5 text-[10px]">
            <span className="text-slate-400 font-bold">SCALE:</span>
            <span className={`font-bold ${isAutoFit ? 'text-emerald-400' : 'text-cyan-300'}`}>
              {isAutoFit ? 'AUTO (100%)' : `${Math.round(scaleZoom * 100)}%`}
            </span>
            <button
              onClick={() => {
                const next = Math.max(0.4, Number((scaleZoom - 0.15).toFixed(2)));
                setScaleZoom(next);
                setIsAutoFit(false);
                iframeRef.current?.contentWindow?.postMessage({ type: 'SET_SCALE_ZOOM', zoom: next, autoFit: false }, '*');
                onVocalize(`SCALE ZOOM REDUCED TO ${Math.round(next * 100)} PERCENT`);
              }}
              className="px-1 py-0.2 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              title="Zoom out"
            >
              −
            </button>
            <button
              onClick={() => {
                const next = Math.min(3.5, Number((scaleZoom + 0.15).toFixed(2)));
                setScaleZoom(next);
                setIsAutoFit(false);
                iframeRef.current?.contentWindow?.postMessage({ type: 'SET_SCALE_ZOOM', zoom: next, autoFit: false }, '*');
                onVocalize(`SCALE ZOOM INCREASED TO ${Math.round(next * 100)} PERCENT`);
              }}
              className="px-1 py-0.2 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              title="Zoom in"
            >
              +
            </button>
            <button
              onClick={() => {
                setScaleZoom(1.0);
                setIsAutoFit(true);
                iframeRef.current?.contentWindow?.postMessage({ type: 'SET_SCALE_ZOOM', zoom: 1.0, autoFit: true }, '*');
                onVocalize('EXACT PERFECT RATIO AUTO FIT APPLIED TO RESOLUTION');
              }}
              className={`px-1.5 py-0.5 rounded font-bold transition-colors cursor-pointer ${
                isAutoFit
                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-500'
                  : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
              title="Calculate exact perfect ratio size to fit screen and resolution"
            >
              AUTO RATIO
            </button>
            <button
              onClick={() => {
                setScaleZoom(1.0);
                setIsAutoFit(false);
                iframeRef.current?.contentWindow?.postMessage({ type: 'SET_SCALE_ZOOM', zoom: 1.0, autoFit: false }, '*');
                onVocalize('SCALE RESET TO 1.0X');
              }}
              className="px-1 py-0.2 rounded bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer"
              title="Reset zoom to 1.0x"
            >
              1:1
            </button>
          </div>

          {/* Frame Aspect Ratio Controls */}
          <div className="inline-flex rounded border border-slate-800 bg-slate-900/60 p-0.5 text-[10px]">
            <button
              onClick={() => setFrameAspect('fill')}
              className={`px-1.5 py-0.5 rounded cursor-pointer ${
                frameAspect === 'fill' ? 'bg-slate-700 text-white font-bold' : 'text-slate-400 hover:text-white'
              }`}
              title="Full Auto-Resize Centered Fit"
            >
              FIT
            </button>
            <button
              onClick={() => setFrameAspect('16_9')}
              className={`px-1.5 py-0.5 rounded cursor-pointer ${
                frameAspect === '16_9' ? 'bg-slate-700 text-white font-bold' : 'text-slate-400 hover:text-white'
              }`}
              title="16:9 Centered Aspect Box"
            >
              16:9
            </button>
            <button
              onClick={() => setFrameAspect('1_1')}
              className={`px-1.5 py-0.5 rounded cursor-pointer ${
                frameAspect === '1_1' ? 'bg-slate-700 text-white font-bold' : 'text-slate-400 hover:text-white'
              }`}
              title="1:1 Centered Square Box"
            >
              1:1
            </button>
            <button
              onClick={() => setFrameAspect('4_3')}
              className={`px-1.5 py-0.5 rounded cursor-pointer ${
                frameAspect === '4_3' ? 'bg-slate-700 text-white font-bold' : 'text-slate-400 hover:text-white'
              }`}
              title="4:3 Centered Aspect Box"
            >
              4:3
            </button>
          </div>

          {/* Toggle 50% Reticle Crosshairs */}
          <button
            onClick={() => setShowCenterReticle(!showCenterReticle)}
            className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] border cursor-pointer ${
              showCenterReticle
                ? 'bg-cyan-950 text-cyan-300 border-cyan-600'
                : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'
            }`}
            title="Toggle 50% intersection crosshair guidelines"
          >
            <Crosshair className="w-2.5 h-2.5" />
            <span>{showCenterReticle ? 'RETICLE' : 'NO RETICLE'}</span>
          </button>

          {/* Standalone link to raw uploaded HTML */}
          {/* Standalone link to raw uploaded HTML */}
          <a
            href="/thebasegrid.html"
            target="_blank"
            rel="noopener noreferrer"
            className="p-1 rounded bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-cyan-300 border border-slate-700"
            title="Open uploaded HTML (thebasegrid.html) directly in standalone browser tab"
          >
            <ExternalLink className="w-3 h-3" />
          </a>

          {/* Standalone link to zero-UI Graphed Sephiroth Lattice HTML */}
          <a
            href="/sephiroth_lattice.html"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-950/80 hover:bg-amber-900 text-amber-300 hover:text-white border border-amber-600/60"
            title="Open Graphed Sephiroth Lattice (Zero UI standalone .html file) directly in new browser tab"
          >
            <ExternalLink className="w-2.5 h-2.5" />
            <span className="text-[10px]">SEPHIROTH.HTML</span>
          </a>
        </div>
      </div>
      )}

      {/* Main Centered Frame Stage inside Instance */}
      <div
        className={`relative flex-1 w-full h-full overflow-hidden bg-[#020617] flex items-center justify-center transition-all duration-200 ${
          hideAllUI ? 'p-0' : 'p-2 sm:p-4'
        }`}
        onWheel={(e) => {
          if (e.ctrlKey || e.metaKey || e.shiftKey) {
            e.preventDefault();
            const delta = e.deltaY < 0 ? 0.08 : -0.08;
            const next = Math.max(0.4, Math.min(3.5, Number((scaleZoom + delta).toFixed(2))));
            setScaleZoom(next);
            setIsAutoFit(false);
            iframeRef.current?.contentWindow?.postMessage({ type: 'SET_SCALE_ZOOM', zoom: next, autoFit: false }, '*');
          }
        }}
      >
        {/* Floating Restore UI Button when all UI is hidden */}
        {hideAllUI && (
          <button
            onClick={() => {
              setHideAllUI(false);
              onVocalize('UI CONTROLS RESTORED');
            }}
            className="absolute top-3 right-3 z-50 flex items-center gap-1.5 px-3 py-1.5 rounded bg-slate-950/85 hover:bg-slate-900 text-amber-300 hover:text-white border border-amber-500/50 hover:border-amber-400 text-xs font-mono shadow-2xl backdrop-blur cursor-pointer transition-all opacity-40 hover:opacity-100"
            title="Restore UI controls (Keyboard shortcut: 'H')"
          >
            <Eye className="w-3.5 h-3.5 text-amber-400" />
            <span>RESTORE UI [H]</span>
          </button>
        )}

        {/* The Frame Box: Centered within instance with auto-resize and boundary containment */}
        <div
          className={`relative transition-all duration-300 flex items-center justify-center overflow-hidden ${
            hideAllUI
              ? 'w-full h-full rounded-none border-0 bg-[#030712] shadow-none'
              : frameAspect === 'fill'
              ? 'w-full h-full rounded-lg border border-cyan-500/35 bg-[#030712] shadow-[0_0_30px_rgba(6,182,212,0.18)]'
              : frameAspect === '16_9'
              ? 'w-full aspect-video max-h-full max-w-full rounded-lg border border-cyan-500/35 bg-[#030712] shadow-[0_0_30px_rgba(6,182,212,0.18)]'
              : frameAspect === '1_1'
              ? 'h-full aspect-square max-w-full max-h-full rounded-lg border border-cyan-500/35 bg-[#030712] shadow-[0_0_30px_rgba(6,182,212,0.18)]'
              : 'w-full aspect-[4/3] max-h-full max-w-full rounded-lg border border-cyan-500/35 bg-[#030712] shadow-[0_0_30px_rgba(6,182,212,0.18)]'
          }`}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
        >
          {/* Top Frame Bezel Header Indicator (Hidden when hideAllUI is active) */}
          {!hideAllUI && (
            <div className="absolute top-0 left-0 right-0 h-6 bg-slate-950/85 backdrop-blur-md border-b border-cyan-500/20 px-2.5 flex items-center justify-between text-[10px] text-cyan-300 font-mono z-30 pointer-events-none">
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                <span className="font-bold tracking-wider">
                  {frameSource === 'sephiroth_lattice'
                    ? 'GRAPHED SEPHIROTH LATTICE // SACRED TREE OF LIFE (10 NODES + 22 PATHS)'
                    : frameSource === 'uploaded_html'
                    ? 'UPLOADED HTML FRAME // ORIGIN (0.0.0.0) ANCHORED AT 50% CENTER'
                    : frameSource === 'native_canvas'
                    ? 'NATIVE DUAL-CANVAS // ORIGIN (0.0.0.0) ANCHORED AT 50% CENTER'
                    : 'HYBRID COMPOSITE FRAME // ORIGIN (0.0.0.0) ANCHORED'}
                </span>
              </div>
              <div className="flex items-center gap-2 text-slate-400">
                <span className="text-emerald-400 font-bold">ZERO DRIFT</span>
                <span className="text-slate-600">|</span>
                <span className="text-sky-300">SCALE: {isAutoFit ? 'AUTO FIT' : `${Math.round(scaleZoom * 100)}%`}</span>
              </div>
            </div>
          )}

          {/* 50% Intersection Center Reticle Overlay (Hidden when hideAllUI is active) */}
          {!hideAllUI && showCenterReticle && (
            <div className="absolute inset-0 pointer-events-none z-25 flex items-center justify-center">
              {/* Horizontal 50% axis line */}
              <div className="absolute top-1/2 left-0 right-0 h-px bg-cyan-400/25 border-b border-dashed border-cyan-400/35" />
              {/* Vertical 50% axis line */}
              <div className="absolute left-1/2 top-0 bottom-0 w-px bg-cyan-400/25 border-r border-dashed border-cyan-400/35" />
              {/* Center 50% intersection target ring */}
              <div className="w-10 h-10 rounded-full border border-cyan-400/50 flex items-center justify-center">
                <div className="w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-[0_0_8px_#38bdf8]" />
              </div>
              <span className="absolute top-1/2 left-1/2 ml-3 -mt-4 text-[9px] font-mono text-cyan-300 bg-slate-950/90 px-1.5 py-0.5 rounded border border-cyan-500/40 shadow">
                0.0.0.0 ANCHOR (50% CENTER)
              </span>
            </div>
          )}

          {/* VIEW MODE: Standalone Zero-UI Graphed Sephiroth Lattice HTML Frame */}
          {frameSource === 'sephiroth_lattice' && (
            <iframe
              src="/sephiroth_lattice.html"
              title="Graphed Sephiroth Lattice (Zero UI Standalone HTML)"
              className="w-full h-full border-0 block relative z-10"
            />
          )}

          {/* VIEW MODE 1: Uploaded HTML Frame */}
          {(frameSource === 'uploaded_html' || frameSource === 'split_overlay') && (
            <iframe
              ref={iframeRef}
              src="/thebasegrid.html"
              title="Raw WebGL Six-Axis Sierpinski Centered Frame"
              className="w-full h-full border-0 block relative z-10"
              style={{
                pointerEvents: frameSource === 'uploaded_html' ? 'auto' : 'none',
              }}
              onLoad={() => {
                iframeRef.current?.contentWindow?.postMessage({
                  type: 'SET_SCALE_ZOOM',
                  zoom: isAutoFit ? 1.0 : scaleZoom,
                  autoFit: isAutoFit,
                }, '*');
              }}
            />
          )}

          {/* VIEW MODE 2: Native Dual-Canvas (WebGL Sierpinski Layer + 2D Merkle Graph) */}
          {(frameSource === 'native_canvas' || frameSource === 'split_overlay') && (
            <div className="absolute inset-0 w-full h-full overflow-hidden">
              {/* Layer 1: Background WebGL Six-Axis Sierpinski Lattice */}
              {frameSource === 'native_canvas' && (
                <canvas
                  ref={webglCanvasRef}
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full block z-0"
                />
              )}

              {/* Layer 2: Foreground 2D Graph Overlay */}
              <canvas
                ref={graphCanvasRef}
                className="absolute inset-0 w-full h-full block z-15 pointer-events-none"
              />
            </div>
          )}

          {/* HUD Coordinate Math Matrix Readout Overlay inside the Centered Frame (Hidden when hideAllUI is active) */}
          {!hideAllUI && (
            <div className="absolute bottom-2 left-2 right-2 bg-slate-900/90 backdrop-blur-md p-2 rounded border border-cyan-900/60 text-[10px] text-slate-400 font-mono flex flex-wrap justify-between items-center pointer-events-none z-30">
              <div className="flex items-center gap-3">
                <div>
                  Frame Base:{' '}
                  <span className="text-cyan-400 font-bold">
                    {frameSource === 'sephiroth_lattice'
                      ? 'Graphed Sephiroth Lattice (Zero UI)'
                      : 'Six-Axis Sierpinski [50% Center Aligned]'}
                  </span>
                </div>
                <div className="hidden sm:inline">
                  Motion:{' '}
                  <span className="text-emerald-400 font-bold">Static Zero Drift</span>
                </div>
                <div className="hidden md:inline">
                  Origin:{' '}
                  <span className="text-rose-400 font-bold">
                    {voidActive ? 'void(0.0.0.0) 45° Geodesic' : forestMode === 'merkle_yggdrasil' ? 'Merkle Yggdrasil' : 'Rolling Stack'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span style={{ color: `hsl(${telemetryHue}, 90%, 60%)` }} className="font-bold">
                  Telemetry HSL: {telemetryHue}°
                </span>
                <span className="text-slate-600">|</span>
                <span className="text-sky-300">Rate: +{(computationRate * 0.1).toFixed(1)}ns steps</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
