// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

// OBS browser-source view: a full-screen version of the normal reading pane.
// It shows the subject, body and attachments but hides the sender header
// (the From / To / date block) so the submitter is not exposed on stream.
// Add ?refresh=10 to change the poll interval in seconds.

import { Loader } from "@cloudflare/kumo";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useParams, useSearchParams } from "react-router";
import { INBOX } from "shared/folders";
import EmailPanelDialogs from "~/components/email-panel/EmailPanelDialogs";
import EmailPanelHeader from "~/components/email-panel/EmailPanelHeader";
import SingleMessageView from "~/components/email-panel/SingleMessageView";
import { useI18n } from "~/i18n";
import { useMailboxes } from "~/queries/mailboxes";
import api from "~/services/api";
import type { Email } from "~/types";

function extractEmails(data: unknown): Email[] {
	if (Array.isArray(data)) return data as Email[];
	if (data && typeof data === "object" && "emails" in data) {
		return ((data as { emails?: Email[] }).emails ?? []) as Email[];
	}
	return [];
}

export default function ObsRoute() {
	const { emailId } = useParams<{ emailId?: string }>();
	const [searchParams] = useSearchParams();
	const { t } = useI18n();
	const [previewImage, setPreviewImage] = useState<{
		url: string;
		filename: string;
	} | null>(null);

	const refreshSeconds = Math.max(
		2,
		Math.min(60, Number(searchParams.get("refresh") || "5") || 5),
	);
	const requestedMailbox = searchParams.get("mailbox") || undefined;

	const { data: mailboxes = [], isLoading: mailboxesLoading } = useMailboxes();
	const mailboxId =
		requestedMailbox &&
		mailboxes.some((mailbox) => mailbox.email === requestedMailbox)
			? requestedMailbox
			: mailboxes[0]?.email;

	const emailQuery = useQuery<Email | null>({
		queryKey: ["obs", "email", mailboxId, emailId ?? "latest"],
		enabled: !!mailboxId,
		refetchInterval: refreshSeconds * 1000,
		refetchIntervalInBackground: true,
		queryFn: async () => {
			if (emailId) {
				return api.getEmail(mailboxId!, emailId);
			}
			const data = await api.listEmails(mailboxId!, {
				folder: INBOX,
				page: "1",
				limit: "1",
			});
			const latest = extractEmails(data)[0];
			if (!latest) return null;
			return api.getEmail(mailboxId!, latest.id);
		},
	});

	const email = emailQuery.data ?? null;
	const loading = mailboxesLoading || emailQuery.isLoading;

	return (
		<div className="flex h-screen flex-col bg-kumo-base text-kumo-default">
			{loading ? (
				<div className="flex flex-1 items-center justify-center">
					<Loader size="lg" />
				</div>
			) : email ? (
				<>
					<EmailPanelHeader subject={email.subject || t("list.noSubject")} />
					<div className="flex-1 overflow-y-auto">
						<SingleMessageView
							email={email}
							mailboxId={mailboxId}
							hideSenderHeader
							onPreviewImage={(url, filename) =>
								setPreviewImage({ url, filename })
							}
						/>
					</div>
					<EmailPanelDialogs
						sourceViewEmail={null}
						previewImage={previewImage}
						onCloseSource={() => {}}
						onClosePreview={() => setPreviewImage(null)}
					/>
				</>
			) : (
				<div className="flex flex-1 items-center justify-center px-6 text-center text-sm text-kumo-subtle">
					{t("obs.waiting")}
				</div>
			)}
		</div>
	);
}
