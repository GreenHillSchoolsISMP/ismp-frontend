import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../api/client";
import type { AttachmentRules } from "../utils/attachmentRules";

export const attachmentRulesQueryKey = ["attachment-rules"] as const;

async function fetchAttachmentRules(): Promise<AttachmentRules> {
  const response = await apiClient.get<AttachmentRules>("/attachments/rules/");
  return response.data;
}

function isUsable(rules: AttachmentRules | undefined): rules is AttachmentRules {
  return (
    !!rules &&
    Array.isArray(rules.extensions) &&
    rules.extensions.length > 0 &&
    typeof rules.accept === "string" &&
    typeof rules.max_attachments === "number" &&
    typeof rules.max_total_size_bytes === "number"
  );
}

/**
 * The attachment types and limits the backend accepts
 * (`GET /api/v1/attachments/rules/`).
 *
 * The upload UI waits for the server-owned limits rather than validating
 * against bundled rules that may differ from what the API accepts.
 */
export function useAttachmentRules() {
  const query = useQuery({
    queryKey: attachmentRulesQueryKey,
    queryFn: fetchAttachmentRules,
    staleTime: 60 * 60 * 1000,
  });

  return {
    rules: isUsable(query.data) ? query.data : undefined,
    isLoading: query.isLoading,
    isError: query.isError || (query.isSuccess && !isUsable(query.data)),
    refetch: () => {
      void query.refetch();
    },
  };
}