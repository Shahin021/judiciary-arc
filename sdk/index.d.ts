export interface SnapshotOption { snapshotId?: string; }
export interface JudiciaryClientOptions { baseUrl: string; fetch?: typeof fetch; timeoutMs?: number; snapshotId?: string; }
export declare class JudiciaryApiError extends Error {
  readonly status: number; readonly code: string;
  constructor(status: number, code: string, message: string);
}
export declare class JudiciaryClient {
  constructor(options: JudiciaryClientOptions);
  status(opts?: SnapshotOption): Promise<Record<string, unknown>>;
  protocols(opts?: SnapshotOption): Promise<{ items: Record<string, unknown>[]; mode: string; snapshotId?: string | null }>;
  protocol(id: string, opts?: SnapshotOption): Promise<{ protocol: Record<string, unknown>; jobs: Record<string, unknown>[]; mode: string; snapshotId?: string | null }>;
  wallet(address: string, opts?: SnapshotOption): {
    profile(): Promise<{ wallet: Record<string, unknown>; mode: string; snapshotId?: string | null }>;
    history(): Promise<{ wallet: Record<string, unknown>; jobs: Record<string, unknown>[]; mode: string; snapshotId?: string | null }>;
  };
  agent(params: { registry: string; agentId: string | number; snapshotId?: string }): {
    profile(): Promise<{ agent: Record<string, unknown>; mode: string; snapshotId?: string | null }>;
    history(): Promise<{ agent: Record<string, unknown>; jobs: Record<string, unknown>[]; mode: string; snapshotId?: string | null }>;
  };
  job(protocol: string, jobId: string | number, opts?: SnapshotOption): Promise<{ job: Record<string, unknown>; evidenceId: string; mode: string; snapshotId?: string | null }>;
  evidence(id: string, opts?: SnapshotOption): Promise<{ evidence: Record<string, unknown>; mode: string; snapshotId?: string | null }>;
  verify(evidenceBundle: unknown, providerId?: string): Promise<Record<string, unknown>>;
  providers(): Promise<{ providers: { id: string; name: string; chainId: number; archiveHint: string }[] }>;
  methodology(): Promise<Record<string, unknown>>;
}
