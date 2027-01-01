// Judiciary Arc — Zero-Dependency Public API Client SDK
// SPDX-License-Identifier: Apache-2.0


// packages/sdk/src/index.ts
var JudiciaryApiError = class extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
    this.name = "JudiciaryApiError";
  }
  status;
  code;
};
var JudiciaryClient = class {
  baseUrl;
  fetchFn;
  timeoutMs;
  defaultSnapshotId;
  constructor(options) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, "");
    this.fetchFn = options.fetch ?? globalThis.fetch.bind(globalThis);
    this.timeoutMs = options.timeoutMs ?? 15e3;
    this.defaultSnapshotId = options.snapshotId;
  }
  withSnapshot(path, snapshotId) {
    const sid = snapshotId ?? this.defaultSnapshotId;
    if (!sid) return path;
    const sep = path.includes("?") ? "&" : "?";
    return `${path}${sep}snapshot=${encodeURIComponent(sid)}`;
  }
  async request(path, init, snapshotId) {
    const sid = snapshotId ?? this.defaultSnapshotId;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const res = await this.fetchFn(`${this.baseUrl}${path}`, {
        ...init,
        signal: controller.signal,
        headers: {
          Accept: "application/json",
          ...sid ? { "X-Judiciary-Snapshot": sid } : {},
          ...init?.body ? { "Content-Type": "application/json" } : {},
          ...init?.headers ?? {}
        }
      });
      const json = await res.json();
      if (!res.ok) {
        throw new JudiciaryApiError(
          res.status,
          json?.error?.code ?? "HTTP_ERROR",
          json?.error?.message ?? `Request failed with status ${res.status}`
        );
      }
      return json;
    } finally {
      clearTimeout(timer);
    }
  }
  status(opts) {
    return this.request(this.withSnapshot("/api/v1/status", opts?.snapshotId), void 0, opts?.snapshotId);
  }
  protocols(opts) {
    return this.request(this.withSnapshot("/api/v1/protocols", opts?.snapshotId), void 0, opts?.snapshotId);
  }
  protocol(id, opts) {
    return this.request(
      this.withSnapshot(`/api/v1/protocols/${encodeURIComponent(id)}`, opts?.snapshotId),
      void 0,
      opts?.snapshotId
    );
  }
  wallet(address, opts) {
    const base = `/api/v1/wallets/${encodeURIComponent(address)}`;
    return {
      profile: () => this.request(this.withSnapshot(base, opts?.snapshotId), void 0, opts?.snapshotId),
      history: () => this.request(this.withSnapshot(`${base}/history`, opts?.snapshotId), void 0, opts?.snapshotId)
    };
  }
  agent(params) {
    const base = `/api/v1/agents/${encodeURIComponent(params.registry)}/${encodeURIComponent(String(params.agentId))}`;
    return {
      profile: () => this.request(this.withSnapshot(base, params.snapshotId), void 0, params.snapshotId),
      history: () => this.request(this.withSnapshot(`${base}/history`, params.snapshotId), void 0, params.snapshotId)
    };
  }
  job(protocol, jobId, opts) {
    return this.request(
      this.withSnapshot(`/api/v1/jobs/${encodeURIComponent(protocol)}/${encodeURIComponent(String(jobId))}`, opts?.snapshotId),
      void 0,
      opts?.snapshotId
    );
  }
  settlement(id, opts) {
    return this.request(
      this.withSnapshot(`/api/v1/settlements/${encodeURIComponent(id)}`, opts?.snapshotId),
      void 0,
      opts?.snapshotId
    );
  }
  claim(id, opts) {
    return this.request(
      this.withSnapshot(`/api/v1/claims/${encodeURIComponent(id)}`, opts?.snapshotId),
      void 0,
      opts?.snapshotId
    );
  }
  transaction(hash, opts) {
    return this.request(this.withSnapshot(`/api/v1/transactions/${encodeURIComponent(hash)}`, opts?.snapshotId), void 0, opts?.snapshotId);
  }
  evidence(id, opts) {
    return this.request(this.withSnapshot(`/api/v1/evidence/${encodeURIComponent(id)}`, opts?.snapshotId), void 0, opts?.snapshotId);
  }
  verify(evidenceBundle, providerId) {
    return this.request("/api/v1/verify", {
      method: "POST",
      body: JSON.stringify({ bundle: evidenceBundle, ...providerId ? { providerId } : {} })
    });
  }
  providers() {
    return this.request("/api/v1/providers");
  }
  crossProtocol(opts) {
    return this.request(this.withSnapshot("/api/v1/analytics/cross-protocol", opts?.snapshotId), void 0, opts?.snapshotId);
  }
  walletCrossProtocol(address, opts) {
    return this.request(this.withSnapshot(`/api/v1/wallets/${encodeURIComponent(address)}/cross-protocol`, opts?.snapshotId), void 0, opts?.snapshotId);
  }
  economicActivity(opts) {
    return this.request(this.withSnapshot("/api/v1/analytics/economic-activity", opts?.snapshotId), void 0, opts?.snapshotId);
  }
  concentration(opts) {
    return this.request(this.withSnapshot("/api/v1/analytics/concentration", opts?.snapshotId), void 0, opts?.snapshotId);
  }
  coverage(opts) {
    return this.request(this.withSnapshot("/api/v1/coverage", opts?.snapshotId), void 0, opts?.snapshotId);
  }
  snapshots() {
    return this.request("/api/v1/snapshots");
  }
  snapshot(snapshotId) {
    return this.request(`/api/v1/snapshots/${encodeURIComponent(snapshotId)}`);
  }
  dataQuality(snapshotId) {
    const q = snapshotId ? `?snapshot=${encodeURIComponent(snapshotId)}` : "";
    return this.request(`/api/v1/data-quality${q}`);
  }
  decisionTrail(jobId) {
    const q = jobId ? `?jobId=${encodeURIComponent(jobId)}` : "";
    return this.request(`/api/v1/decision-trail${q}`);
  }
  methodology() {
    return this.request("/api/v1/methodology");
  }
};
export {
  JudiciaryApiError,
  JudiciaryClient
};
