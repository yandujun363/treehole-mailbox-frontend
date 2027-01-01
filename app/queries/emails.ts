import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "~/services/api";
import type { Email } from "~/types";
import { queryKeys } from "./keys";

interface EmailListResponse {
	emails: Email[];
	totalCount: number;
}

export function useEmails(
	mailboxId: string | undefined,
	params: Record<string, string>,
	options?: { enabled?: boolean; refetchInterval?: number },
) {
	return useQuery<EmailListResponse>({
		queryKey: mailboxId
			? queryKeys.emails.list(mailboxId, params)
			: ["emails", "_disabled"],
		queryFn: async () => {
			const data = (await api.listEmails(mailboxId!, params)) as
				| EmailListResponse
				| Email[];
			if (data && typeof data === "object" && "emails" in data) {
				return {
					emails: data.emails ?? [],
					totalCount: data.totalCount ?? 0,
				};
			}
			const list = Array.isArray(data) ? data : [];
			return { emails: list, totalCount: list.length };
		},
		enabled: !!mailboxId && (options?.enabled ?? true),
		refetchInterval: options?.refetchInterval,
	});
}

export function useEmail(
	mailboxId: string | undefined,
	emailId: string | undefined,
	options?: { refetchInterval?: number },
) {
	return useQuery<Email>({
		queryKey:
			mailboxId && emailId
				? queryKeys.emails.detail(mailboxId, emailId)
				: ["emails", "_disabled_detail"],
		queryFn: ({ signal }) => api.getEmail(mailboxId!, emailId!, { signal }),
		enabled: !!mailboxId && !!emailId,
		refetchInterval: options?.refetchInterval,
	});
}

function useInvalidateEmailData() {
	const queryClient = useQueryClient();
	return (mailboxId: string) => {
		queryClient.invalidateQueries({ queryKey: ["emails", mailboxId] });
		queryClient.invalidateQueries({
			queryKey: queryKeys.folders.list(mailboxId),
		});
	};
}

export function useUpdateEmail() {
	const queryClient = useQueryClient();
	const invalidate = useInvalidateEmailData();
	return useMutation({
		mutationFn: ({
			mailboxId,
			id,
			data,
		}: {
			mailboxId: string;
			id: string;
			data: { read?: boolean; starred?: boolean };
		}) => api.updateEmail(mailboxId, id, data),
		onSuccess: (_data, { mailboxId, id, data }) => {
			// Keep the detail cache in sync immediately.
			const detailKey = queryKeys.emails.detail(mailboxId, id);
			const cached = queryClient.getQueryData<Email>(detailKey);
			if (cached) {
				queryClient.setQueryData(detailKey, { ...cached, ...data });
			}
			invalidate(mailboxId);
		},
	});
}

export function useArchiveEmail() {
	const invalidate = useInvalidateEmailData();
	return useMutation({
		mutationFn: ({ mailboxId, id }: { mailboxId: string; id: string }) =>
			api.archiveEmail(mailboxId, id),
		onSuccess: (_data, { mailboxId }) => invalidate(mailboxId),
	});
}

export function useUnarchiveEmail() {
	const invalidate = useInvalidateEmailData();
	return useMutation({
		mutationFn: ({ mailboxId, id }: { mailboxId: string; id: string }) =>
			api.unarchiveEmail(mailboxId, id),
		onSuccess: (_data, { mailboxId }) => invalidate(mailboxId),
	});
}

export function useDeleteEmail() {
	const invalidate = useInvalidateEmailData();
	return useMutation({
		mutationFn: ({ mailboxId, id }: { mailboxId: string; id: string }) =>
			api.deleteEmail(mailboxId, id),
		onSuccess: (_data, { mailboxId }) => invalidate(mailboxId),
	});
}
