// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import { Badge, Button, Pagination, Tooltip } from "@cloudflare/kumo";
import {
	ArchiveIcon,
	ArrowCounterClockwiseIcon,
	ArrowsClockwiseIcon,
	EnvelopeOpenIcon,
	EnvelopeSimpleIcon,
	StarIcon,
	TrashIcon,
	TrayIcon,
} from "@phosphor-icons/react";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router";
import { INBOX, UNCATEGORIZED } from "shared/folders";
import MailboxSplitView from "~/components/MailboxSplitView";
import { useUIStore } from "~/hooks/useUIStore";
import { useI18n } from "~/i18n";
import { formatListDate, getSnippetText } from "~/lib/utils";
import {
	useArchiveEmail,
	useDeleteEmail,
	useEmails,
	useUnarchiveEmail,
	useUpdateEmail,
} from "~/queries/emails";
import { useFolders } from "~/queries/folders";
import { queryKeys } from "~/queries/keys";
import type { Email } from "~/types";

const PAGE_SIZE = 25;

function EmailListSkeleton() {
	return (
		<div className="animate-pulse space-y-1 p-2">
			{Array.from({ length: 8 }).map((_, index) => (
				<div key={index} className="flex items-center gap-3 px-3 py-3">
					<div className="w-4 h-4 rounded bg-kumo-fill" />
					<div className="w-5 h-5 rounded bg-kumo-fill" />
					<div className="flex-1 space-y-2">
						<div className="flex items-center gap-2">
							<div className="h-3 w-24 rounded bg-kumo-fill" />
							<div className="h-3 flex-1 rounded bg-kumo-fill" />
							<div className="h-3 w-12 rounded bg-kumo-fill" />
						</div>
						<div className="h-2.5 w-3/4 rounded bg-kumo-fill" />
					</div>
				</div>
			))}
		</div>
	);
}

export default function MailList({ archived = false }: { archived?: boolean }) {
	const { mailboxId, folder } = useParams<{
		mailboxId: string;
		folder: string;
	}>();
	const { t } = useI18n();
	const { selectedEmailId, selectEmail, closePanel } = useUIStore();
	const [page, setPage] = useState(1);

	const queryClient = useQueryClient();
	const updateEmail = useUpdateEmail();
	const archiveEmail = useArchiveEmail();
	const unarchiveEmail = useUnarchiveEmail();
	const deleteEmail = useDeleteEmail();

	const params = useMemo<Record<string, string>>(() => {
		const next: Record<string, string> = {
			page: String(page),
			limit: String(PAGE_SIZE),
		};
		if (archived) next.archived = "1";
		else next.folder = folder || "";
		return next;
	}, [archived, folder, page]);

	const { data: emailData, isFetching: isRefreshing } = useEmails(
		mailboxId,
		params,
		{ refetchInterval: 30_000 },
	);

	const emails = emailData?.emails ?? [];
	const totalCount = emailData?.totalCount ?? 0;
	const { data: folders = [] } = useFolders(mailboxId);

	const folderName = useMemo(() => {
		if (archived) return t("sidebar.archived");
		if (!folder) return t("list.folderFallback");
		if (folder === INBOX) return t("sidebar.all");
		if (folder === UNCATEGORIZED) return t("sidebar.uncategorized");
		const found = folders.find((item) => item.id === folder);
		if (found) return found.name;
		return folder.charAt(0).toUpperCase() + folder.slice(1);
	}, [archived, folder, folders, t]);

	const isPanelOpen = selectedEmailId !== null;

	const prevKeyRef = useRef<string | undefined>(undefined);
	useEffect(() => {
		const key = `${mailboxId}/${archived ? "archived" : folder}`;
		if (prevKeyRef.current !== key) {
			prevKeyRef.current = key;
			closePanel();
			setPage(1);
		}
	}, [archived, mailboxId, folder, closePanel]);

	const toggleStar = (event: React.MouseEvent, email: Email) => {
		event.preventDefault();
		event.stopPropagation();
		if (mailboxId) {
			updateEmail.mutate({
				mailboxId,
				id: email.id,
				data: { starred: !email.starred },
			});
		}
	};

	const handleArchive = (event: React.MouseEvent, emailId: string) => {
		event.preventDefault();
		event.stopPropagation();
		if (!mailboxId) return;
		if (!window.confirm(t("panel.archiveConfirm"))) return;
		archiveEmail.mutate({ mailboxId, id: emailId });
		if (selectedEmailId === emailId) closePanel();
	};

	const handleRestore = (event: React.MouseEvent, emailId: string) => {
		event.preventDefault();
		event.stopPropagation();
		if (!mailboxId) return;
		unarchiveEmail.mutate({ mailboxId, id: emailId });
		if (selectedEmailId === emailId) closePanel();
	};

	const handleDelete = (event: React.MouseEvent, emailId: string) => {
		event.preventDefault();
		event.stopPropagation();
		if (!mailboxId) return;
		if (!window.confirm(t("archive.deleteConfirm1"))) return;
		if (!window.confirm(t("archive.deleteConfirm2"))) return;
		deleteEmail.mutate({ mailboxId, id: emailId });
		if (selectedEmailId === emailId) closePanel();
	};

	const handleRefresh = () => {
		if (!mailboxId) return;
		queryClient.invalidateQueries({ queryKey: ["emails", mailboxId] });
		queryClient.invalidateQueries({
			queryKey: queryKeys.folders.list(mailboxId),
		});
	};

	const handleRowClick = (email: Email) => {
		selectEmail(email.id);
		if (mailboxId && !email.read) {
			updateEmail.mutate({
				mailboxId,
				id: email.id,
				data: { read: true },
			});
		}
	};

	const categoryLabel = (folderId?: string | null) => {
		if (!folderId) return "";
		if (folderId === UNCATEGORIZED) return t("sidebar.uncategorized");
		return folders.find((item) => item.id === folderId)?.name || folderId;
	};

	const emptyTitle = archived
		? t("archive.emptyTitle")
		: !archived && folder === INBOX
			? t("list.emptyAllTitle")
			: t("list.emptyCategoryTitle");
	const emptyDescription = archived
		? t("archive.emptyDescription")
		: !archived && folder === INBOX
			? t("list.emptyAllDescription")
			: t("list.emptyCategoryDescription");

	return (
		<MailboxSplitView
			selectedEmailId={selectedEmailId}
			archived={archived}
		>
			<div className="flex items-center justify-between px-4 py-3.5 border-b border-kumo-line shrink-0 md:px-5">
				<h1 className="text-lg font-semibold text-kumo-default">
					{folderName}
				</h1>
				<div className="flex items-center gap-1">
					{totalCount > 0 && (
						<span className="text-sm text-kumo-subtle mr-2 hidden sm:inline">
							{t(
								totalCount === 1 ? "list.countOne" : "list.countMany",
								{ count: totalCount },
							)}
						</span>
					)}
					<Tooltip
						content={
							isRefreshing ? t("common.refreshing") : t("common.refresh")
						}
						side="bottom"
						asChild
					>
						<Button
							variant="ghost"
							shape="square"
							size="sm"
							icon={
								<ArrowsClockwiseIcon
									size={18}
									className={isRefreshing ? "animate-spin" : ""}
								/>
							}
							onClick={handleRefresh}
							disabled={isRefreshing}
							aria-label={t("common.refresh")}
						/>
					</Tooltip>
				</div>
			</div>

			<div className="flex-1 overflow-y-auto">
				{isRefreshing && emails.length === 0 ? (
					<EmailListSkeleton />
				) : emails.length > 0 ? (
					<div>
						{emails.map((email) => {
							const isSelected = selectedEmailId === email.id;
							const snippet = getSnippetText(email.snippet);
							const sender = email.sender || t("common.unknownSender");
							const subject = email.subject || t("list.noSubject");
							return (
								<div
									key={email.id}
									role="button"
									tabIndex={0}
									onClick={() => handleRowClick(email)}
									onKeyDown={(event) => {
										if (event.key === "Enter" || event.key === " ") {
											event.preventDefault();
											handleRowClick(email);
										}
									}}
									className={`group relative flex items-center gap-3 w-full text-left cursor-pointer transition-colors border-b border-kumo-line px-4 py-2.5 md:px-6 md:py-3 ${
										isPanelOpen ? "md:px-4 md:py-2.5" : ""
									} ${isSelected ? "bg-kumo-tint" : "hover:bg-kumo-tint"}`}
								>
									<div className="w-2.5 shrink-0 flex justify-center">
										{!email.read && (
											<div className="h-2 w-2 rounded-full bg-kumo-brand" />
										)}
									</div>

									<button
										type="button"
										className="shrink-0 p-0.5 bg-transparent border-0 cursor-pointer"
										onClick={(event) => toggleStar(event, email)}
										aria-label={
											email.starred
												? t("list.unstarAria")
												: t("list.starAria")
										}
									>
										<StarIcon
											size={16}
											weight={email.starred ? "fill" : "regular"}
											className={
												email.starred
													? "text-kumo-warning"
													: "text-kumo-subtle hover:text-kumo-warning"
											}
										/>
									</button>

									<div className="min-w-0 flex-1">
										<div className="flex items-center gap-2">
											<span
												className={`truncate text-sm ${
													!email.read
														? "font-semibold text-kumo-default"
														: "text-kumo-strong"
												}`}
											>
												{sender}
											</span>
											{archived && email.folder_id && (
												<Badge variant="outline">
													{categoryLabel(email.folder_id)}
												</Badge>
											)}
											<span className="text-sm text-kumo-subtle shrink-0 ml-auto">
												{formatListDate(email.date)}
											</span>
										</div>
										<div className="truncate text-sm mt-0.5">
											<span
												className={
													!email.read
														? "font-medium text-kumo-default"
														: "text-kumo-subtle"
												}
											>
												{subject}
											</span>
											{snippet && (
												<span className="text-kumo-subtle font-normal">
													{" "}
													&mdash; {snippet}
												</span>
											)}
										</div>
									</div>

									<div className="absolute right-2 top-1/2 z-10 -translate-y-1/2 hidden md:flex items-center gap-0.5 rounded-md bg-kumo-base/95 px-1 shadow-sm invisible opacity-0 transition-opacity group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
										{archived ? (
											<>
												<Tooltip content={t("archive.restore")} asChild>
													<Button
														variant="ghost"
														shape="square"
														size="sm"
														icon={<ArrowCounterClockwiseIcon size={14} />}
														onClick={(event) =>
															handleRestore(event, email.id)
														}
														aria-label={t("archive.restore")}
													/>
												</Tooltip>
												<Tooltip content={t("archive.delete")} asChild>
													<Button
														variant="ghost"
														shape="square"
														size="sm"
														icon={
															<TrashIcon
																size={14}
																className="text-kumo-destructive"
															/>
														}
														onClick={(event) =>
															handleDelete(event, email.id)
														}
														aria-label={t("archive.delete")}
													/>
												</Tooltip>
											</>
										) : (
											<>
												<Tooltip
													content={
														email.read
															? t("list.markUnread")
															: t("list.markRead")
													}
													asChild
												>
													<Button
														variant="ghost"
														shape="square"
														size="sm"
														icon={
															email.read ? (
																<EnvelopeSimpleIcon size={14} />
															) : (
																<EnvelopeOpenIcon size={14} />
															)
														}
														onClick={(event) => {
															event.stopPropagation();
															if (mailboxId) {
																updateEmail.mutate({
																	mailboxId,
																	id: email.id,
																	data: { read: !email.read },
																});
															}
														}}
														aria-label={
															email.read
																? t("list.markUnread")
																: t("list.markRead")
														}
													/>
												</Tooltip>
												<Tooltip content={t("panel.archive")} asChild>
													<Button
														variant="ghost"
														shape="square"
														size="sm"
														icon={<ArchiveIcon size={14} />}
														onClick={(event) =>
															handleArchive(event, email.id)
														}
														aria-label={t("panel.archive")}
													/>
												</Tooltip>
											</>
										)}
									</div>
								</div>
							);
						})}
					</div>
				) : (
					<div className="flex flex-col items-center justify-center py-24 px-6 text-center">
						<div className="mb-4">
							{archived ? (
								<ArchiveIcon
									size={48}
									weight="thin"
									className="text-kumo-subtle"
								/>
							) : (
								<TrayIcon
									size={48}
									weight="thin"
									className="text-kumo-subtle"
								/>
							)}
						</div>
						<h3 className="text-base font-semibold text-kumo-default mb-1.5">
							{emptyTitle}
						</h3>
						<p className="text-sm text-kumo-subtle max-w-xs">
							{emptyDescription}
						</p>
					</div>
				)}
			</div>

			{totalCount > PAGE_SIZE && (
				<div className="flex justify-center py-3 border-t border-kumo-line shrink-0">
					<Pagination
						page={page}
						setPage={setPage}
						perPage={PAGE_SIZE}
						totalCount={totalCount}
					/>
				</div>
			)}
		</MailboxSplitView>
	);
}
