import { type ErrorProps } from "next/error";
import { memo } from "react";

// A crash in the browser renders this page without a status code
const PageError = ({ statusCode }: Partial<ErrorProps>): React.ReactElement =>
  statusCode ? (
    <>Error status code: {statusCode}</>
  ) : (
    <>
      Something went wrong.{" "}
      <button onClick={() => window.location.reload()} type="button">
        Reload
      </button>
    </>
  );

export default memo(PageError);
