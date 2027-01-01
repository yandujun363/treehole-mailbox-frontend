// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, loadEnv } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

// For local development only, proxy /api and the annex file prefix to a
// locally running treehole-mailbox-backend and attach the read token if
// provided. Production nginx does the same for /api and either aliases or
// proxies /files.
export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, process.cwd(), "");
	const readToken = env.TREEHOLE_READ_TOKEN || process.env.TREEHOLE_READ_TOKEN;
	const backendUrl =
		env.TREEHOLE_BACKEND_URL ||
		process.env.TREEHOLE_BACKEND_URL ||
		"http://127.0.0.1:8787";
	const proxy = {
		target: backendUrl,
		changeOrigin: true,
		...(readToken
			? { headers: { Authorization: `Bearer ${readToken}` } }
			: {}),
	};

	return {
		plugins: [tailwindcss(), reactRouter(), tsconfigPaths()],
		server: {
			proxy: {
				"/api": proxy,
				"/files": proxy,
			},
		},
	};
});
