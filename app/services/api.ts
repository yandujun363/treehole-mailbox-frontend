// API client for treehole-mailbox-backend.
//
// Requests go to the same-origin /api/v1 prefix. In production nginx proxies
// that path to the backend and injects the read token; in development Vite's
// proxy does the same. The browser never needs to hold the token.
// Mailboxes are identified by their email address throughout this API.

import type {
	Email,
	Folder,
	Mailbox,
} from "~/types";

const API_BASE = "/api/v1";
const REQUEST_TIMEOUT_MS = 30_000;

export class ApiError extends Error {
	status: number;
	body: Record<string, unknown>;

	constructor(status: number, body: Record<string, unknown>) {
		super(
			(typeof body.error === "string" && body.error) ||
				`Request failed: ${status}`,
		);
		this.name = "ApiError";
		this.status = status;
		this.body = body;
	}
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
	const controller = new AbortController();
	const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

	const signal = options.signal
		? AbortSignal.any([options.signal, controller.signal])
		: controller.signal;

	try {
		const headers = new Headers(options.headers);
		if (!headers.has("Accept")) headers.set("Accept", "application/json");
		if (options.body && !headers.has("Content-Type")) {
			headers.set("Content-Type", "application/json");
		}

		const response = await fetch(`${API_BASE}${path}`, {
			...options,
			headers,
			signal,
		});

		if (!response.ok) {
			const body = await response.json().catch(() => ({}));
			throw new ApiError(response.status, body as Record<string, unknown>);
		}

		if (response.status === 204) return undefined as T;

		const contentType = response.headers.get("content-type") ?? "";
		if (contentType.includes("application/json")) {
			return (await response.json()) as T;
		}
		return (await response.blob()) as unknown as T;
	} finally {
		clearTimeout(timeout);
	}
}

function get<T>(path: string, opts?: { signal?: AbortSignal }) {
	return request<T>(path, { method: "GET", signal: opts?.signal });
}

function put<T>(path: string, body?: unknown) {
	return request<T>(path, {
		method: "PUT",
		body: body != null ? JSON.stringify(body) : undefined,
	});
}

function post<T>(path: string, body?: unknown) {
	return request<T>(path, {
		method: "POST",
		body: body != null ? JSON.stringify(body) : undefined,
	});
}

function del<T>(path: string) {
	return request<T>(path, { method: "DELETE" });
}

interface EmailListResponse {
	emails: Email[];
	totalCount: number;
}

const api = {
	getConfig: () =>
		get<{
			domains: string[];
			emailAddresses: string[];
			mailboxes?: Mailbox[];
		}>("/config"),

	listMailboxes: () => get<Mailbox[]>("/mailboxes"),
	getMailbox: (mailboxId: string) =>
		get<Mailbox>(`/mailboxes/${encodeURIComponent(mailboxId)}`),

	listFolders: (mailboxId: string) =>
		get<Folder[]>(`/mailboxes/${encodeURIComponent(mailboxId)}/folders`),

	listEmails: (
		mailboxId: string,
		params: Record<string, string>,
		opts?: { signal?: AbortSignal },
	) => {
		const query = new URLSearchParams(params).toString();
		return get<EmailListResponse | Email[]>(
			`/mailboxes/${encodeURIComponent(mailboxId)}/emails${query ? `?${query}` : ""}`,
			opts,
		);
	},

	getEmail: (
		mailboxId: string,
		emailId: string,
		opts?: { signal?: AbortSignal },
	) =>
		get<Email>(
			`/mailboxes/${encodeURIComponent(mailboxId)}/emails/${encodeURIComponent(emailId)}`,
			opts,
		),

	updateEmail: (mailboxId: string, emailId: string, data: unknown) =>
		put<Email>(
			`/mailboxes/${encodeURIComponent(mailboxId)}/emails/${encodeURIComponent(emailId)}`,
			data,
		),

	archiveEmail: (mailboxId: string, emailId: string) =>
		post<void>(
			`/mailboxes/${encodeURIComponent(mailboxId)}/emails/${encodeURIComponent(emailId)}/archive`,
		),

	unarchiveEmail: (mailboxId: string, emailId: string) =>
		post<void>(
			`/mailboxes/${encodeURIComponent(mailboxId)}/emails/${encodeURIComponent(emailId)}/unarchive`,
		),

	deleteEmail: (mailboxId: string, emailId: string) =>
		del<void>(
			`/mailboxes/${encodeURIComponent(mailboxId)}/emails/${encodeURIComponent(emailId)}`,
		),

	searchEmails: async (
		mailboxId: string,
		params: Record<string, string>,
		opts?: { signal?: AbortSignal },
	) => api.listEmails(mailboxId, params, opts),
};

export default api;
