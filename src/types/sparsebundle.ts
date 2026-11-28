/**
 * =============================================================================
 * MODULE: Sparsebundle 8MB Band & GitHub Dataset Architecture
 * SPECIFICATION: AE.SPARSEBUNDLE.8MB.V1
 * 
 * Total Band Capacity: 8,388,608 bytes (8 MiB)
 * Reserved Partition: 388,608 bytes (Trigger Schemas, NAC/MAC, Chaining linkage)
 * Streamed Data Payload: 8,000,000 bytes (GitHub dataset commits, blobs, trees)
 * =============================================================================
 */

export interface SparsebandTriggerSchema {
  schemaId: string;
  partitionOffsetBytes: number; // 0 to 388,608
  nacSignature: string;
  macOffset: string;
  fnvBeatOffsetKey: string;
  chainingLinkageNextBandId: string;
  chainingLinkagePrevBandId: string;
  huePercentileTarget: number; // 0 to 360
  inversionCheckBit: number; // 0 or 1
  isLocked: boolean;
}

export interface GitHubFileBlob {
  path: string;
  sizeBytes: number;
  sha: string;
  mode: '100644' | '100755';
  language: string;
  contentPreview: string;
}

export interface GitHubCommitRecord {
  sha: string;
  author: string;
  message: string;
  timestamp: string;
  bandOffsetHex: string;
  byteSize: number;
}

export interface SparsebandNode {
  bandId: string;
  bandIndex: number;
  totalSizeBytes: number; // 8,388,608 bytes
  reservedSizeBytes: number; // 388,608 bytes
  payloadSizeBytes: number; // 8,000,000 bytes
  allocatedPayloadBytes: number;
  state: 'STREAMING' | 'LOCKED' | 'SEALED' | 'SOLVING';
  
  // 3D/4D spatial placement on the Rubik's cube lattice
  vectorCoords: { x: number; y: number; z: number };
  rubiksFace: 'FRONT' | 'BACK' | 'TOP' | 'BOTTOM' | 'LEFT' | 'RIGHT';
  cubeRow: number;
  cubeCol: number;
  hueGradient: number;

  // Trigger Schema
  triggerSchema: SparsebandTriggerSchema;

  // Linked GitHub Dataset
  githubRepo: {
    fullName: string;
    branch: string;
    stars: number;
    description: string;
    commits: GitHubCommitRecord[];
    files: GitHubFileBlob[];
  };

  // Cryptographic Inversion Solve Metric
  solvedInversionReceipt?: {
    solvedPrime: string;
    targetHash: string;
    computationMs: number;
    receiptSignature: string;
  };
}

export const SAMPLE_GITHUB_REPOSITORIES = [
  {
    fullName: 'google/genai-js',
    branch: 'main',
    stars: 2840,
    description: 'Official Google Gen AI TypeScript/JavaScript SDK',
    files: [
      { path: 'src/index.ts', sizeBytes: 4210, sha: 'a1b2c3d4', mode: '100644' as const, language: 'TypeScript', contentPreview: 'export * from "./client"; export * from "./types";' },
      { path: 'src/client.ts', sizeBytes: 18450, sha: 'f9e8d7c6', mode: '100644' as const, language: 'TypeScript', contentPreview: 'export class GoogleGenAI { constructor(options) { ... } }' },
      { path: 'src/models.ts', sizeBytes: 9820, sha: '7a8b9c0d', mode: '100644' as const, language: 'TypeScript', contentPreview: 'export type ModelName = "gemini-2.5-flash" | "gemini-2.5-pro";' },
    ],
  },
  {
    fullName: 'torvalds/linux',
    branch: 'master',
    stars: 182000,
    description: 'Linux kernel source tree and memory subsystems',
    files: [
      { path: 'kernel/sched/core.c', sizeBytes: 48900, sha: '00ffeedd', mode: '100644' as const, language: 'C', contentPreview: '#include <linux/sched.h>\n/* 4-lane scheduler allocation core */' },
      { path: 'mm/sparse.c', sizeBytes: 31200, sha: '11223344', mode: '100644' as const, language: 'C', contentPreview: '/* Sparse memory mapping and virtual disk mount */' },
      { path: 'fs/ext4/super.c', sizeBytes: 54100, sha: '55667788', mode: '100644' as const, language: 'C', contentPreview: '/* 8MB block allocator and superblock verification */' },
    ],
  },
  {
    fullName: 'bitcoin/bitcoin',
    branch: 'master',
    stars: 81500,
    description: 'Bitcoin Core cryptographic solver and Merkle tree engine',
    files: [
      { path: 'src/consensus/merkle.cpp', sizeBytes: 12400, sha: '99aabbcc', mode: '100644' as const, language: 'C++', contentPreview: 'uint256 ComputeMerkleRoot(std::vector<uint256> hashes) { ... }' },
      { path: 'src/crypto/sha256.cpp', sizeBytes: 24800, sha: 'ddeeff00', mode: '100644' as const, language: 'C++', contentPreview: '/* SHA-256 forward and block chaining loop */' },
      { path: 'src/primitives/block.h', sizeBytes: 8900, sha: 'aabb1122', mode: '100644' as const, language: 'C++', contentPreview: 'class CBlockHeader { public: int32_t nVersion; ... }' },
    ],
  },
  {
    fullName: 'ethereum/go-ethereum',
    branch: 'master',
    stars: 47200,
    description: 'Official Go implementation of the Ethereum protocol',
    files: [
      { path: 'core/state_processor.go', sizeBytes: 28400, sha: '44556677', mode: '100644' as const, language: 'Go', contentPreview: 'func Process(block *types.Block, statedb *state.StateDB) { ... }' },
      { path: 'crypto/secp256k1/curve.go', sizeBytes: 19800, sha: '8899aabb', mode: '100644' as const, language: 'Go', contentPreview: '/* Elliptic curve and modular prime field */' },
    ],
  },
];
