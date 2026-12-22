import { type MarkedToken } from "components/system/Taskbar/AI/types";

// Tags without attributes that can't run anything. DeepSeek wraps its
// reasoning in <think>, which the chat styles and collapses.
const UNSAFE_TAG_START = /<(?!\/?(?:br|em|strong|su[bp]|think|[biu])\s*\/?>)/gi;
const SAFE_URL = /^(?:https?:\/\/|mailto:)/i;

const makeTokenSafe = (token: MarkedToken): void => {
  const { href = "", text, type } = token;

  if (type === "html") {
    Object.assign(token, { text: text.replace(UNSAFE_TAG_START, "&lt;") });
  } else if (type === "text") {
    // Marked keeps text after an opening <code>, <kbd>, <pre>… unescaped
    Object.assign(token, { text: text.replaceAll("<", "&lt;") });
  } else if ((type === "link" || type === "image") && !SAFE_URL.test(href)) {
    Object.assign(token, { type: "text" });
  }
};

// The chat renders this as HTML and DOMPurify needs a DOM, which a worker
// doesn't have, so unsafe HTML and URLs are removed from Marked's tokens.
export const renderSafeMarkdown = (markdown: string): string =>
  globalThis.marked.parse(markdown, { walkTokens: makeTokenSafe });
