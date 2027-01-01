// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import { Button, Empty } from "@cloudflare/kumo";
import { WarningIcon } from "@phosphor-icons/react";
import { useNavigate } from "react-router";
import { useI18n } from "~/i18n";

export default function NotFoundRoute() {
	const navigate = useNavigate();
	const { t } = useI18n();

	return (
		<div className="flex items-center justify-center min-h-screen">
			<Empty
				icon={<WarningIcon size={48} className="text-kumo-inactive" />}
				title={t("notFound.title")}
				description={t("notFound.description")}
				contents={
					<Button variant="primary" size="sm" onClick={() => navigate("/")}>
						{t("notFound.home")}
					</Button>
				}
			/>
		</div>
	);
}
