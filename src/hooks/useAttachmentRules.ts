import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../api/client";
import {
  FALLBACK_ATTACHMENT_RULES,
  type AttachmentRules,
} from "../utils/attachmentRules";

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
 * Always returns usable rules: the bundled fallback answers while the request
 * is loading, if the server is waking up, or if the call fails, so the form
 * never waits on this call before letting people attach files.
 */
export function useAttachmentRules(): AttachmentRules {
  const query = useQuery({
    queryKey: attachmentRulesQueryKey,
    queryFn: fetchAttachmentRules,
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });

  return isUsable(query.data) ? query.data : FALLBACK_ATTACHMENT_RULES;
}