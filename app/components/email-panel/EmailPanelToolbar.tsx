// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import { Button, Tooltip, useKumoToastManager } from "@cloudflare/kumo";
import {
	ArchiveIcon,
	ArrowCounterClockwiseIcon,
	ArrowLeftIcon,
	CodeIcon,
	EnvelopeOpenIcon,
	EnvelopeSimpleIcon,
	LinkIcon,
	StarIcon,
	TrashIcon,
	XIcon,
} from "@phosphor-icons/react";
import { useParams } from "react-router";
import { useI18n } from "~/i18n";
import { copyText, getObsUrl } from "~/lib/utils";
import type { Email } from "~/types";

interface EmailPanelToolbarProps {
	email: Email;
	archived?: boolean;
	onBack: () => void;
	onToggleStar: () => void;
	onToggleRead: () => void;
	onViewSource: () => void;
	onArchive?: () => void;
	onRestore?: () => void;
	onDelete?: () => void;
}

export default function EmailPanelToolbar({
	email,
	archived = false,
	onBack,
	onToggleStar,
	onToggleRead,
	onViewSource,
	onArchive,
	onRestore,
	onDelete,
}: EmailPanelToolbarProps) {
	const { t } = useI18n();
	const toastManager = useKumoToastManager();
	const { mailboxId } = useParams<{ mailboxId: string }>();

	const handleCopyObsUrl = async () => {
		const ok = await copyText(getObsUrl(email.id, mailboxId));
		if (ok) {
			toastManager.add({ title: t("panel.obsUrlCopied") });
		} else {
			toastManager.add({ title: t("panel.obsUrlCopyFailed"), variant: "error" });
		}
	};

	return (
		<div className="flex items-center gap-1 px-3 py-2 border-b border-kumo-line shrink-0 md:px-4">
			<Button
				variant="ghost"
				shape="square"
				size="sm"
				icon={<ArrowLeftIcon size={18} />}
				onClick={onBack}
				aria-label={t("panel.back")}
				className="md:hidden shrink-0"
			/>

			<Tooltip
				content={email.starred ? t("panel.unstar") : t("panel.star")}
				side="bottom"
				asChild
			>
				<Button
					variant="ghost"
					shape="square"
					size="sm"
					icon={
						<StarIcon
							size={18}
							weight={email.starred ? "fill" : "regular"}
							className={email.starred ? "text-kumo-warning" : ""}
						/>
					}
					onClick={onToggleStar}
					aria-label={email.starred ? t("panel.unstar") : t("panel.star")}
				/>
			</Tooltip>

			<Tooltip
				content={email.read ? t("panel.markUnread") : t("panel.markRead")}
				side="bottom"
				asChild
			>
				<Button
					variant="ghost"
					shape="square"
					size="sm"
					icon={
						email.read ? (
							<EnvelopeSimpleIcon size={18} />
						) : (
							<EnvelopeOpenIcon size={18} />
						)
					}
					onClick={onToggleRead}
					aria-label={
						email.read ? t("panel.markUnread") : t("panel.markRead")
					}
				/>
			</Tooltip>

			<div className="ml-auto flex items-center gap-0.5">
				<Tooltip content={t("panel.copyObsUrl")} side="bottom" asChild>
					<Button
						variant="ghost"
						shape="square"
						size="sm"
						icon={<LinkIcon size={18} />}
						onClick={handleCopyObsUrl}
						aria-label={t("panel.copyObsUrl")}
					/>
				</Tooltip>
				<Tooltip content={t("panel.viewSource")} side="bottom" asChild>
					<Button
						variant="ghost"
						shape="square"
						size="sm"
						icon={<CodeIcon size={18} />}
						onClick={onViewSource}
						aria-label={t("panel.viewSource")}
					/>
				</Tooltip>

				{archived ? (
					<>
						<Tooltip content={t("archive.restore")} side="bottom" asChild>
							<Button
								variant="ghost"
								shape="square"
								size="sm"
								icon={<ArrowCounterClockwiseIcon size={18} />}
								onClick={onRestore}
								aria-label={t("archive.restore")}
							/>
						</Tooltip>
						<Tooltip content={t("archive.delete")} side="bottom" asChild>
							<Button
								variant="ghost"
								shape="square"
								size="sm"
								icon={
									<TrashIcon size={18} className="text-kumo-destructive" />
								}
								onClick={onDelete}
								aria-label={t("archive.delete")}
							/>
						</Tooltip>
					</>
				) : (
					<Tooltip content={t("panel.archive")} side="bottom" asChild>
						<Button
							variant="ghost"
							shape="square"
							size="sm"
							icon={<ArchiveIcon size={18} />}
							onClick={onArchive}
							aria-label={t("panel.archive")}
						/>
					</Tooltip>
				)}

				<Tooltip content={t("panel.close")} side="bottom" asChild>
					<Button
						variant="ghost"
						shape="square"
						size="sm"
						icon={<XIcon size={18} />}
						onClick={onBack}
						aria-label={t("panel.close")}
						className="hidden md:inline-flex"
					/>
				</Tooltip>
			</div>
		</div>
	);
}
