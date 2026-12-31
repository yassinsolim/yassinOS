import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import PageError from "pages/_error";

describe("error page", () => {
  it("shows a status code only when there is one", () => {
    expect(
      renderToStaticMarkup(createElement(PageError, { statusCode: 500 }))
    ).toBe("Error status code: 500");

    const crashed = renderToStaticMarkup(createElement(PageError));

    expect(crashed).not.toContain("status code");
    expect(crashed).toContain("Reload</button>");
  });
});
