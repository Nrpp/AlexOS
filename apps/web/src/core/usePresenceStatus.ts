import { useCallback } from "react";
import { useEventBus, usePolling } from "@alexos/hooks";
import { useCore } from "./useCore";

export interface PresenceStatus {
  locked: boolean;
  home: boolean;
  primaryDeviceId: string | null;
  pinConfigured: boolean;
  devices: unknown[];
}

const STATUS_POLL_MS = 10_000;

/**
 * modules/presence's away-lock state. Polls GET .../presence/status so a
 * server-side unlock TTL quietly expiring is still caught even with no
 * Event Bus push, and refetches immediately on `presence.updated`.
 * `status` is null until the first fetch resolves (or if the presence
 * module isn't installed).
 */
export function usePresenceStatus() {
  const { apiClient, eventBus } = useCore();

  const fetchStatus = useCallback(async () => {
    const response = await fetch(`${apiClient.baseUrl}/api/v1/modules/presence/status`);
    if (!response.ok) throw new Error("presence status request failed");
    return (await response.json()) as PresenceStatus;
  }, [apiClient]);

  const { data: status, refetch } = usePolling(fetchStatus, STATUS_POLL_MS);
  useEventBus(eventBus, "presence.updated", () => void refetch());

  return { status, refetch };
}
