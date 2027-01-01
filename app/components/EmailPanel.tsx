// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import { useState } from "react";
import { useParams } from "react-router";
import EmailPanelDialogs from "~/components/email-panel/EmailPanelDialogs";
import EmailPanelHeader from "~/components/email-panel/EmailPanelHeader";
import EmailPanelToolbar from "~/components/email-panel/EmailPanelToolbar";
import SingleMessageView from "~/components/email-panel/SingleMessageView";
import { useUIStore } from "~/hooks/useUIStore";
import { useI18n } from "~/i18n";
import {
	useArchiveEmail,
	useDeleteEmail,
	useEmail,
	useUnarchiveEmail,
	useUpdateEmail,
} from "~/queries/emails";
import type { Email } from "~/types";

function EmailPanelSkeleton() {
	return (
		<div className="animate-pulse p-5 space-y-4">
			<div className="h-5 w-2/3 rounded bg-kumo-fill" />
			<div className="flex items-center gap-3">
				<div className="w-10 h-10 rounded-full bg-kumo-fill" />
				<div className="space-y-2 flex-1">
					<div className="h-3 w-40 rounded bg-kumo-fill" />
					<div className="h-2.5 w-24 rounded bg-kumo-fill" />
				</div>
			</div>
			<div className="space-y-2 pt-4">
				<div className="h-2.5 w-full rounded bg-kumo-fill" />
				<div className="h-2.5 w-5/6 rounded bg-kumo-fill" />
				<div className="h-2.5 w-4/6 rounded bg-kumo-fill" />
				<div className="h-2.5 w-3/4 rounded bg-kumo-fill" />
			</div>
		</div>
	);
}

export default function EmailPanel({
	emailId,
	archived = false,
}: {
	emailId: string;
	archived?: boolean;
}) {
	const { mailboxId } = useParams<{ mailboxId: string }>();
	const { data: email } = useEmail(mailboxId, emailId);
	const updateEmail = useUpdateEmail();
	const archiveEmail = useArchiveEmail();
	const unarchiveEmail = useUnarchiveEmail();
	const deleteEmail = useDeleteEmail();
	const { closePanel } = useUIStore();
	const { t } = useI18n();

	const [sourceViewEmail, setSourceViewEmail] = useState<Email | null>(null);
	const [previewImage, setPreviewImage] = useState<{
		url: string;
		filename: string;
	} | null>(null);

	if (!email) return <EmailPanelSkeleton />;

	const toggleStar = () => {
		if (mailboxId) {
			updateEmail.mutate({
				mailboxId,
				id: email.id,
				data: { starred: !email.starred },
			});
		}
	};

	const toggleRead = () => {
		if (mailboxId) {
			updateEmail.mutate({
				mailboxId,
				id: email.id,
				data: { read: !email.read },
			});
		}
	};

	const handleArchive = () => {
		if (!mailboxId) return;
		if (!window.confirm(t("panel.archiveConfirm"))) return;
		archiveEmail.mutate({ mailboxId, id: email.id });
		closePanel();
	};

	const handleRestore = () => {
		if (!mailboxId) return;
		unarchiveEmail.mutate({ mailboxId, id: email.id });
		closePanel();
	};

	const handleDelete = () => {
		if (!mailboxId) return;
		if (!window.confirm(t("archive.deleteConfirm1"))) return;
		if (!window.confirm(t("archive.deleteConfirm2"))) return;
		deleteEmail.mutate({ mailboxId, id: email.id });
		closePanel();
	};

	return (
		<div className="flex flex-col h-full">
			<EmailPanelToolbar
				email={email}
				archived={archived}
				onBack={closePanel}
				onToggleStar={toggleStar}
				onToggleRead={toggleRead}
				onViewSource={() => setSourceViewEmail(email)}
				onArchive={archived ? undefined : handleArchive}
				onRestore={archived ? handleRestore : undefined}
				onDelete={archived ? handleDelete : undefined}
			/>

			<EmailPanelHeader
				subject={email.subject || t("list.noSubject")}
			/>

			<div className="flex-1 overflow-y-auto">
				<SingleMessageView
					email={email}
					mailboxId={mailboxId}
					onPreviewImage={(url, filename) =>
						setPreviewImage({ url, filename })
					}
				/>
			</div>

			<EmailPanelDialogs
				sourceViewEmail={sourceViewEmail}
				previewImage={previewImage}
				onCloseSource={() => setSourceViewEmail(null)}
				onClosePreview={() => setPreviewImage(null)}
			/>
		</div>
	);
}
