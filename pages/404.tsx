import Link from "next/link";
import Head from "next/head";
import { memo } from "react";
import StyledNotFound from "components/pages/StyledNotFound";

const NotFound = (): React.ReactElement => (
  <>
    <Head>
      <title>Page Not Found</title>
    </Head>
    <StyledNotFound>
      <h1>404 – Page Not Found</h1>
      <p>The page you are looking for doesn&apos;t exist or was moved.</p>
      <Link href="/">Return to desktop</Link>
    </StyledNotFound>
  </>
);

export default memo(NotFound);
