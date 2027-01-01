// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import { Button, Dialog } from "@cloudflare/kumo";
import { DownloadSimpleIcon } from "@phosphor-icons/react";
import { useI18n } from "~/i18n";
import { downloadFile } from "~/lib/utils";
import type { Email } from "~/types";

interface PreviewImage {
	url: string;
	filename: string;
}

interface EmailPanelDialogsProps {
	sourceViewEmail: Email | null;
	previewImage: PreviewImage | null;
	onCloseSource: () => void;
	onClosePreview: () => void;
}

function getSourceHeaders(msg: Email): { key: string; value: string }[] {
	// The treehole backend returns structured headers from /headers and detail.
	if (Array.isArray(msg.headers) && msg.headers.length > 0) {
		return msg.headers.map((header) => ({
			key: header.originalKey || header.key || "",
			value: String(header.value || ""),
		}));
	}

	// Backend also returns a plain "Key: value\n" text form.
	if (msg.raw_headers) {
		const lines = msg.raw_headers.split(/\r?\n/).filter((line) => line.trim());
		if (lines.length > 0) {
			return lines.map((line) => {
				const separator = line.indexOf(":");
				if (separator < 0) return { key: "", value: line };
				return {
					key: line.slice(0, separator).trim(),
					value: line.slice(separator + 1).trim(),
				};
			});
		}
	}

	// Compatibility fallback for the upstream shape.
	const headers: { key: string; value: string }[] = [];
	if (msg.sender) headers.push({ key: "From", value: msg.sender });
	if (msg.recipient) headers.push({ key: "To", value: msg.recipient });
	if (msg.cc) headers.push({ key: "Cc", value: msg.cc });
	if (msg.bcc) headers.push({ key: "Bcc", value: msg.bcc });
	if (msg.subject) headers.push({ key: "Subject", value: msg.subject });
	if (msg.date) headers.push({ key: "Date", value: msg.date });
	if (msg.message_id)
		headers.push({ key: "Message-ID", value: msg.message_id });
	return headers;
}

export default function EmailPanelDialogs({
	sourceViewEmail,
	previewImage,
	onCloseSource,
	onClosePreview,
}: EmailPanelDialogsProps) {
	const { t } = useI18n();
	const sourceHeaders = sourceViewEmail
		? getSourceHeaders(sourceViewEmail)
		: [];

	return (
		<>
			<Dialog.Root
				open={sourceViewEmail !== null}
				onOpenChange={(open) => {
					if (!open) onCloseSource();
				}}
			>
				<Dialog
					size="lg"
					className="min-w-0 p-5 sm:min-w-[32rem] sm:p-6"
				>
					<Dialog.Title className="break-words text-lg font-semibold leading-7 text-kumo-default">
						{sourceViewEmail?.subject
							? t("panel.sourceTitleWithSubject", {
									subject: sourceViewEmail.subject,
								})
							: t("panel.sourceTitle")}
					</Dialog.Title>
					{sourceViewEmail && (
						<div className="mt-4 max-h-[60vh] overflow-y-auto rounded-lg border border-kumo-line">
							<table className="w-full text-sm border-collapse">
								<tbody>
									{sourceHeaders.map((header, index) => (
										<tr
											key={`${header.key}-${index}`}
											className={index % 2 === 0 ? "bg-kumo-tint/50" : ""}
										>
											<td className="py-1.5 px-3 font-mono font-semibold text-kumo-default whitespace-nowrap align-top w-[160px]">
												{header.key}
											</td>
											<td className="py-1.5 px-3 font-mono text-kumo-subtle break-all">
												{header.value}
											</td>
										</tr>
									))}
								</tbody>
							</table>
							{sourceHeaders.length === 0 && (
								<p className="text-sm text-kumo-subtle text-center py-8">
									{t("panel.noHeaders")}
								</p>
							)}
						</div>
					)}
					<div className="flex justify-end mt-5">
						<Dialog.Close>
							<Button variant="secondary" size="sm">
								{t("common.close")}
							</Button>
						</Dialog.Close>
					</div>
				</Dialog>
			</Dialog.Root>

			<Dialog.Root
				open={previewImage !== null}
				onOpenChange={(open) => {
					if (!open) onClosePreview();
				}}
			>
				<Dialog
					size="lg"
					className="min-w-0 p-5 sm:min-w-[32rem] sm:p-6"
				>
					<Dialog.Title className="break-all text-base font-semibold leading-6 text-kumo-default">
						{previewImage?.filename}
					</Dialog.Title>
					{previewImage && (
						<div className="mt-4 flex items-center justify-center rounded-lg border border-kumo-line bg-kumo-tint/30 p-3 min-h-[160px]">
							<img
								src={previewImage.url}
								alt={previewImage.filename}
								className="max-w-full max-h-[min(70vh,calc(100vh-12rem))] rounded object-contain shadow-sm"
							/>
						</div>
					)}
					<div className="mt-5 flex flex-wrap items-center justify-end gap-2">
						<Button
							variant="secondary"
							size="sm"
							onClick={() => {
								if (previewImage) {
									downloadFile(previewImage.url, previewImage.filename);
								}
							}}
						>
							<DownloadSimpleIcon size={16} aria-hidden="true" />
							{t("panel.downloadOriginal")}
						</Button>
						<Dialog.Close>
							<Button variant="primary" size="sm">
								{t("common.close")}
							</Button>
						</Dialog.Close>
					</div>
				</Dialog>
			</Dialog.Root>
		</>
	);
}
