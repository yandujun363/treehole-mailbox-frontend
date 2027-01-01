// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import { Button, Input, Tooltip } from "@cloudflare/kumo";
import {
	EyeIcon,
	ListIcon,
	MagnifyingGlassIcon,
	XIcon,
} from "@phosphor-icons/react";
import { type KeyboardEvent, useEffect, useState } from "react";
import {
	useLocation,
	useNavigate,
	useParams,
	useSearchParams,
} from "react-router";
import { INBOX } from "shared/folders";
import { useUIStore } from "~/hooks/useUIStore";
import { useI18n } from "~/i18n";

export default function Header() {
	const [searchQuery, setSearchQuery] = useState("");
	const [isSearchExpanded, setIsSearchExpanded] = useState(false);
	const { mailboxId } = useParams<{ mailboxId: string }>();
	const navigate = useNavigate();
	const location = useLocation();
	const [searchParams] = useSearchParams();
	const { t, locale, toggleLocale } = useI18n();
	const { toggleSidebar } = useUIStore();

	useEffect(() => {
		const urlQuery = searchParams.get("q") || "";
		if (location.pathname.includes("/search") && urlQuery) {
			setSearchQuery(urlQuery);
		}
	}, [location.pathname, searchParams]);

	const performSearch = () => {
		if (mailboxId && searchQuery.trim()) {
			const query = searchQuery.trim();
			navigate(`/mailbox/${mailboxId}/search?q=${encodeURIComponent(query)}`);
			setIsSearchExpanded(false);
		}
	};

	const clearSearch = () => {
		setSearchQuery("");
		if (location.pathname.includes("/search") && mailboxId) {
			navigate(`/mailbox/${mailboxId}/emails/${INBOX}`);
		}
	};

	const handleKeyDown = (event: KeyboardEvent) => {
		if (event.key === "Enter") {
			performSearch();
		}
		if (event.key === "Escape") {
			if (searchQuery) {
				clearSearch();
			} else {
				setIsSearchExpanded(false);
			}
		}
	};

	return (
		<header className="flex items-center gap-2 px-3 py-2.5 bg-kumo-base border-b border-kumo-line sticky top-0 z-10 md:px-5 md:gap-4">
			<Button
				variant="ghost"
				shape="square"
				size="sm"
				icon={<ListIcon size={20} />}
				onClick={toggleSidebar}
				aria-label={t("header.toggleSidebar")}
				className="md:hidden shrink-0"
			/>

			<div
				className={`flex-1 max-w-lg transition-all flex items-center gap-1 ${
					isSearchExpanded ? "flex" : "hidden md:flex"
				}`}
			>
				<div className="flex-1 relative flex items-center">
					<Input
						className="w-full"
						aria-label={t("header.searchAria")}
						placeholder={t("header.searchPlaceholder")}
						value={searchQuery}
						onChange={(event) => setSearchQuery(event.target.value)}
						onKeyDown={handleKeyDown}
					/>
					{searchQuery && (
						<button
							type="button"
							onClick={clearSearch}
							className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded text-kumo-subtle hover:text-kumo-default hover:bg-kumo-tint transition-colors"
							aria-label={t("header.clearSearch")}
						>
							<XIcon size={14} />
						</button>
					)}
				</div>
				<Tooltip content={t("common.search")} side="bottom" asChild>
					<Button
						variant="ghost"
						shape="square"
						icon={<MagnifyingGlassIcon size={20} />}
						onClick={performSearch}
						aria-label={t("common.search")}
					/>
				</Tooltip>
			</div>

			{!isSearchExpanded && (
				<Button
					variant="ghost"
					shape="square"
					size="sm"
					icon={<MagnifyingGlassIcon size={20} />}
					onClick={() => setIsSearchExpanded(true)}
					aria-label={t("common.search")}
					className="md:hidden shrink-0"
				/>
			)}

			<div className="flex items-center gap-1 ml-auto shrink-0">
				<Tooltip content={t("header.obs")} side="bottom" asChild>
					<Button
						variant="ghost"
						shape="square"
						icon={<EyeIcon size={20} />}
						onClick={() => navigate("/obs")}
						aria-label={t("header.obs")}
					/>
				</Tooltip>
				<Tooltip content={t("header.language")} side="bottom" asChild>
					<Button
						variant="ghost"
						size="sm"
						onClick={toggleLocale}
						aria-label={t("header.language")}
					>
						{locale === "zh" ? "EN" : "中"}
					</Button>
				</Tooltip>
			</div>
		</header>
	);
}
