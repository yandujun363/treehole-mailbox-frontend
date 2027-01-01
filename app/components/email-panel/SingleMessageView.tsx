// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import { useMemo } from "react";
import EmailAttachmentList from "~/components/EmailAttachmentList";
import EmailIframe from "~/components/EmailIframe";
import { useI18n } from "~/i18n";
import {
	downloadFile,
	formatDetailDate,
	rewriteInlineImages,
} from "~/lib/utils";
import type { Email } from "~/types";

interface SingleMessageViewProps {
	email: Email;
	mailboxId?: string;
	onPreviewImage: (url: string, filename: string) => void;
	/** Hide the sender / recipient / date header, e.g. for the OBS view. */
	hideSenderHeader?: boolean;
}

export default function SingleMessageView({
	email,
	mailboxId,
	onPreviewImage,
	hideSenderHeader = false,
}: SingleMessageViewProps) {
	const { t } = useI18n();
	const imageFilenames = useMemo(() => {
		const map: Record<string, string> = {};
		for (const attachment of email.attachments ?? []) {
			if (attachment.url) map[attachment.url] = attachment.filename;
		}
		return map;
	}, [email.attachments]);

	return (
		<div className="flex flex-col h-full">
			{!hideSenderHeader && (
				<div className="px-4 py-4 border-b border-kumo-line md:px-6">
					<div className="flex items-center justify-between gap-3">
						<div className="flex items-center gap-2.5 min-w-0">
							<div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-kumo-fill text-xs font-bold text-kumo-default">
								{(email.sender || "?").charAt(0).toUpperCase()}
							</div>
							<div className="min-w-0">
								<div className="text-sm font-medium text-kumo-default truncate">
									{email.sender || t("common.unknownSender")}
								</div>
								<div className="text-xs text-kumo-subtle truncate">
									{t("panel.to", { recipient: email.recipient })}
								</div>
							</div>
						</div>
						<span className="text-xs text-kumo-subtle shrink-0">
							{formatDetailDate(email.date)}
						</span>
					</div>
				</div>
			)}

			<div className="flex-1 min-h-0">
				<EmailIframe
					body={rewriteInlineImages(
						email.body || "",
						mailboxId || "",
						email.id,
						email.attachments,
					)}
					imageFilenames={imageFilenames}
					imageZoomLabel={t("attachments.viewImage")}
					imageDownloadLabel={t("attachments.downloadImage")}
					onImageAction={(action, image) => {
						if (action === "download") {
							downloadFile(image.url, image.filename);
						} else {
							onPreviewImage(image.url, image.filename);
						}
					}}
				/>
			</div>

			<EmailAttachmentList
				mailboxId={mailboxId}
				emailId={email.id}
				attachments={email.attachments}
				onPreviewImage={onPreviewImage}
				className="px-4 py-3 border-t border-kumo-line shrink-0 md:px-6"
				showHeading
			/>
		</div>
	);
}
