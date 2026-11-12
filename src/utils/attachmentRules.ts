export interface AttachmentRules {
  extensions: string[];
  mime_types: string[];
  accept: string;
  max_attachments: number;
  max_total_size_bytes: number;
}

/** Used until the backend answers, or if the rules call fails. */
export const FALLBACK_ATTACHMENT_RULES: AttachmentRules = {
  extensions: [
    ".jpg", ".jpeg", ".png", ".pdf", ".doc",
    ".xls", ".ppt", ".docx", ".xlsx", ".pptx",
  ],
  mime_types: [],
  accept: ".jpg,.jpeg,.png,.pdf,.doc,.xls,.ppt,.docx,.xlsx,.pptx",
  max_attachments: 5,
  max_total_size_bytes: 100 * 1024 * 1024,
};

const BYTES_PER_MB = 1024 * 1024;

/** The picture formats a photo can come in. */
export const PHOTO_EXTENSIONS = [".jpg", ".jpeg", ".png", ".gif", ".webp"];

/**
 * The same rules, narrowed to photos: only the picture types the backend
 * accepts, so documents are turned away before anything is sent.
 */
export function photoRules(rules: AttachmentRules): AttachmentRules {
  const extensions = rules.extensions.filter((ext) =>
    PHOTO_EXTENSIONS.includes(ext)
  );
  const mime_types = rules.mime_types.filter((type) => type.startsWith("image/"));
  return {
    ...rules,
    extensions,
    mime_types,
    accept: [...extensions, ...mime_types].join(","),
  };
}

export function describeAcceptedTypes(rules: AttachmentRules): string {
  return rules.extensions.map((ext) => ext.slice(1).toUpperCase()).join(", ");
}

export function totalSizeMb(rules: AttachmentRules): number {
  return Math.round(rules.max_total_size_bytes / BYTES_PER_MB);
}

function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot).toLowerCase();
}

/**
 * Decide which newly picked files can be added to the ones already selected.
 * Mirrors the backend checks and wording, so the user sees the same message
 * before submitting as the server would send back.
 */
export function checkNewAttachments(
  existing: File[],
  incoming: File[],
  rules: AttachmentRules
): { files: File[]; error: string | null } {
  const messages: string[] = [];
  const unaccepted: string[] = [];
  const valid: File[] = [];

  for (const file of incoming) {
    if (!rules.extensions.includes(extensionOf(file.name))) {
      unaccepted.push(file.name);
    } else if (file.size === 0) {
      messages.push(`"${file.name}" is empty. Empty files are not allowed.`);
    } else {
      valid.push(file);
    }
  }

  if (unaccepted.length > 0) {
    messages.unshift(
      `${unaccepted.map((n) => `"${n}"`).join(", ")} ` +
        `${unaccepted.length === 1 ? "is" : "are"} not accepted. ` +
        `Accepted files: ${describeAcceptedTypes(rules)}.`
    );
  }

  const kept: File[] = [];
  let total = existing.reduce((sum, file) => sum + file.size, 0);
  let tooMany = false;
  let tooBig = false;

  for (const file of valid) {
    if (existing.length + kept.length >= rules.max_attachments) {
      tooMany = true;
    } else if (total + file.size > rules.max_total_size_bytes) {
      tooBig = true;
    } else {
      kept.push(file);
      total += file.size;
    }
  }

  if (tooMany) {
    messages.push(`You can attach a maximum of ${rules.max_attachments} files.`);
  }
  if (tooBig) {
    messages.push(
      `The combined size of all attachments cannot exceed ${totalSizeMb(rules)} MB.`
    );
  }

  return { files: kept, error: messages.length > 0 ? messages.join(" ") : null };
}