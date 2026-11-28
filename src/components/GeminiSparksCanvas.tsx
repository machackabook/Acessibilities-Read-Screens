import React, { useEffect, useRef, useState, useCallback } from 'react';
import { ResearchGraphNode } from '../types/terminal';
import {
  Sparkles,
  RotateCcw,
  Volume2,
  VolumeX,
  FastForward,
  Maximize2,
  CheckCircle,
  Activity,
  Compass,
} from 'lucide-react';

interface GeminiSparksCanvasProps {
  reverseMode: boolean;
  onToggleReverse: () => void;
  sonificationEnabled: boolean;
  onToggleSonification: () => void;
  flowSpeed: number;
  onChangeSpeed: (speed: number) => void;
  graphNodes: ResearchGraphNode[];
  activeNodeId: string | null;
  onSelectNode: (node: ResearchGraphNode) => void;
  onVocalize: (text: string) => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseRadius: number;
  radius: number;
  alpha: number;
  colorIndex: number;
  phase: number;
  orbitRadius: number;
  orbitAngle: number;
  orbitSpeed: number;
}

export const GeminiSparksCanvas: React.FC<GeminiSparksCanvasProps> = ({
  reverseMode,
  onToggleReverse,
  sonificationEnabled,
  onToggleSonification,
  flowSpeed,
  onChangeSpeed,
  graphNodes,
  activeNodeId,
  onSelectNode,
  onVocalize,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const animFrameRef = useRef<number>(0);
  const [hoveredNode, setHoveredNode] = useState<ResearchGraphNode | null>(null);

  // Initialize Web Audio API Sonification Engine
  const playSonificationTone = useCallback(
    (frequency: number, duration = 0.25) => {
      if (!sonificationEnabled) return;
      try {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioContextClass) return;

        if (!audioCtxRef.current || audioCtxRef.current.state === 'suspended') {
          audioCtxRef.current = new AudioContextClass();
        }

        const ctx = audioCtxRef.current;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        // Sinusoidal warm tone with gentle attack/decay envelope
        osc.type = reverseMode ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(frequency, ctx.currentTime);

        gain.gain.setValueAtTime(0.001, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start();
        osc.stop(ctx.currentTime + duration);
      } catch (err) {
        console.warn('Sonification audio error:', err);
      }
    },
    [sonificationEnabled, reverseMode]
  );

  // Initialize particles
  useEffect(() => {
    const particleCount = 120;
    const particles: Particle[] = [];
    for (let i = 0; i < particleCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 40 + Math.random() * 260;
      particles.push({
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist,
        vx: (Math.random() - 0.5) * 0.8,
        vy: (Math.random() - 0.5) * 0.8,
        baseRadius: 1.2 + Math.random() * 2.4,
        radius: 1.5,
        alpha: 0.3 + Math.random() * 0.7,
        colorIndex: Math.floor(Math.random() * 4),
        phase: Math.random() * Math.PI * 2,
        orbitRadius: dist,
        orbitAngle: angle,
        orbitSpeed: (0.003 + Math.random() * 0.006) * (Math.random() > 0.5 ? 1 : -1),
      });
    }
    particlesRef.current = particles;
  }, []);

  // Main Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = (canvas.width = canvas.parentElement?.clientWidth || 600);
    let height = (canvas.height = canvas.parentElement?.clientHeight || 500);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = canvas.parentElement?.clientWidth || 600;
      height = canvas.height = canvas.parentElement?.clientHeight || 500;
    };
    window.addEventListener('resize', handleResize);

    let time = 0;

    const render = () => {
      time += 0.016 * flowSpeed;
      const effectiveTime = reverseMode ? -time : time;

      ctx.clearRect(0, 0, width, height);

      // Deep Space background with subtle radial glow
      const cx = width / 2;
      const cy = height / 2;

      const bgGradient = ctx.createRadialGradient(cx, cy, 20, cx, cy, Math.max(width, height) * 0.6);
      if (!reverseMode) {
        // Forward: Gemini Indigo / Violet
        bgGradient.addColorStop(0, 'rgba(49, 46, 129, 0.45)');
        bgGradient.addColorStop(0.5, 'rgba(15, 23, 42, 0.75)');
        bgGradient.addColorStop(1, 'rgba(3, 7, 18, 0.95)');
      } else {
        // Reverse Mode: Inverted Solar Gold / Rose / Void
        bgGradient.addColorStop(0, 'rgba(154, 52, 18, 0.45)');
        bgGradient.addColorStop(0.5, 'rgba(30, 27, 75, 0.75)');
        bgGradient.addColorStop(1, 'rgba(2, 6, 23, 0.95)');
      }
      ctx.fillStyle = bgGradient;
      ctx.fillRect(0, 0, width, height);

      ctx.save();
      ctx.translate(cx, cy);

      // 1. Render Multi-pole Harmonic Gemini Energy Wave Strands (Bezier curves)
      const strandCount = 6;
      ctx.lineWidth = 1.5;
      for (let s = 0; s < strandCount; s++) {
        const strandAngle = (s * Math.PI) / 3 + effectiveTime * 0.2;
        const color = !reverseMode
          ? s % 2 === 0
            ? 'rgba(56, 189, 248, 0.35)' // Cyan
            : 'rgba(168, 85, 247, 0.35)' // Purple
          : s % 2 === 0
          ? 'rgba(245, 158, 11, 0.4)' // Amber
          : 'rgba(244, 63, 94, 0.4)'; // Rose

        ctx.strokeStyle = color;
        ctx.beginPath();
        const p1x = Math.cos(strandAngle) * 60;
        const p1y = Math.sin(strandAngle) * 60;
        const p2x = Math.cos(strandAngle + 0.8) * 150 + Math.sin(effectiveTime + s) * 25;
        const p2y = Math.sin(strandAngle + 0.8) * 150 + Math.cos(effectiveTime + s) * 25;
        const p3x = Math.cos(strandAngle - 0.4) * 240;
        const p3y = Math.sin(strandAngle - 0.4) * 240;

        ctx.moveTo(p1x, p1y);
        ctx.bezierCurveTo(p1x * 1.5, p1y * 1.5, p2x, p2y, p3x, p3y);
        ctx.stroke();
      }

      // 2. Render Central Pulsing Gemini Spark Core
      const corePulse = 1 + Math.sin(effectiveTime * 3) * 0.15;
      const coreRadius = 24 * corePulse;

      const coreGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, coreRadius * 2);
      if (!reverseMode) {
        coreGlow.addColorStop(0, '#ffffff');
        coreGlow.addColorStop(0.3, '#38bdf8');
        coreGlow.addColorStop(0.7, 'rgba(168, 85, 247, 0.4)');
        coreGlow.addColorStop(1, 'rgba(99, 102, 241, 0)');
      } else {
        coreGlow.addColorStop(0, '#ffffff');
        coreGlow.addColorStop(0.3, '#fbbf24');
        coreGlow.addColorStop(0.7, 'rgba(244, 63, 94, 0.5)');
        coreGlow.addColorStop(1, 'rgba(234, 88, 12, 0)');
      }

      ctx.fillStyle = coreGlow;
      ctx.beginPath();
      ctx.arc(0, 0, coreRadius * 2, 0, Math.PI * 2);
      ctx.fill();

      // Draw Iconic 4-Point Gemini Star Spark in Center
      const drawFourPointStar = (x: number, y: number, r: number, rotation: number, color: string) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rotation);
        ctx.fillStyle = color;
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          const armAngle = (i * Math.PI) / 2;
          ctx.lineTo(Math.cos(armAngle) * r, Math.sin(armAngle) * r);
          const innerAngle = armAngle + Math.PI / 4;
          ctx.lineTo(Math.cos(innerAngle) * (r * 0.22), Math.sin(innerAngle) * (r * 0.22));
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      };

      drawFourPointStar(0, 0, 36 * corePulse, effectiveTime * 0.5, '#ffffff');
      drawFourPointStar(0, 0, 22 * corePulse, -effectiveTime * 0.8, !reverseMode ? '#38bdf8' : '#fbbf24');

      // 3. Render Dynamic Spark Particles (Forward Outward vs Reverse Inward Singularity)
      particlesRef.current.forEach((p) => {
        if (!reverseMode) {
          // Forward: Orbit + gentle expansion
          p.orbitAngle += p.orbitSpeed * flowSpeed;
          p.orbitRadius += 0.15 * flowSpeed;
          if (p.orbitRadius > 320) p.orbitRadius = 30;
        } else {
          // Modular Reverse: Time-reversed inward convergence to singularity
          p.orbitAngle -= p.orbitSpeed * flowSpeed;
          p.orbitRadius -= 0.3 * flowSpeed;
          if (p.orbitRadius < 25) p.orbitRadius = 310;
        }

        p.x = Math.cos(p.orbitAngle) * p.orbitRadius;
        p.y = Math.sin(p.orbitAngle) * p.orbitRadius;

        const pulse = Math.sin(effectiveTime * 2 + p.phase) * 0.5 + 0.5;
        const currentRadius = p.baseRadius * (0.8 + pulse * 0.4);

        ctx.fillStyle = !reverseMode
          ? p.colorIndex === 0
            ? 'rgba(255, 255, 255, ' + p.alpha + ')'
            : p.colorIndex === 1
            ? 'rgba(56, 189, 248, ' + p.alpha + ')'
            : p.colorIndex === 2
            ? 'rgba(168, 85, 247, ' + p.alpha + ')'
            : 'rgba(99, 102, 241, ' + p.alpha + ')'
          : p.colorIndex === 0
          ? 'rgba(255, 255, 255, ' + p.alpha + ')'
          : p.colorIndex === 1
          ? 'rgba(251, 191, 36, ' + p.alpha + ')'
          : p.colorIndex === 2
          ? 'rgba(244, 63, 94, ' + p.alpha + ')'
          : 'rgba(16, 185, 129, ' + p.alpha + ')';

        ctx.beginPath();
        ctx.arc(p.x, p.y, currentRadius, 0, Math.PI * 2);
        ctx.fill();

        // Occasional mini-spark
        if (p.colorIndex === 0 && p.orbitRadius > 100) {
          drawFourPointStar(p.x, p.y, 6, effectiveTime * 2 + p.phase, '#ffffff');
        }
      });

      // 4. Render Deep Research Graph Nodes & Constellation Connectors
      if (graphNodes.length > 0) {
        // Draw connector filaments between nodes
        ctx.strokeStyle = !reverseMode ? 'rgba(56, 189, 248, 0.3)' : 'rgba(245, 158, 11, 0.3)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        for (let i = 0; i < graphNodes.length; i++) {
          const n1 = graphNodes[i];
          for (let j = i + 1; j < graphNodes.length; j++) {
            const n2 = graphNodes[j];
            ctx.moveTo(n1.x, n1.y);
            ctx.lineTo(n2.x, n2.y);
          }
        }
        ctx.stroke();
        ctx.setLineDash([]); // reset

        // Draw research node circles with accessible halos
        graphNodes.forEach((node) => {
          const isSelected = activeNodeId === node.id;
          const isHovered = hoveredNode?.id === node.id;
          const nodeRadius = isSelected ? 16 : isHovered ? 14 : 11;

          // Glow halo
          ctx.beginPath();
          ctx.arc(node.x, node.y, nodeRadius + 6, 0, Math.PI * 2);
          ctx.fillStyle = isSelected
            ? 'rgba(16, 185, 129, 0.4)'
            : !reverseMode
            ? 'rgba(56, 189, 248, 0.25)'
            : 'rgba(245, 158, 11, 0.25)';
          ctx.fill();

          // Core node body
          ctx.beginPath();
          ctx.arc(node.x, node.y, nodeRadius, 0, Math.PI * 2);
          ctx.fillStyle = isSelected
            ? '#10b981'
            : node.type === 'inverse'
            ? '#ec4899'
            : node.type === 'core'
            ? '#38bdf8'
            : '#a855f7';
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = isSelected ? 2.5 : 1.5;
          ctx.stroke();

          // Mini 4-point star on center of node
          drawFourPointStar(node.x, node.y, 8, effectiveTime, '#ffffff');

          // Text Label
          ctx.fillStyle = '#ffffff';
          ctx.font = '10px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.fillText(node.label, node.x, node.y + nodeRadius + 14);
        });
      }

      ctx.restore();
      animFrameRef.current = requestAnimationFrame(render);
    };

    animFrameRef.current = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animFrameRef.current);
      window.removeEventListener('resize', handleResize);
    };
  }, [reverseMode, flowSpeed, graphNodes, activeNodeId, hoveredNode]);

  // Handle canvas mouse move for node hover detection & sonification
  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left - canvas.width / 2;
    const mouseY = e.clientY - rect.top - canvas.height / 2;

    const hit = graphNodes.find((node) => {
      const dx = mouseX - node.x;
      const dy = mouseY - node.y;
      return Math.sqrt(dx * dx + dy * dy) < 22;
    });

    if (hit && hit.id !== hoveredNode?.id) {
      setHoveredNode(hit);
      playSonificationTone(hit.frequency, 0.2);
    } else if (!hit && hoveredNode) {
      setHoveredNode(null);
    }
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (hoveredNode) {
      onSelectNode(hoveredNode);
      playSonificationTone(hoveredNode.frequency, 0.4);
      onVocalize(`Selected research node: ${hoveredNode.label}. Frequency ${hoveredNode.frequency} Hertz.`);
    }
  };

  return (
    <div
      role="region"
      aria-label="Gemini Sparks 2.0 Interactive Neural Graph Canvas with Modular Reverse Control"
      className="relative w-full h-full flex flex-col bg-slate-950 border border-slate-800 rounded-lg overflow-hidden font-mono select-none"
    >
      {/* Canvas Header & Modular Reverse Control Panel */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-slate-950/90 border-b border-slate-800 text-xs backdrop-blur-md z-10">
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${reverseMode ? 'bg-amber-400' : 'bg-cyan-400'} animate-pulse`} />
          <span className="font-bold tracking-wider text-sm text-transparent bg-clip-text bg-gradient-to-r from-sky-400 via-purple-300 to-amber-300">
            Gemini Sparks 2.0 Canvas
          </span>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400">
            {reverseMode ? 'REVERSE SINGULARITY: [t → -t]' : 'FORWARD EXPANSION: [t → +t]'}
          </span>
        </div>

        {/* Modular Reverse Controls */}
        <div className="flex items-center gap-2">
          {/* Reverse Direction Button */}
          <button
            onClick={() => {
              onToggleReverse();
              playSonificationTone(reverseMode ? 440 : 880, 0.3);
              onVocalize(
                reverseMode
                  ? 'FORWARD PARTICLE EXPANSION RESTORED'
                  : 'MODULAR CONTROL REVERSED: PARTICLE SINGULARITY CONVERGENCE ACTIVE'
              );
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-bold border transition-all cursor-pointer ${
              reverseMode
                ? 'bg-amber-950 text-amber-300 border-amber-500 shadow-lg shadow-amber-950/50'
                : 'bg-indigo-950 text-sky-300 border-indigo-700 hover:bg-indigo-900'
            }`}
            aria-label={
              reverseMode
                ? 'Modular Reverse Active: Pulling particles into singularity. Click to restore forward flow.'
                : 'Click to reverse particle flow direction into central singularity'
            }
          >
            <RotateCcw className={`w-3.5 h-3.5 ${reverseMode ? 'text-amber-400 rotate-180 transition-transform' : ''}`} />
            <span>{reverseMode ? 'REVERSE INVERSE [ON]' : 'REVERSE FLOW'}</span>
          </button>

          {/* Sonification Toggle */}
          <button
            onClick={() => {
              onToggleSonification();
              onVocalize(
                sonificationEnabled
                  ? 'HARMONIC SONIFICATION MUTED'
                  : 'HARMONIC SONIFICATION ACTIVE: AUDITORY FEEDBACK ENABLED FOR SCREEN READERS'
              );
            }}
            className={`p-1.5 rounded border transition-colors cursor-pointer ${
              sonificationEnabled
                ? 'bg-emerald-950 text-emerald-300 border-emerald-500'
                : 'bg-slate-900 text-slate-500 border-slate-700'
            }`}
            aria-label={
              sonificationEnabled
                ? 'Harmonic Sonification Active. Click to mute audio tone feedback.'
                : 'Enable Harmonic Sonification audio tone feedback for screen reader topology.'
            }
            title="Audio Sonification (Plays harmonic frequencies as you traverse canvas nodes)"
          >
            {sonificationEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>

          {/* Flow Speed Stepper */}
          <div className="flex items-center gap-1 bg-slate-900 px-2 py-0.5 rounded border border-slate-800 text-[10px] text-slate-300">
            <FastForward className="w-3 h-3 text-sky-400" />
            <button
              onClick={() => {
                const nextSpeed = flowSpeed >= 2.0 ? 0.5 : flowSpeed + 0.5;
                onChangeSpeed(nextSpeed);
                onVocalize(`Flow speed adjusted to ${nextSpeed} times`);
              }}
              className="hover:text-white font-mono cursor-pointer"
            >
              RATE: {flowSpeed.toFixed(1)}x
            </button>
          </div>
        </div>
      </div>

      {/* Canvas Element with Screen Reader Interactive Node Overlays */}
      <div className="relative flex-1 w-full h-full overflow-hidden">
        <canvas
          ref={canvasRef}
          onMouseMove={handleCanvasMouseMove}
          onClick={handleCanvasClick}
          className="w-full h-full cursor-crosshair"
          aria-hidden="true"
        />

        {/* DOM Accessibility Tree Overlay for Blind/Low-Vision Chrome Users */}
        <div
          role="group"
          aria-label="Accessible Node Matrix: Press Tab to traverse research concepts and hear their harmonic sonification tones."
          className="sr-only"
        >
          {graphNodes.map((node) => (
            <button
              key={node.id}
              tabIndex={0}
              onClick={() => {
                onSelectNode(node);
                playSonificationTone(node.frequency, 0.4);
                onVocalize(`Selected ${node.label}, frequency ${node.frequency} Hertz. Coordinate: ${node.x}, ${node.y}`);
              }}
              onFocus={() => {
                setHoveredNode(node);
                playSonificationTone(node.frequency, 0.2);
                onVocalize(`Focused node: ${node.label}. Tone ${node.frequency} Hertz.`);
              }}
            >
              {node.label} (Tone {node.frequency}Hz)
            </button>
          ))}
        </div>

        {/* Hover / Selected Info Tooltip */}
        {hoveredNode && (
          <div className="absolute bottom-3 left-3 p-2 bg-slate-950/90 border border-sky-400 rounded text-xs text-slate-200 shadow-xl pointer-events-none font-mono">
            <div className="flex items-center gap-1.5 text-sky-400 font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{hoveredNode.label}</span>
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              Harmonic Frequency: <span className="text-emerald-400">{hoveredNode.frequency} Hz</span> | Type: {hoveredNode.type}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
