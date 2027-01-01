import { useQuery } from "@tanstack/react-query";
import api from "~/services/api";
import type { Email } from "~/types";
import { queryKeys } from "./keys";

export const SEARCH_PAGE_SIZE = 25;

interface SearchResponse {
	emails: Email[];
	totalCount: number;
}

export function useSearchEmails(
	mailboxId: string | undefined,
	query: string,
	page: number,
) {
	return useQuery<{ results: Email[]; totalCount: number }>({
		queryKey:
			mailboxId && query
				? queryKeys.search.results(mailboxId, query, page)
				: ["search", "_disabled"],
		queryFn: async () => {
			const data = (await api.searchEmails(mailboxId!, {
				folder: "inbox",
				search: query,
				page: String(page),
				limit: String(SEARCH_PAGE_SIZE),
			})) as SearchResponse | Email[];
			if (data && typeof data === "object" && "emails" in data) {
				return {
					results: data.emails ?? [],
					totalCount: data.totalCount ?? 0,
				};
			}
			const list = Array.isArray(data) ? data : [];
			return { results: list, totalCount: list.length };
		},
		enabled: !!mailboxId && !!query,
	});
}
