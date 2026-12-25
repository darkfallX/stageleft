/**
 * Thin server-only REST client for Agentboxd (https://api.agentboxd.com).
 * Never import this file in client components; reads AGENTBOXD_API_KEY from process.env.
 */

export interface AgentboxdInbox {
  id: string;
  address: string;
}

export interface AgentboxdMessage {
  id: string;
  from: string;
  to: string[];
  subject: string;
  text: string;
  receivedAt: string;
  direction?: "inbound" | "outbound";
}

function getConfig() {
  const apiKey = process.env.AGENTBOXD_API_KEY?.trim() || "";
  const baseUrl = (
    process.env.AGENTBOXD_BASE_URL?.trim() || "https://api.agentboxd.com"
  ).replace(/\/+$/, "");
  return { apiKey, baseUrl };
}

export function isAgentboxdConfigured(): boolean {
  return Boolean(getConfig().apiKey);
}

async function agentboxdFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const { apiKey, baseUrl } = getConfig();
  if (!apiKey) {
    throw new Error("AGENTBOXD_API_KEY is not configured on this server.");
  }

  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      ...(init.headers || {}),
    },
    cache: "no-store",
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(
      `Agentboxd API ${res.status} on ${path}: ${text.slice(0, 240)}`,
    );
  }

  return text ? (JSON.parse(text) as T) : ({} as T);
}

export async function createOrGetInbox(
  clientId: string,
  displayName = "StageLeft Organizer",
): Promise<AgentboxdInbox> {
  const raw = await agentboxdFetch<Record<string, unknown>>("/v1/inboxes", {
    method: "POST",
    body: JSON.stringify({
      client_id: clientId,
      display_name: displayName,
    }),
  });

  const inbox = (raw.inbox as Record<string, unknown> | undefined) ?? raw;
  const id = String(inbox.id ?? inbox.inbox_id ?? "");
  const address = String(inbox.address ?? inbox.email ?? "");
  if (!id || !address) {
    throw new Error("Unexpected Agentboxd create-inbox payload.");
  }
  return { id, address };
}

export async function sendOfferEmail(params: {
  inboxId: string;
  to: string;
  subject: string;
  text: string;
}): Promise<{ messageId: string }> {
  const raw = await agentboxdFetch<Record<string, unknown>>(
    `/v1/inboxes/${encodeURIComponent(params.inboxId)}/messages/send`,
    {
      method: "POST",
      body: JSON.stringify({
        to: [params.to],
        subject: params.subject,
        text: params.text,
      }),
    },
  );
  const msg = (raw.message as Record<string, unknown> | undefined) ?? raw;
  return { messageId: String(msg.id ?? msg.message_id ?? `msg-${Date.now()}`) };
}

export async function listInboxMessages(
  inboxId: string,
): Promise<AgentboxdMessage[]> {
  const raw = await agentboxdFetch<
    Record<string, unknown> | Array<Record<string, unknown>>
  >(`/v1/inboxes/${encodeURIComponent(inboxId)}/messages`, {
    method: "GET",
  });

  const list = Array.isArray(raw)
    ? raw
    : ((raw.messages ?? raw.data ?? raw.items ?? []) as Array<
        Record<string, unknown>
      >);

  return list.map((item) => {
    const rawFrom = item.from;
    const from =
      typeof rawFrom === "string"
        ? rawFrom
        : typeof rawFrom === "object" && rawFrom !== null && "address" in rawFrom
          ? String((rawFrom as { address?: unknown }).address ?? "")
          : "";
    const rawTo = item.to;
    const to = Array.isArray(rawTo)
      ? rawTo.map((entry) =>
          typeof entry === "string"
            ? entry
            : String((entry as { address?: unknown })?.address ?? ""),
        )
      : typeof rawTo === "string"
        ? [rawTo]
        : [];

    return {
      id: String(item.id ?? item.message_id ?? ""),
      from,
      to,
      subject: String(item.subject ?? ""),
      text: String(
        item.text ?? item.text_body ?? item.body ?? item.snippet ?? "",
      ),
      receivedAt: String(
        item.received_at ?? item.created_at ?? new Date().toISOString(),
      ),
      direction:
        item.direction === "outbound" || item.direction === "inbound"
          ? item.direction
          : undefined,
    };
  });
}
