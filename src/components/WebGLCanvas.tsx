import React, { useEffect, useRef } from 'react';

interface WebGLCanvasProps {
  rotationX: number;
  rotationY: number;
  onRotationChange: (x: number, y: number) => void;
  screensaverActive: boolean;
  privacyShield: boolean;
  onWakeActivity: () => void;
}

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

export const WebGLCanvas: React.FC<WebGLCanvasProps> = ({
  rotationX,
  rotationY,
  onRotationChange,
  screensaverActive,
  privacyShield,
  onWakeActivity,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rotXRef = useRef(rotationX);
  const rotYRef = useRef(rotationY);
  const isDraggingRef = useRef(false);
  const prevMouseRef = useRef({ x: 0, y: 0 });

  // Keep ref synchronized with prop
  useEffect(() => {
    rotXRef.current = rotationX;
    rotYRef.current = rotationY;
  }, [rotationX, rotationY]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl');
    if (!gl) return;

    // Generate 6-Axis Sierpinski / Von Neumann Fractal Geometry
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
        triangularFaceCombinations.forEach((comb) => {
          const centroid = new Vector3()
            .add(localVertices[comb[0]])
            .add(localVertices[comb[1]])
            .add(localVertices[comb[2]])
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

    const vsSource = `
      attribute vec3 aPosition;
      uniform mat4 uMVP;
      void main() {
        gl_Position = uMVP * vec4(aPosition, 1.0);
        gl_PointSize = 3.5;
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
      const shader = glCtx.createShader(type)!;
      glCtx.shaderSource(shader, source);
      glCtx.compileShader(shader);
      return shader;
    }

    const vertexShader = createShader(gl, gl.VERTEX_SHADER, vsSource);
    const fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fsSource);
    const program = gl.createProgram()!;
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
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          let s = 0;
          for (let i = 0; i < 4; i++) s += a[r * 4 + i] * b[i * 4 + c];
          out[r * 4 + c] = s;
        }
      }
      return out;
    }

    function handleResize() {
      if (!canvas || !gl) return;
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    }

    window.addEventListener('resize', handleResize);
    handleResize();

    let animationFrameId: number;
    let lastTime = 0;
    const glCtx = gl;

    function render(time: number) {
      if (!glCtx || !canvas) return;
      time *= 0.001;
      const deltaTime = lastTime === 0 ? 0 : time - lastTime;
      lastTime = time;

      if (!isDraggingRef.current) {
        // Gentle automated trajectory drift
        rotYRef.current += deltaTime * 0.12;
        rotXRef.current += deltaTime * 0.05;
      }

      glCtx.clearColor(0.011, 0.027, 0.071, 1.0); // #030712 deep void
      glCtx.clear(glCtx.COLOR_BUFFER_BIT | glCtx.DEPTH_BUFFER_BIT);
      glCtx.enable(glCtx.DEPTH_TEST);
      glCtx.enable(glCtx.BLEND);
      glCtx.blendFunc(glCtx.SRC_ALPHA, glCtx.ONE);

      const aspect = glCtx.canvas.width / glCtx.canvas.height;
      const projection = getPerspectiveMatrix((45 * Math.PI) / 180, aspect, 0.1, 100);

      const cosX = Math.cos(rotXRef.current);
      const sinX = Math.sin(rotXRef.current);
      const cosY = Math.cos(rotYRef.current);
      const sinY = Math.sin(rotYRef.current);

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

      // 1. Cyan Lines Layer
      glCtx.bindBuffer(glCtx.ARRAY_BUFFER, lineBuffer);
      glCtx.vertexAttribPointer(aPosition, 3, glCtx.FLOAT, false, 0, 0);
      glCtx.uniform4f(uColor, 0.02, 0.71, 0.83, 0.45);
      glCtx.drawArrays(glCtx.LINES, 0, sierpinskiLinePositions.length / 3);

      // 2. Pink Centers Layer
      glCtx.bindBuffer(glCtx.ARRAY_BUFFER, faceBuffer);
      glCtx.vertexAttribPointer(aPosition, 3, glCtx.FLOAT, false, 0, 0);
      glCtx.uniform4f(uColor, 0.96, 0.25, 0.37, 0.85);
      glCtx.drawArrays(glCtx.POINTS, 0, fractalFaceCenters.length / 3);

      // 3. Emerald Midpoints Layer
      glCtx.bindBuffer(glCtx.ARRAY_BUFFER, edgeBuffer);
      glCtx.vertexAttribPointer(aPosition, 3, glCtx.FLOAT, false, 0, 0);
      glCtx.uniform4f(uColor, 0.06, 0.73, 0.51, 0.85);
      glCtx.drawArrays(glCtx.POINTS, 0, fractalEdgePoints.length / 3);

      animationFrameId = requestAnimationFrame(render);
    }

    animationFrameId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  // Mouse drag support for interactive 3D rotation
  const handleMouseDown = (e: React.MouseEvent) => {
    isDraggingRef.current = true;
    prevMouseRef.current = { x: e.clientX, y: e.clientY };
    onWakeActivity();
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDraggingRef.current) return;
    const deltaX = e.clientX - prevMouseRef.current.x;
    const deltaY = e.clientY - prevMouseRef.current.y;
    prevMouseRef.current = { x: e.clientX, y: e.clientY };

    const newRotX = rotXRef.current + deltaY * 0.008;
    const newRotY = rotYRef.current + deltaX * 0.008;
    rotXRef.current = newRotX;
    rotYRef.current = newRotY;
    onRotationChange(newRotX, newRotY);
    onWakeActivity();
  };

  const handleMouseUp = () => {
    isDraggingRef.current = false;
  };

  const opacity = privacyShield || screensaverActive ? 1.0 : 0.3;

  return (
    <canvas
      ref={canvasRef}
      id="webgl-canvas"
      aria-label="3D Recursive WebGL Sierpinski Fractal Canvas (Von Neumann Geometry Layer)"
      role="img"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        zIndex: 1,
        display: 'block',
        pointerEvents: screensaverActive ? 'auto' : 'none',
        opacity,
        transition: 'opacity 0.5s ease',
      }}
      onMouseDown={screensaverActive ? handleMouseDown : undefined}
      onMouseMove={screensaverActive ? handleMouseMove : undefined}
      onMouseUp={screensaverActive ? handleMouseUp : undefined}
      onClick={screensaverActive ? onWakeActivity : undefined}
    />
  );
};
