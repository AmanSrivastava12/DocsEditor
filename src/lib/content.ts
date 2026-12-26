import sanitizeHtml from "sanitize-html";
import { AppError } from "./errors";

export const MAX_CONTENT_LENGTH = 1_000_000;

/**
 * Reduces any HTML to what the editor can represent. Every write goes through here,
 * because one user's stored content is rendered in another user's browser.
 */
export function cleanContent(html: string): string {
  if (html.length > MAX_CONTENT_LENGTH) {
    throw new AppError(413, "This document is too large to save (limit: 1 million characters).");
  }
  return sanitizeHtml(html, {
    allowedTags: [
      "p", "br", "hr", "h1", "h2", "h3", "strong", "em", "u", "s",
      "code", "pre", "blockquote", "ul", "ol", "li", "a",
    ],
    allowedAttributes: { a: ["href", "target", "rel"], ol: ["start"] },
    allowedSchemes: ["http", "https", "mailto"],
    transformTags: {
      b: "strong",
      i: "em",
      del: "s",
      h4: "h3",
      h5: "h3",
      h6: "h3",
      // Tables are unsupported; one paragraph per cell keeps their text readable.
      td: "p",
      th: "p",
      a: sanitizeHtml.simpleTransform("a", { target: "_blank", rel: "noopener noreferrer nofollow" }),
    },
  });
}

export function cleanTitle(title: string): string {
  return title.replace(/\s+/g, " ").trim().slice(0, 200) || "Untitled document";
}
