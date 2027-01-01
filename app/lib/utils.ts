import type { Attachment } from "~/types";

export {
	formatListDate,
	formatDetailDate,
	formatShortDate,
} from "shared/dates";

/** Format a byte count as a human-readable file size. */
export function formatBytes(bytes: number, decimals = 1): string {
	if (bytes === 0) return "0 B";
	const k = 1024;
	const dm = decimals < 0 ? 0 : decimals;
	const sizes = ["B", "KB", "MB", "GB"];
	const i = Math.floor(Math.log(bytes) / Math.log(k));
	return `${Number.parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

function decodeHtmlEntities(text: string): string {
	return text
		.replace(/&#(\d+);/g, (_match: string, code: string) =>
			String.fromCharCode(Number(code)),
		)
		.replace(/&#x([0-9a-f]+);/gi, (_match: string, hex: string) =>
			String.fromCharCode(Number.parseInt(hex, 16)),
		)
		.replace(/&amp;/g, "&")
		.replace(/&lt;/g, "<")
		.replace(/&gt;/g, ">")
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, "'")
		.replace(/&apos;/g, "'")
		.replace(/&nbsp;/g, " ");
}

export function getSnippetText(
	snippet?: string | null,
	maxLength = 100,
): string {
	if (!snippet) return "";

	const clean = decodeHtmlEntities(
		snippet
			.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
			.replace(/<style[^>]*>[\s\S]*/gi, "")
			.replace(/<[^>]*>/g, " ")
			.replace(/<[^>]*$/g, ""),
	)
		.replace(/\s+/g, " ")
		.trim();

	if (!clean) return "";
	return clean.length > maxLength
		? `${clean.slice(0, maxLength)}...`
		: clean;
}

/**
 * Rewrite CID references in email HTML to API URLs for inline images.
 * Replaces `src="cid:image001@example.com"` with the attachment API endpoint.
 */
export function rewriteInlineImages(
	body: string,
	mailboxEmail: string,
	emailId: string,
	attachments?: {
		id: string;
		content_id?: string | null;
		disposition?: string | null;
		related?: boolean;
		url?: string | null;
	}[],
): string {
	if (!body || !attachments?.length) return body;
	let result = body;
	for (const attachment of attachments) {
		// A Content-ID is the reliable signal for a part referenced from HTML
		// with cid:. Some clients send it as disposition=attachment or omit
		// Content-Disposition entirely, so do not require disposition=inline.
		if (attachment.content_id) {
			const url =
				attachment.url ||
				`/api/v1/mailboxes/${mailboxEmail}/emails/${emailId}/attachments/${attachment.id}`;
			const cid = attachment.content_id.startsWith("<")
				? attachment.content_id.slice(1, -1)
				: attachment.content_id;
			result = result.replace(
				new RegExp(`cid:${cid.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "gi"),
				url,
			);
		}
	}
	return result;
}

export function getNonInlineAttachments(
	attachments?: Attachment[],
): Attachment[] {
	return (
		attachments?.filter(
			(attachment) =>
				!attachment.related &&
				!attachment.content_id &&
				attachment.disposition !== "inline",
		) ?? []
	);
}

const PREVIEWABLE_IMAGE_TYPES = new Set([
	"image/png",
	"image/jpeg",
	"image/jpg",
	"image/gif",
	"image/webp",
	"image/bmp",
	"image/avif",
	"image/x-icon",
	"image/vnd.microsoft.icon",
	"image/ico",
]);

/**
 * Only raster images that browsers render reliably in an <img> get a preview
 * dialog. SVG/HTML attachments are stored with a safe .bin extension by the
 * backend, so they are downloaded instead of rendered inline.
 */
export function isPreviewableImage(attachment: {
	mimetype?: string | null;
}): boolean {
	const mime = String(attachment.mimetype || "")
		.split(";")[0]
		.trim()
		.toLowerCase();
	return PREVIEWABLE_IMAGE_TYPES.has(mime);
}

export function getAttachmentUrl(
	mailboxEmail: string,
	emailId: string,
	attachmentId: string,
	url?: string | null,
): string {
	return (
		url ||
		`/api/v1/mailboxes/${mailboxEmail}/emails/${emailId}/attachments/${attachmentId}`
	);
}

export function getObsUrl(emailId: string, mailboxEmail?: string): string {
	const params = new URLSearchParams();
	if (mailboxEmail) params.set("mailbox", mailboxEmail);
	const query = params.toString();
	const path = `/obs/${encodeURIComponent(emailId)}${query ? `?${query}` : ""}`;
	if (typeof window === "undefined") return path;
	return `${window.location.origin}${path}`;
}

export async function copyText(text: string): Promise<boolean> {
	try {
		if (
			typeof navigator !== "undefined" &&
			navigator.clipboard &&
			window.isSecureContext
		) {
			await navigator.clipboard.writeText(text);
			return true;
		}
	} catch {
		// Fall through to the legacy clipboard path.
	}

	let textarea: HTMLTextAreaElement | null = null;
	try {
		textarea = document.createElement("textarea");
		textarea.value = text;
		textarea.setAttribute("readonly", "");
		textarea.style.position = "fixed";
		textarea.style.top = "-9999px";
		textarea.style.left = "-9999px";
		document.body.appendChild(textarea);
		textarea.select();
		return document.execCommand("copy");
	} catch {
		return false;
	} finally {
		textarea?.remove();
	}
}

export function downloadFile(url: string, filename: string) {
	const link = document.createElement("a");
	link.href = url;
	link.download = filename;
	link.target = "_blank";
	link.rel = "noopener noreferrer";
	document.body.appendChild(link);
	link.click();
	document.body.removeChild(link);
}
