// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import { Badge } from "@cloudflare/kumo";
import {
	ArchiveIcon,
	CaretLeftIcon,
	FolderIcon,
	TrayIcon,
} from "@phosphor-icons/react";
import { useMemo } from "react";
import { NavLink, useNavigate, useParams } from "react-router";
import { INBOX, UNCATEGORIZED } from "shared/folders";
import { useUIStore } from "~/hooks/useUIStore";
import { useI18n } from "~/i18n";
import { useFolders } from "~/queries/folders";
import { useMailbox } from "~/queries/mailboxes";

interface FolderLinkProps {
	to: string;
	icon: React.ReactNode;
	label: string;
	unreadCount?: number;
	onClick?: () => void;
}

function FolderLink({
	to,
	icon,
	label,
	unreadCount,
	onClick,
}: FolderLinkProps) {
	return (
		<NavLink
			to={to}
			onClick={onClick}
			className={({ isActive }) =>
				`flex items-center gap-3 py-2 px-3 rounded-md text-sm transition-colors ${
					isActive
						? "bg-kumo-fill font-semibold text-kumo-default"
						: "text-kumo-strong hover:bg-kumo-tint"
				}`
			}
		>
			<span className="shrink-0">{icon}</span>
			<span className="truncate flex-1">{label}</span>
			{unreadCount != null && unreadCount > 0 && (
				<Badge variant="secondary">{unreadCount}</Badge>
			)}
		</NavLink>
	);
}

export default function Sidebar() {
	const { mailboxId } = useParams<{ mailboxId: string }>();
	const navigate = useNavigate();
	const { t } = useI18n();
	const { data: folders = [] } = useFolders(mailboxId);
	const { data: currentMailbox } = useMailbox(mailboxId);
	const { closeSidebar } = useUIStore();

	const totalUnread = useMemo(
		() => folders.reduce((sum, folder) => sum + (folder.unreadCount || 0), 0),
		[folders],
	);

	const displayName = useMemo(() => {
		if (!currentMailbox) return mailboxId?.split("@")[0] || "Mailbox";
		if (currentMailbox.settings?.fromName) {
			return currentMailbox.settings.fromName;
		}
		if (currentMailbox.name && currentMailbox.name !== currentMailbox.email) {
			return currentMailbox.name;
		}
		return currentMailbox.email.split("@")[0] || currentMailbox.name;
	}, [currentMailbox, mailboxId]);

	const handleNavClick = () => {
		closeSidebar();
	};

	return (
		<aside className="h-full w-64 bg-kumo-recessed flex flex-col shrink-0 border-r border-kumo-line">
			<div className="px-4 pt-4 pb-1">
				<button
					type="button"
					onClick={() => {
						navigate("/");
						closeSidebar();
					}}
					className="flex items-center gap-1.5 text-kumo-subtle text-sm hover:text-kumo-default transition-colors mb-2.5 cursor-pointer bg-transparent border-0 p-0"
				>
					<CaretLeftIcon size={14} />
					<span>{t("sidebar.mailboxes")}</span>
				</button>
				<div className="px-1">
					<div className="text-base font-semibold text-kumo-default truncate">
						{displayName}
					</div>
					<div className="text-sm text-kumo-subtle truncate mt-0.5">
						{currentMailbox?.email || mailboxId}
					</div>
				</div>
			</div>

			<nav className="flex-1 overflow-y-auto px-2 space-y-0.5 pt-3">
				<FolderLink
					to={`/mailbox/${mailboxId}/emails/${INBOX}`}
					icon={<TrayIcon size={18} weight="regular" />}
					label={t("sidebar.all")}
					unreadCount={totalUnread}
					onClick={handleNavClick}
				/>
				<FolderLink
					to={`/mailbox/${mailboxId}/archived`}
					icon={<ArchiveIcon size={18} weight="regular" />}
					label={t("sidebar.archived")}
					onClick={handleNavClick}
				/>

				<div className="pt-5">
					<div className="flex items-center justify-between px-3 mb-1.5">
						<span className="text-xs uppercase tracking-wider font-semibold text-kumo-subtle">
							{t("sidebar.categories")}
						</span>
					</div>
					<div className="space-y-0.5">
						{folders.map((folder) => (
							<FolderLink
								key={folder.id}
								to={`/mailbox/${mailboxId}/emails/${encodeURIComponent(folder.id)}`}
								icon={<FolderIcon size={18} />}
								label={
									folder.id === UNCATEGORIZED
										? t("sidebar.uncategorized")
										: folder.name
								}
								unreadCount={folder.unreadCount}
								onClick={handleNavClick}
							/>
						))}
					</div>
				</div>
			</nav>
		</aside>
	);
}
