// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import { Empty, Loader } from "@cloudflare/kumo";
import { EnvelopeIcon, EyeIcon } from "@phosphor-icons/react";
import { Link as RouterLink, Navigate } from "react-router";
import { useI18n } from "~/i18n";
import { useMailboxes } from "~/queries/mailboxes";

export default function HomeRoute() {
	const { t } = useI18n();
	const { data: mailboxes = [], isLoading } = useMailboxes();

	if (!isLoading && mailboxes.length === 1) {
		return (
			<Navigate
				to={`/mailbox/${encodeURIComponent(mailboxes[0].email)}/emails/inbox`}
				replace
			/>
		);
	}

	return (
		<div className="min-h-screen bg-kumo-recessed">
			<div className="mx-auto max-w-2xl px-4 py-8 md:px-6 md:py-16">
				<div className="mb-8 flex items-start justify-between gap-4">
					<div>
						<h1 className="text-2xl font-bold text-kumo-default">
							{t("home.title")}
						</h1>
						<p className="text-sm text-kumo-subtle mt-1">
							{t("home.subtitle")}
						</p>
					</div>
					<RouterLink
						to="/obs"
						className="inline-flex items-center gap-1.5 rounded-md border border-kumo-line px-3 py-1.5 text-sm text-kumo-strong no-underline transition-colors hover:bg-kumo-tint"
					>
						<EyeIcon size={16} />
						{t("home.obs")}
					</RouterLink>
				</div>

				{isLoading ? (
					<div className="flex justify-center py-20">
						<Loader size="lg" />
					</div>
				) : mailboxes.length === 0 ? (
					<div className="rounded-xl border border-kumo-line bg-kumo-base py-16 px-6">
						<Empty
							icon={<EnvelopeIcon size={48} weight="thin" />}
							title={t("home.empty")}
						/>
					</div>
				) : (
					<div className="rounded-xl border border-kumo-line bg-kumo-base overflow-hidden">
						{mailboxes.map((mailbox, index) => (
							<RouterLink
								key={mailbox.email}
								to={`/mailbox/${encodeURIComponent(mailbox.email)}/emails/inbox`}
								className={`group flex items-center gap-4 px-5 py-4 no-underline transition-colors hover:bg-kumo-tint ${
									index > 0 ? "border-t border-kumo-line" : ""
								}`}
							>
								<div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-kumo-fill text-sm font-bold text-kumo-default">
									{(mailbox.name || mailbox.email || "?").charAt(0).toUpperCase()}
								</div>
								<div className="min-w-0 flex-1">
									<div className="text-sm font-medium text-kumo-default truncate">
										{mailbox.name || mailbox.email}
									</div>
									<div className="text-sm text-kumo-subtle truncate">
										{mailbox.email}
									</div>
								</div>
								<span className="text-sm text-kumo-subtle shrink-0">
									{t("home.enter")}
								</span>
							</RouterLink>
						))}
					</div>
				)}
			</div>
		</div>
	);
}
