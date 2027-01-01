// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import DOMPurify from "dompurify";
import { useCallback, useEffect, useRef, useState } from "react";

export interface EmailImageActionPayload {
	url: string;
	filename: string;
}

interface EmailIframeProps {
	body: string;
	/** When true, iframe auto-sizes to content height instead of filling parent */
	autoSize?: boolean;
	/** Map an annex URL (absolute or root-relative) to the original filename. */
	imageFilenames?: Record<string, string>;
	/** Called when an inline image is clicked, zoomed or downloaded. */
	onImageAction?: (
		action: "preview" | "download",
		image: EmailImageActionPayload,
	) => void;
	/** Localized labels for the in-body image toolbar. */
	imageZoomLabel?: string;
	imageDownloadLabel?: string;
}

function isAllowedImageUrl(value: string): boolean {
	try {
		const url = new URL(value, window.location.href);
		if (url.protocol === "http:" || url.protocol === "https:") return true;
		return url.protocol === "data:" && /^data:image\//i.test(value);
	} catch {
		return false;
	}
}

function cleanImageFilename(value: unknown, url: string): string {
	const text = typeof value === "string" ? value.trim() : "";
	if (text) return text.slice(0, 255);
	try {
		const pathname = new URL(url, window.location.href).pathname;
		const name = decodeURIComponent(pathname.split("/").pop() || "");
		return (name || "image").slice(0, 255);
	} catch {
		return "image";
	}
}

/**
 * Renders email HTML inside a sandboxed iframe.
 *
 * Security model:
 * - DOMPurify sanitises the HTML before injection.
 * - The iframe sandbox does NOT include `allow-same-origin`, so even if
 *   DOMPurify has a bypass the attacker's code runs in an opaque origin
 *   with no access to the parent page's cookies, DOM, or API.
 * - Because the iframe is cross-origin we cannot read `contentDocument`
 *   for auto-sizing. Instead, the injected HTML includes a tiny inline
 *   script that posts its body height to the parent via `postMessage`.
 *   The `allow-scripts` flag is required for this, but scripts inside
 *   the opaque-origin sandbox cannot access anything useful.
 * - A strict CSP meta tag blocks external resource loads inside the
 *   iframe as a defense-in-depth layer.
 * - Inline images post their click/zoom/download actions to the parent.
 */
export default function EmailIframe({
	body,
	autoSize,
	imageFilenames,
	onImageAction,
	imageZoomLabel,
	imageDownloadLabel,
}: EmailIframeProps) {
	const iframeRef = useRef<HTMLIFrameElement>(null);
	const [height, setHeight] = useState(autoSize ? 100 : 0);
	const onImageActionRef = useRef(onImageAction);
	const imageActionsEnabled = Boolean(onImageAction);

	useEffect(() => {
		onImageActionRef.current = onImageAction;
	}, [onImageAction]);

	// Listen for height reports from the sandboxed iframe
	const handleMessage = useCallback(
		(event: MessageEvent) => {
			// Only accept messages from our own iframe
			if (event.source !== iframeRef.current?.contentWindow) return;
			const data = event.data;
			if (!data || typeof data !== "object") return;

			if (data.__treeholeEmailImage === true) {
				if (typeof data.src !== "string" || !isAllowedImageUrl(data.src)) {
					return;
				}
				const action = data.action === "download" ? "download" : "preview";
				onImageActionRef.current?.(action, {
					url: data.src,
					filename: cleanImageFilename(data.filename, data.src),
				});
				return;
			}

			if (
				autoSize &&
				data.__emailIframeHeight &&
				typeof data.height === "number" &&
				data.height > 0
			) {
				setHeight(event.data.height);
			}
		},
		[autoSize],
	);

	useEffect(() => {
		window.addEventListener("message", handleMessage);
		return () => window.removeEventListener("message", handleMessage);
	}, [handleMessage]);

	useEffect(() => {
		const iframe = iframeRef.current;
		if (!iframe || !body) return;

		const cleanBody = DOMPurify.sanitize(body, {
			USE_PROFILES: { html: true },
			FORBID_TAGS: ["style"],
			ADD_ATTR: ["target"],
			FORCE_BODY: true,
		});

		// Attach original attachment filenames to <img> tags before the body is
		// written into the iframe. DOMPurify has already run, and the attribute
		// is serialized through the DOM so untrusted names cannot break out.
		const filenameByUrl = new Map<string, string>();
		const filenameByPath = new Map<string, string>();
		for (const [key, value] of Object.entries(imageFilenames ?? {})) {
			if (typeof value !== "string" || !value.trim()) continue;
			const filename = value.slice(0, 255);
			filenameByUrl.set(key, filename);
			try {
				const resolved = new URL(key, window.location.href);
				filenameByUrl.set(resolved.href, filename);
				filenameByPath.set(resolved.pathname, filename);
			} catch {
				// Keep the raw key only.
			}
		}

		const template = document.createElement("template");
		template.innerHTML = cleanBody;
		for (const image of template.content.querySelectorAll("img")) {
			const src = image.getAttribute("src") || "";
			let filename = filenameByUrl.get(src) || "";
			if (!filename && src) {
				try {
					const resolved = new URL(src, window.location.href);
					filename =
						filenameByUrl.get(resolved.href) ||
						filenameByPath.get(resolved.pathname) ||
						"";
				} catch {
					// Fall through to alt text.
				}
			}
			if (!filename) filename = image.getAttribute("alt") || "";
			if (filename) {
				image.setAttribute("data-treehole-filename", filename.slice(0, 255));
			}
		}
		const preparedBody = template.innerHTML;

		const padding = autoSize ? "0" : "24px";

		// Height-reporting script: sends body.scrollHeight to the parent.
		// Runs inside the opaque-origin sandbox so it has zero access to
		// the parent page — it can only postMessage.
		const heightScript = autoSize
			? `<script>
				function reportHeight() {
					var h = document.body.scrollHeight;
					if (h > 0) parent.postMessage({ __emailIframeHeight: true, height: h }, "*");
				}
				reportHeight();
				setTimeout(reportHeight, 50);
				setTimeout(reportHeight, 150);
				setTimeout(reportHeight, 400);
			<\/script>`
			: "";

		const imageJson = JSON.stringify({
			zoom: imageZoomLabel || "View image",
			download: imageDownloadLabel || "Download image",
		}).replace(/</g, "\\u003c");

		const imageInteractionScript = imageActionsEnabled
			? `<script>
				(function () {
					var labels = ${imageJson};
					var toolbar = document.createElement("div");
					toolbar.className = "treehole-image-toolbar";
					toolbar.setAttribute("role", "toolbar");
					toolbar.innerHTML =
						'<button type="button" data-treehole-image-action="preview"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"></circle><path d="m17 17 4 4"></path><path d="M11 8v6M8 11h6"></path></svg></button>' +
						'<button type="button" data-treehole-image-action="download"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"></path><path d="m7 10 5 5 5-5"></path><path d="M5 21h14"></path></svg></button>';
					var zoomButton = toolbar.querySelector('button[data-treehole-image-action="preview"]');
					var downloadButton = toolbar.querySelector('button[data-treehole-image-action="download"]');
					zoomButton.title = labels.zoom;
					zoomButton.setAttribute("aria-label", labels.zoom);
					downloadButton.title = labels.download;
					downloadButton.setAttribute("aria-label", labels.download);
					document.body.appendChild(toolbar);

					var active = null;
					var hideTimer = 0;

					function filenameOf(img) {
						return img.getAttribute("data-treehole-filename") || img.getAttribute("alt") || "";
					}

					function send(action, img) {
						var src = img.currentSrc || img.src;
						if (!src) return;
						parent.postMessage(
							{ __treeholeEmailImage: true, action: action, src: src, filename: filenameOf(img) },
							"*",
						);
					}

					function usableImage(target) {
						var img = target && target.closest ? target.closest("img") : null;
						if (!img) return null;
						if (img.naturalWidth < 24 || img.naturalHeight < 24) return null;
						return img;
					}

					function position(img) {
						var rect = img.getBoundingClientRect();
						var gap = 4;
						var viewportWidth = window.innerWidth || document.documentElement.clientWidth;
						var left = Math.max(gap, Math.min(viewportWidth - toolbar.offsetWidth - gap, rect.right - toolbar.offsetWidth - gap));
						toolbar.style.top = Math.max(gap, rect.top + gap) + "px";
						toolbar.style.left = left + "px";
					}

					function show(img) {
						clearTimeout(hideTimer);
						active = img;
						toolbar.style.display = "flex";
						position(img);
					}

					function hide() {
						clearTimeout(hideTimer);
						toolbar.style.display = "none";
						active = null;
					}

					function scheduleHide() {
						clearTimeout(hideTimer);
						hideTimer = setTimeout(hide, 180);
					}

					document.addEventListener("mouseover", function (event) {
						var img = usableImage(event.target);
						if (img) show(img);
					});
					document.addEventListener("mouseout", function (event) {
						var img = usableImage(event.target);
						if (img && img === active) scheduleHide();
					});
					toolbar.addEventListener("mouseenter", function () {
						clearTimeout(hideTimer);
					});
					toolbar.addEventListener("mouseleave", scheduleHide);
					toolbar.addEventListener("click", function (event) {
						var button = event.target && event.target.closest
							? event.target.closest("button[data-treehole-image-action]")
							: null;
						if (!button || !active) return;
						event.preventDefault();
						event.stopPropagation();
						send(button.getAttribute("data-treehole-image-action"), active);
					});
					function keyIsActivation(event) {
						return event.key === "Enter" || event.key === " " || event.key === "Spacebar";
					}
					function enhanceImages() {
						var images = document.querySelectorAll("img");
						for (var i = 0; i < images.length; i++) {
							var img = images[i];
							if (img.closest("a") || img.classList.contains("treehole-email-image")) continue;
							if (!img.complete || img.naturalWidth < 24 || img.naturalHeight < 24) continue;
							img.classList.add("treehole-email-image");
							img.setAttribute("role", "button");
							img.setAttribute("tabindex", "0");
							if (!img.getAttribute("aria-label")) {
								img.setAttribute("aria-label", filenameOf(img) || labels.zoom);
							}
							img.addEventListener("keydown", function (event) {
								if (!keyIsActivation(event)) return;
								event.preventDefault();
								send("preview", img);
							});
						}
					}
					enhanceImages();
					window.addEventListener("load", enhanceImages);
					document.addEventListener(
						"click",
						function (event) {
							if (event.target && event.target.closest && event.target.closest(".treehole-image-toolbar")) return;
							var img = usableImage(event.target);
							if (!img || img.closest("a")) return;
							event.preventDefault();
							event.stopPropagation();
							send("preview", img);
						},
						true,
					);
					window.addEventListener("scroll", hide, true);
					window.addEventListener("resize", hide);
				})();
			<\/script>`
			: "";

		const srcdoc = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data: cid: http: https:; script-src 'unsafe-inline';">
<style>
* { box-sizing: border-box; }
html {
	background: #ffffff;
	color-scheme: light;
}
body {
	font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
	font-size: 14px;
	line-height: 1.6;
	color: #1a1a1a;
	background: #ffffff;
	padding: ${padding};
	margin: 0;
	word-wrap: break-word;
	overflow-wrap: break-word;
	${autoSize ? "overflow: hidden;" : ""}
}
[style*="position: fixed"], [style*="position:fixed"], [style*="position: absolute"], [style*="position:absolute"] {
	position: relative !important;
}
a { color: #2563eb; }
img { max-width: 100%; height: auto; }
img.treehole-email-image { cursor: zoom-in; }
img.treehole-email-image:focus-visible {
	outline: 2px solid #2563eb;
	outline-offset: 2px;
}
blockquote {
	border-left: 3px solid #d1d5db;
	padding-left: 1em;
	margin-left: 0;
	color: #6b7280;
}
pre {
	background: #f3f4f6;
	padding: 12px;
	border-radius: 6px;
	overflow-x: auto;
	font-size: 13px;
}
table { border-collapse: collapse; max-width: 100%; }
td, th { padding: 4px 8px; }
p { margin: 4px 0; }
h1, h2, h3 { margin: 8px 0 4px; }
ul, ol { padding-left: 20px; margin: 4px 0; }
.treehole-image-toolbar {
	position: fixed;
	z-index: 2147483647;
	display: none;
	align-items: center;
	gap: 4px;
	padding: 4px;
	border-radius: 8px;
	background: rgba(17, 24, 39, 0.84);
	box-shadow: 0 4px 12px rgba(0, 0, 0, 0.25);
}
.treehole-image-toolbar button {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 28px;
	height: 28px;
	padding: 0;
	border: 0;
	border-radius: 6px;
	background: transparent;
	color: #ffffff;
	cursor: pointer;
}
.treehole-image-toolbar button:hover {
	background: rgba(255, 255, 255, 0.18);
}
.treehole-image-toolbar svg {
	display: block;
	width: 16px;
	height: 16px;
}
</style>
</head>
<body>${preparedBody}${heightScript}${imageInteractionScript}</body>
</html>`;

		// Use srcdoc so the iframe is truly sandboxed (no same-origin access).
		// We can't use doc.write() because that requires allow-same-origin.
		//
		// Navigate to about:blank first, then write srcdoc after the load/frame
		// settles. Without this, Chromium can load the first srcdoc while the
		// flex parent still measures 0 px high, leaving the email document with
		// a zero-sized body even after the iframe grows (blank reading pane).
		let cancelled = false;
		const handleLoad = () => {
			if (cancelled) return;
			requestAnimationFrame(() => {
				if (!cancelled) iframe.srcdoc = srcdoc;
			});
		};
		iframe.addEventListener("load", handleLoad, { once: true });
		iframe.src = "about:blank";
		return () => {
			cancelled = true;
			iframe.removeEventListener("load", handleLoad);
		};
	}, [
		body,
		autoSize,
		imageFilenames,
		imageZoomLabel,
		imageDownloadLabel,
		imageActionsEnabled,
	]);

	return (
		<iframe
			ref={iframeRef}
			className="block w-full border-0"
			style={autoSize ? { height: `${height}px` } : { height: "100%" }}
			sandbox="allow-scripts allow-popups allow-top-navigation-by-user-activation"
			title="Email content"
		/>
	);
}
