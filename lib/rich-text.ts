import "server-only"

import sanitizeHtml from "sanitize-html"

export function sanitizeRichText(value: unknown) {
  if (typeof value !== "string") return ""
  return sanitizeHtml(value, {
    allowedTags: [
      "p", "br", "strong", "em", "b", "i", "u", "ul", "ol", "li",
      "h2", "h3", "h4", "blockquote", "pre", "code", "a", "img",
      "figure", "figcaption", "hr", "table", "thead", "tbody", "tr", "th", "td",
    ],
    allowedAttributes: {
      a: ["href", "name", "target", "rel"],
      img: ["src", "alt", "width", "height", "loading"],
      th: ["colspan", "rowspan"],
      td: ["colspan", "rowspan"],
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: { img: ["https"] },
    transformTags: {
      a: (_tagName, attributes) => ({
        tagName: "a",
        attribs: { ...attributes, target: "_blank", rel: "nofollow noopener noreferrer" },
      }),
    },
  })
}
