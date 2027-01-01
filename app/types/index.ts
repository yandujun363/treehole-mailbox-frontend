// Types for the treehole-mailbox-backend API.
// Kept close to cloudflare/agentic-inbox's Email / Folder / Mailbox shapes so
// the existing UI components remain largely reusable.

export interface MailboxSettings {
	fromName?: string;
	[key: string]: unknown;
}

export interface Mailbox {
	id: string;
	email: string;
	name: string;
	settings?: MailboxSettings;
}

export interface EmailHeader {
	key: string;
	originalKey?: string;
	value: string;
}

export interface EmailHeaderLine {
	key: string;
	line: string;
}

export interface Attachment {
	id: string;
	filename: string;
	mimetype: string;
	size: number;
	content_id?: string | null;
	disposition?: string | null;
	related?: boolean;
	/** Direct annex URL (nginx-alias compatible); fall back to the API route. */
	url?: string | null;
}

export interface Email {
	id: string;
	folder_id?: string | null;
	subject: string;
	sender: string;
	recipient: string;
	cc?: string;
	bcc?: string;
	date: string;
	received_at?: number;
	read: boolean;
	starred: boolean;
	body?: string | null;
	text?: string;
	html?: string;
	message_id?: string | null;
	raw_headers?: string | null;
	headers?: EmailHeader[];
	header_lines?: EmailHeaderLine[];
	attachments?: Attachment[];
	snippet?: string | null;
	has_attachments?: boolean;
	attachment_count?: number;
	category?: string;
	requested_category?: string | null;
	archived?: boolean;
	size_bytes?: number;
}

export interface Folder {
	id: string;
	name: string;
	unreadCount: number;
	totalCount?: number;
}
