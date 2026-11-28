export type MicroserviceId = 'codex' | 'gemini' | 'amazonq' | 'mesh' | 'operand' | 'research' | 'drive' | 'merkle';

export interface TerminalLog {
  id: string;
  timestamp: string;
  level: 'log' | 'info' | 'warn' | 'error' | 'success';
  message: string;
  source: MicroserviceId;
}

export interface MeshNode {
  id: string;
  name: string;
  port: string;
  status: 'online' | 'offline' | 'busy';
  protocol: string;
}

export interface InverseResult {
  originalExpression: string;
  inverseFormula: string;
  evaluationResult: string;
  geometricEquivalent: string;
  htmlEquivalent?: string;
  ariaSummary?: string;
  domainNote?: string;
  numericValue?: number | null;
  timestamp: string;
}

export interface ResearchStage {
  phase: number;
  title: string;
  description: string;
  status: 'pending' | 'in_progress' | 'completed';
}

export interface KeyFinding {
  id: string;
  insight: string;
  confidence: number;
  implication: string;
}

export interface ResearchCitation {
  source: string;
  domain: string;
  relevance: string;
}

export interface ResearchGraphNode {
  id: string;
  label: string;
  x: number;
  y: number;
  frequency: number;
  type: 'core' | 'inverse' | 'accessibility' | 'audio' | 'math' | 'source';
}

export interface DeepResearchReport {
  title: string;
  executiveSummary: string;
  stages: ResearchStage[];
  inverseHypothesis: string;
  keyFindings: KeyFinding[];
  citations: ResearchCitation[];
  accessibilityDigest: string;
  graphNodes: ResearchGraphNode[];
}

export interface DriveFile {
  id: string;
  name: string;
  size: string;
  type: string;
  records: number;
  updated: string;
  status: string;
}

export interface DatasetItem {
  id: string;
  name: string;
  subtitle: string;
  color: string;
  records: number;
}

export interface EmDashChain {
  id: string;
  text: string;
  isHalved: boolean;
  surname: string;
  timestamp: string;
}

export interface BaseValueRecord {
  id: string;
  name: string;
  base: number;
  dev: number;
  note: string;
}

export interface WorkstationState {
  viewMode: 'tripane' | 'unified' | 'opposing_dual' | 'deep_research' | 'merkle_linker';
  activeWorkspaceView: 'split' | 'canvas_full' | 'terminals_full';
  activeTerminalTab: 'drive_db' | 'merkle_mining' | 'split';
  activePanelSide: 'code' | 'media';
  privacyShield: boolean;
  marginDocked: boolean;
  gradientTheme: boolean;
  backgroundOpacity: number;
  textBrightness: number;
  speechSynthesisEnabled: boolean;
  speechRate: number;
  screensaverActive: boolean;
  rotationX: number;
  rotationY: number;
  runtimeToken: string;
  sessionId: string;
  // Gemini Sparks 2.0 & Modular Reverse Control
  sparksReverseMode: boolean;
  sparksSonificationEnabled: boolean;
  sparksFlowSpeed: number;
  dualGraphSplit: number; // percentage 50 = 50/50 split
  activeResearchNodeId: string | null;
  // Merkle-Yggdrasil & Em-Dash Linker Extensions
  zeroMotion: boolean;
  telemetryHue: number; // 0-360 HSL value
  computationRate: number;
  voidActive: boolean;
  isHalvedSplitState: boolean;
  activeNodesInLane: number;
  overlapRate: number;
  camera4D: { x: number; y: number; z: number; w: number };
  forestMode: 'rolling' | 'merkle_yggdrasil';
}
