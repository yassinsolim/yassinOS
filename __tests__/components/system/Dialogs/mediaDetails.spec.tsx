/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
/* eslint-disable unicorn/consistent-function-scoping -- jest.mock factories can't use outer functions */
import { act, useState } from "react";
import { type Root, createRoot } from "react-dom/client";
import { type PropertiesMetaData } from "components/system/Dialogs/Properties";
import DetailsTab from "components/system/Dialogs/Properties/DetailsTab";

const mockReadFile = jest.fn();

jest.mock("components/system/Dialogs/Properties/Buttons", () => () => "");
jest.mock(
  "components/system/Dialogs/Properties/StyledDetailsTab",
  () => "section"
);
jest.mock("components/system/Dialogs/Properties/useExif", () => jest.fn());
jest.mock("contexts/fileSystem", () => ({
  useFileSystem: () => ({ readFile: mockReadFile }),
}));
jest.mock("utils/mediainfo", () => ({
  analyzeFileToObject: () =>
    Promise.resolve({
      track: [
        { "@type": "General", Format: "Matroska" },
        { "@type": "Audio", "@typeorder": "1", Language: "en" },
        { "@type": "Audio", "@typeorder": "2", Language: "fr" },
        { "@type": "Audio", "@typeorder": "3", Language: "de" },
      ],
    }),
}));

const container = document.createElement("div");
let root: Root;

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const Tab: FC = () => {
  const [metaData, setMetaData] = useState<PropertiesMetaData>({});

  return (
    <DetailsTab
      hasExif={false}
      id="Properties"
      metaData={metaData}
      setMetaData={setMetaData}
      url="/movie.mkv"
    />
  );
};

describe("details of a media file", () => {
  beforeEach(() => {
    root = createRoot(container);
  });

  afterEach(() => act(() => root.unmount()));

  test("list every audio track", async () => {
    mockReadFile.mockResolvedValue(Buffer.from("video"));

    await act(async () => root.render(<Tab />));

    expect(
      [...container.querySelectorAll("tbody .header")].map(
        ({ textContent }) => textContent
      )
    ).toStrictEqual(["General", "Audio", "Audio #2", "Audio #3"]);
    expect(container.textContent).toMatch(/en.*fr.*de/);
  });

  test("stop loading when the file can't be read", async () => {
    mockReadFile.mockRejectedValue(new Error("ENOENT"));

    await act(async () => root.render(<Tab />));

    expect(container.textContent).not.toContain("Loading");
  });
});
