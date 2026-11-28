import React, { useRef, useEffect, useState, useMemo } from 'react';
import {
  Box,
  RotateCcw,
  Sparkles,
  GitBranch,
  Database,
  Crosshair,
  ExternalLink,
  Layers,
  Zap,
  Play,
  Pause,
  Maximize2,
  Minimize2,
  Sliders,
} from 'lucide-react';
import { SparsebandNode, SAMPLE_GITHUB_REPOSITORIES } from '../types/sparsebundle';
import { HashInversionSolver, InversionSolveResult } from '../engine/hashInversionSolver';

interface RubiksSolventCanvasProps {
  onSelectBand: (band: SparsebandNode) => void;
  telemetryHue: number;
  computationRate: number;
  onVocalize: (text: string) => void;
}

const RUBIKS_FACES = ['FRONT', 'BACK', 'TOP', 'BOTTOM', 'LEFT', 'RIGHT'] as const;

export const RubiksSolventCanvas: React.FC<RubiksSolventCanvasProps> = ({
  onSelectBand,
  telemetryHue,
  computationRate,
  onVocalize,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameRef = useRef<number>(0);

  // Rubik's Cube 3D Rotation angles
  const [rotX, setRotX] = useState<number>(0.4);
  const [rotY, setRotY] = useState<number>(0.6);
  const [rotZ, setRotZ] = useState<number>(0.0);
  const isDraggingRef = useRef<boolean>(false);
  const lastMouseRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Speed & Scalable Reducible Coefficient State
  const [scaleCoeff, setScaleCoeff] = useState<number>(1.0); // 1:1 scale
  const [isSolving, setIsSolving] = useState<boolean>(true);
  const [activeFaceShift, setActiveFaceShift] = useState<string>('RIGHT_FACE_HORIZONTAL');
  const [solvePrime, setSolvePrime] = useState<string>('388613');
  const [lastInversionResult, setLastInversionResult] = useState<InversionSolveResult | null>(null);
  const [hoveredBandId, setHoveredBandId] = useState<string | null>(null);

  // Generate 26 Sparseband Nodes across Rubik's Cube topology
  const sparsebands: SparsebandNode[] = useMemo(() => {
    const list: SparsebandNode[] = [];
    let idx = 0;

    for (let x = -1; x <= 1; x++) {
      for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
          if (x === 0 && y === 0 && z === 0) continue; // center core is the HTML square render

          const face: SparsebandNode['rubiksFace'] =
            z === 1 ? 'FRONT' : z === -1 ? 'BACK' : y === 1 ? 'TOP' : y === -1 ? 'BOTTOM' : x === -1 ? 'LEFT' : 'RIGHT';
          
          const repo = SAMPLE_GITHUB_REPOSITORIES[idx % SAMPLE_GITHUB_REPOSITORIES.length];
          const bandId = `band-8mb-${String(idx + 1).padStart(2, '0')}`;
          const hue = (idx * 14 + 35) % 360;

          list.push({
            bandId,
            bandIndex: idx + 1,
            totalSizeBytes: 8388608,
            reservedSizeBytes: 388608,
            payloadSizeBytes: 8000000,
            allocatedPayloadBytes: Math.floor(6400000 + Math.random() * 1500000),
            state: idx % 3 === 0 ? 'LOCKED' : idx % 2 === 0 ? 'SEALED' : 'STREAMING',
            vectorCoords: { x, y, z },
            rubiksFace: face,
            cubeRow: y + 1,
            cubeCol: x + 1,
            hueGradient: hue,
            triggerSchema: {
              schemaId: `schema-nac-${idx + 1}`,
              partitionOffsetBytes: 388608,
              nacSignature: `NAC_KEY_0x${(idx * 7919).toString(16).padStart(6, '0')}`,
              macOffset: `MAC_OFFSET_0x${(idx * 65537).toString(16).padStart(8, '0')}`,
              fnvBeatOffsetKey: `0xcbf29ce484222325_${idx}`,
              chainingLinkageNextBandId: `band-8mb-${String((idx + 2) > 26 ? 1 : idx + 2).padStart(2, '0')}`,
              chainingLinkagePrevBandId: `band-8mb-${String((idx === 0 ? 26 : idx)).padStart(2, '0')}`,
              huePercentileTarget: (hue + 45) % 360,
              inversionCheckBit: idx % 2,
              isLocked: true,
            },
            githubRepo: {
              fullName: repo.fullName,
              branch: repo.branch,
              stars: repo.stars,
              description: repo.description,
              commits: [
                {
                  sha: `commit-${Math.random().toString(36).substring(2, 9)}`,
                  author: 'gaia-kernel-dev',
                  message: `Sparseband sync: Chained 8MB partition with trigger schema 388608 bytes`,
                  timestamp: '04:12:00',
                  bandOffsetHex: '0x0005edc0',
                  byteSize: 388608,
                },
              ],
              files: repo.files,
            },
          });
          idx++;
        }
      }
    }
    return list;
  }, []);

  // Run initial hash inversion solver
  useEffect(() => {
    const res = HashInversionSolver.solveHashInversion('0x9083b6a8c4d21e0f', 388608n);
    setLastInversionResult(res);
    setSolvePrime(res.solvedPrime.toString());
  }, []);

  // 3D Canvas Projection and Rubik's Solvent Animation
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = (canvas.width = canvas.parentElement?.clientWidth || 700);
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

    let angleTick = 0;

    const render = () => {
      if (isSolving) {
        // Speed correlates to 1:1 scalable reducible coefficient equation: v = k * (1/scaleCoeff)
        const v = 0.005 * (1 / scaleCoeff);
        angleTick += v;
      }

      ctx.clearRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height / 2;
      const baseSize = Math.min(width, height) * 0.28 * scaleCoeff;

      // 3D Projection Matrices
      const currentRotX = rotX + (isSolving ? Math.sin(angleTick * 0.7) * 0.08 : 0);
      const currentRotY = rotY + (isSolving ? angleTick : 0);
      const currentRotZ = rotZ;

      const cosX = Math.cos(currentRotX);
      const sinX = Math.sin(currentRotX);
      const cosY = Math.cos(currentRotY);
      const sinY = Math.sin(currentRotY);
      const cosZ = Math.cos(currentRotZ);
      const sinZ = Math.sin(currentRotZ);

      // Project 3D vector to 2D screen
      const project3D = (x: number, y: number, z: number) => {
        // Rotate Y
        let x1 = x * cosY - z * sinY;
        let y1 = y;
        let z1 = x * sinY + z * cosY;

        // Rotate X
        let x2 = x1;
        let y2 = y1 * cosX - z1 * sinX;
        let z2 = y1 * sinX + z1 * cosX;

        // Rotate Z
        let x3 = x2 * cosZ - y2 * sinZ;
        let y3 = x2 * sinZ + y2 * cosZ;
        let z3 = z2;

        const fov = 650;
        const scale = fov / (fov + z3 + 300);
        return {
          px: cx + x3 * scale,
          py: cy + y3 * scale,
          pz: z3,
          scale,
        };
      };

      // 1. Draw Infinitely Tesselating Grid Lines radiating across the void
      ctx.save();
      ctx.strokeStyle = `hsla(${telemetryHue}, 60%, 40%, 0.12)`;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 6]);

      for (let r = 80; r <= 380; r += 60) {
        ctx.beginPath();
        ctx.arc(cx, cy, r * scaleCoeff, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // 2. Center HTML Square Core Border Indicator (Origin 0.0.0.0)
      const centerSquareSize = baseSize * 0.95;
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 12;
      ctx.strokeRect(cx - centerSquareSize / 2, cy - centerSquareSize / 2, centerSquareSize, centerSquareSize);
      ctx.shadowBlur = 0;

      // Draw Center Crosshair at 0.0.0.0
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
      ctx.setLineDash([2, 4]);
      ctx.beginPath();
      ctx.moveTo(cx - 30, cy);
      ctx.lineTo(cx + 30, cy);
      ctx.moveTo(cx, cy - 30);
      ctx.lineTo(cx, cy + 30);
      ctx.stroke();
      ctx.restore();

      // 3. Render 3D Rubik's Cube Sparseband Nodes
      // Sort nodes back-to-front for proper depth occlusion
      const projectedNodes = sparsebands.map((node) => {
        const cellSize = baseSize * 0.65;
        const spacing = 1.15;
        const wx = node.vectorCoords.x * cellSize * spacing;
        const wy = node.vectorCoords.y * cellSize * spacing;
        const wz = node.vectorCoords.z * cellSize * spacing;

        const proj = project3D(wx, wy, wz);
        return { node, proj, wx, wy, wz };
      });

      projectedNodes.sort((a, b) => b.proj.pz - a.proj.pz);

      // Render each sparseband cube cell
      projectedNodes.forEach(({ node, proj }) => {
        const isHovered = hoveredBandId === node.bandId;
        const cellRadius = Math.max(12, 24 * proj.scale * scaleCoeff);

        ctx.save();
        ctx.translate(proj.px, proj.py);

        // Cube cell background
        const nodeHue = (node.hueGradient + telemetryHue * 0.2) % 360;
        ctx.fillStyle = isHovered
          ? `hsla(${nodeHue}, 90%, 60%, 0.85)`
          : `hsla(${nodeHue}, 80%, 45%, 0.45)`;

        ctx.strokeStyle = isHovered
          ? '#ffffff'
          : `hsla(${nodeHue}, 90%, 65%, 0.75)`;
        ctx.lineWidth = isHovered ? 2.5 : 1.2;

        // Draw 3D-styled rounded cube face
        ctx.beginPath();
        ctx.roundRect(-cellRadius, -cellRadius, cellRadius * 2, cellRadius * 2, 4);
        ctx.fill();
        ctx.stroke();

        // 388,608 bytes Partition Indicator Bar across bottom of cell
        const partitionHeight = Math.max(3, cellRadius * 0.28);
        ctx.fillStyle = '#f43f5e'; // Rose hue for 388608 partition
        ctx.fillRect(-cellRadius + 2, cellRadius - partitionHeight - 2, cellRadius * 2 - 4, partitionHeight);

        // Cell Text Label: Band ID & GitHub repo badge
        if (cellRadius > 14) {
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 8px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`B${node.bandIndex}`, 0, -2);

          ctx.font = '7px monospace';
          ctx.fillStyle = '#94a3b8';
          ctx.fillText('8MB', 0, 8);
        }

        ctx.restore();
      });

      // 4. Connecting Chained Solve Vectors between Sequential Sparsebands
      ctx.save();
      ctx.strokeStyle = `hsla(${telemetryHue}, 85%, 60%, 0.4)`;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 4]);

      for (let i = 0; i < projectedNodes.length - 1; i += 2) {
        const p1 = projectedNodes[i].proj;
        const p2 = projectedNodes[i + 1].proj;
        ctx.beginPath();
        ctx.moveTo(p1.px, p1.py);
        ctx.lineTo(p2.px, p2.py);
        ctx.stroke();
      }
      ctx.restore();

      animFrameRef.current = requestAnimationFrame(render);
    };

    animFrameRef.current = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animFrameRef.current);
      resizeObserver.disconnect();
    };
  }, [rotX, rotY, rotZ, scaleCoeff, isSolving, telemetryHue, sparsebands, hoveredBandId]);

  // Mouse drag listeners for 3D rotation
  const handleMouseDown = (e: React.MouseEvent) => {
    isDraggingRef.current = true;
    lastMouseRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDraggingRef.current) {
      // Hit-test nodes for hover tooltip
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = rect.width;
      const height = rect.height;
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      // Approximate hit-test
      const hit = sparsebands.find((b) => {
        const dist = Math.hypot((width / 2 + b.vectorCoords.x * 60) - mouseX, (height / 2 + b.vectorCoords.y * 60) - mouseY);
        return dist < 30;
      });
      setHoveredBandId(hit ? hit.bandId : null);
      return;
    }

    const deltaX = e.clientX - lastMouseRef.current.x;
    const deltaY = e.clientY - lastMouseRef.current.y;
    lastMouseRef.current = { x: e.clientX, y: e.clientY };

    setRotY((prev) => prev + deltaX * 0.008);
    setRotX((prev) => prev + deltaY * 0.008);
  };

  const handleMouseUp = () => {
    isDraggingRef.current = false;
  };

  // Canvas Click: open hovered Sparseband
  const handleCanvasClick = (e: React.MouseEvent) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    // Pick closest node to click
    const width = rect.width;
    const height = rect.height;
    let closestBand = sparsebands[0];
    let minDist = 9999;

    sparsebands.forEach((b) => {
      const approxX = width / 2 + b.vectorCoords.x * 75 * scaleCoeff;
      const approxY = height / 2 + b.vectorCoords.y * 75 * scaleCoeff;
      const d = Math.hypot(approxX - clickX, approxY - clickY);
      if (d < minDist) {
        minDist = d;
        closestBand = b;
      }
    });

    if (minDist < 60) {
      onSelectBand(closestBand);
      onVocalize(`OPENED SPARSEBUNDLE 8MB BAND ${closestBand.bandIndex} // GITHUB: ${closestBand.githubRepo.fullName}`);
    }
  };

  const handleTriggerRubiksSolver = () => {
    setIsSolving(!isSolving);
    onVocalize(isSolving ? 'RUBIKS CUBE SOLVENT PAUSED' : 'RUBIKS CUBE SOLVENT ENGINE ENGAGED: COEFFICIENT SHIFT ACTIVE');
  };

  const handleExecuteInverseHashSolve = () => {
    const nextTarget = `0x${Math.random().toString(16).substring(2, 10)}${Math.random().toString(16).substring(2, 10)}`;
    const res = HashInversionSolver.solveHashInversion(nextTarget, 388608n);
    setLastInversionResult(res);
    setSolvePrime(res.solvedPrime.toString());
    onVocalize(`INVERSE PRIME SOLVED: ${res.solvedPrime} // 1-TICK BIT FLIP LOCKED`);
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full bg-[#030712] overflow-hidden flex flex-col font-mono select-none"
    >
      {/* Top Header HUD for Rubik's Solvent & AI Storage Database Layer */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-slate-950/90 border-b border-rose-900/50 backdrop-blur-md z-20 text-xs">
        <div className="flex items-center gap-2">
          <Box className="w-4 h-4 text-rose-400 animate-spin" style={{ animationDuration: '12s' }} />
          <span className="font-bold text-slate-100 uppercase tracking-wider">
            AI Storage Database Layer // Infinite Rubik's Solvent Void
          </span>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-800 font-mono">
            8MB Sparseband Grid [388,608 Reserved]
          </span>
        </div>

        {/* Solver Controls */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {/* Rubik's Solveant Toggle */}
          <button
            onClick={handleTriggerRubiksSolver}
            className={`flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-bold border transition-colors cursor-pointer ${
              isSolving
                ? 'bg-rose-950 text-rose-300 border-rose-500 shadow-sm shadow-rose-950/50'
                : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'
            }`}
            title="Toggle Rubik's cube solvent algorithm face rotation"
          >
            {isSolving ? <Pause className="w-3 h-3 text-rose-400" /> : <Play className="w-3 h-3" />}
            <span>{isSolving ? 'SOLVENT [ACTIVE]' : 'START SOLVER'}</span>
          </button>

          {/* Inverse Prime Solve Button */}
          <button
            onClick={handleExecuteInverseHashSolve}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-sky-950 hover:bg-sky-900 text-sky-300 border border-sky-600 text-[11px] font-bold transition-colors cursor-pointer shadow-sm shadow-sky-950/40"
            title="Run inverse prime hash solver with back-3 traversal and 1-tick bit flip"
          >
            <Zap className="w-3 h-3 text-sky-400" />
            <span>SOLVE INVERSE PRIME</span>
          </button>

          {/* 1:1 Scalable Reducible Coefficient Slider */}
          <div className="flex items-center gap-1.5 bg-slate-900/90 border border-slate-800 rounded px-2 py-0.5 text-[10px]">
            <span className="text-slate-400">COEFF:</span>
            <input
              type="range"
              min="0.5"
              max="2.0"
              step="0.1"
              value={scaleCoeff}
              onChange={(e) => setScaleCoeff(Number(e.target.value))}
              className="w-16 accent-rose-500 cursor-pointer"
              title="1:1 Scalable Reducible Coefficient Equation (v = k / s)"
            />
            <span className="text-rose-400 font-bold">{scaleCoeff.toFixed(1)}x</span>
          </div>

          {/* Reset Rotation */}
          <button
            onClick={() => {
              setRotX(0.4);
              setRotY(0.6);
              setRotZ(0.0);
              setScaleCoeff(1.0);
              onVocalize('ORIENTATION RESET TO CANONICAL 0.0.0.0 CENTER');
            }}
            className="p-1 rounded bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-700 cursor-pointer"
            title="Reset to 0.0.0.0 canonical center"
          >
            <RotateCcw className="w-3 h-3 text-cyan-400" />
          </button>
        </div>
      </div>

      {/* Main Center Canvas with Background Render */}
      <div
        className="relative flex-1 w-full h-full overflow-hidden cursor-grab active:cursor-grabbing"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onClick={handleCanvasClick}
      >
        {/* Background Render: Centered HTML Square Instance */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-0 opacity-40">
          <div className="w-[340px] h-[340px] border border-cyan-500/30 rounded-lg overflow-hidden bg-slate-950 shadow-[0_0_40px_rgba(6,182,212,0.15)] flex items-center justify-center relative">
            <iframe
              src="/thebasegrid.html"
              title="Centered HTML Square Background Render"
              className="w-full h-full border-0 block"
            />
          </div>
        </div>

        {/* 3D Rubik's Solvent & Sparsebundle Grid Canvas Overlay */}
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full block z-10"
        />

        {/* HUD Quick Info Badge: Click to inspect code repo */}
        <div className="absolute top-3 left-3 bg-slate-950/85 backdrop-blur-md p-2 rounded border border-rose-900/60 text-[10px] text-slate-300 font-mono z-20 pointer-events-none">
          <div className="flex items-center gap-1.5 text-rose-400 font-bold mb-0.5">
            <Database className="w-3.5 h-3.5" />
            <span>CLICKABLE SPARSEBUNDLE 8MB BANDS</span>
          </div>
          <div className="text-slate-400 text-[9px]">
            Click any cell to open GitHub repository &amp; 388,608 trigger schema
          </div>
        </div>

        {/* HUD Solveant Status & Chained Inversion Prime Readout */}
        <div className="absolute bottom-2 left-2 right-2 bg-slate-900/90 backdrop-blur-md p-2 rounded border border-rose-900/60 text-[10px] text-slate-400 font-mono flex flex-wrap justify-between items-center z-20 pointer-events-none">
          <div className="flex items-center gap-3">
            <div>
              Solved Prime:{' '}
              <span className="text-emerald-400 font-bold">{solvePrime}</span>
            </div>
            <div className="hidden sm:inline">
              Chained Hue:{' '}
              <span className="text-rose-400 font-bold">
                {lastInversionResult?.finalHueGradient.startHue}° &rarr;{' '}
                {lastInversionResult?.finalHueGradient.endHue}°
              </span>
            </div>
            <div className="hidden md:inline">
              Partition:{' '}
              <span className="text-sky-300 font-bold">388,608 bytes [LOCKED]</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-500">Algorithm:</span>
            <span className="text-rose-300 font-bold">
              {lastInversionResult?.steps[lastInversionResult.steps.length - 1]?.direction || 'LOCKED'}{' '}
              // 1-Tick Bit Flip
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
