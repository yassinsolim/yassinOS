// window.open returns null whenever noopener is asked for, so a blocked tab and
// an open one look the same. Open it first, then cut the opener and referrer.
export const openLabTab = (href: string): boolean => {
  const tab = window.open("", "_blank");

  if (!tab) return false;

  // eslint-disable-next-line unicorn/no-null -- only null drops the opener
  tab.opener = null;

  const link = tab.document.createElement("a");

  link.href = href;
  link.rel = "noreferrer";
  tab.document.body.append(link);
  link.click();

  return true;
};
