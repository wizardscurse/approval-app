// Typed fetch helpers. All calls go to the SAME-ORIGIN `/api/...`; the Vite
// dev-server proxy injects the M2M Bearer server-side (see vite.config.ts).
// The browser never sees the token or the client secret.

export type RequestRow = {
  id: string;
  amount: number;
  requester: string;
  status: string; // 'pending' | 'approved' | 'rejected' | 'auto_approved'
  execution_id: string;
  created_at?: string;
};

export type SubmitResult =
  | { kind: "auto"; row: RequestRow }
  | { kind: "pending"; executionId: string | null };

export type Decision = "approved" | "rejected";

async function postJson(path: string, body: unknown): Promise<Response> {
  return fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

// Submit a new request. amount > 1000 -> blocks at AwaitApproval; lean returns
// `{}` + X-Execution-Id header (pending). amount <= 1000 -> auto path returns
// the row JSON synchronously.
export async function submit(
  amount: number,
  requester: string,
): Promise<SubmitResult> {
  const res = await postJson(
    "/api/workflows/Lab4_ApprovalAppSubmit/execute/lean",
    {
      input: { amount, requester },
    },
  );
  if (!res.ok) {
    throw new Error(
      `submit failed: ${res.status} ${await res.text().catch(() => "")}`,
    );
  }
  const execId = res.headers.get("X-Execution-Id");
  const text = await res.text();
  const json = text ? JSON.parse(text) : {};
  // Auto path returns a row (has an id / amount). Pending path returns `{}`.
  if (json && typeof json === "object" && "id" in json) {
    return { kind: "auto", row: json as RequestRow };
  }
  return { kind: "pending", executionId: execId };
}

// List all rows (newest first).
export async function list(): Promise<RequestRow[]> {
  const res = await postJson(
    "/api/workflows/Lab4_ApprovalAppList/execute/lean",
    { input: {} },
  );
  if (!res.ok) {
    throw new Error(
      `list failed: ${res.status} ${await res.text().catch(() => "")}`,
    );
  }
  const json = (await res.json()) as { rows?: RequestRow[] };
  return json.rows ?? [];
}

// Resolve a pending request by resuming its blocked execution.
export async function decide(
  executionId: string,
  decision: Decision,
): Promise<RequestRow> {
  const res = await postJson(
    `/api/executions/${executionId}/AwaitApproval/lean`,
    { decision },
  );
  if (!res.ok) {
    throw new Error(
      `decide failed: ${res.status} ${await res.text().catch(() => "")}`,
    );
  }
  return (await res.json()) as RequestRow;
}
