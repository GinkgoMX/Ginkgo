// Helpers for multi-line text typed into the CRM's text boxes.

// Non-empty lines, with Windows line endings and stray spaces cleaned up.
export function splitParagraphs(text) {
  return String(text || "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

// The opening paragraph: what a card or a hero shows. The full text is on the
// detail page, so nothing is lost — and nothing is cut mid-sentence either.
export function firstParagraph(text) {
  return splitParagraphs(text)[0] || "";
}

// Everything after the opening paragraph, line breaks kept.
export function remainingParagraphs(text) {
  return splitParagraphs(text).slice(1).join("\n");
}
