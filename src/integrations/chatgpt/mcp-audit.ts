/**
 * CRYPTIC v0.9.3 — ChatGPT Remote MCP Audit Trail
 */

import crypto from 'node:crypto';
import type { McpAuditRecord } from './mcp-types.ts';

export class McpAuditStore {
  private readonly records: McpAuditRecord[] = [];
  private readonly maxRecords = 250;

  public record(entry: Omit<McpAuditRecord, 'auditId' | 'timestamp'>): McpAuditRecord {
    const fullRecord: McpAuditRecord = {
      ...entry,
      auditId: `aud_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
      timestamp: new Date().toISOString(),
    };
    this.records.unshift(fullRecord);
    if (this.records.length > this.maxRecords) {
      this.records.length = this.maxRecords;
    }
    return fullRecord;
  }

  public list(limit = 50): McpAuditRecord[] {
    return this.records.slice(0, Math.max(1, Math.min(limit, this.maxRecords)));
  }
}

export const mcpAuditStore = new McpAuditStore();
