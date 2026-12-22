import { memo } from "react";
import AppsLoader from "components/system/Apps/AppsLoader";
import Desktop from "components/system/Desktop";
import Taskbar from "components/system/Taskbar";
import useEmbedBridge from "hooks/useEmbedBridge";
import useForegroundRecovery from "hooks/useForegroundRecovery";
import useGlobalErrorHandler from "hooks/useGlobalErrorHandler";
import useGlobalKeyboardShortcuts from "hooks/useGlobalKeyboardShortcuts";
import useIFrameFocuser from "hooks/useIFrameFocuser";
import useUrlLoader from "hooks/useUrlLoader";

// The hooks subscribe to process and session state. They live in a component
// that renders nothing so those changes do not re-render the whole desktop.
const ShellServices = (): undefined => {
  useIFrameFocuser();
  useUrlLoader();
  useGlobalKeyboardShortcuts();
  useGlobalErrorHandler();
  useEmbedBridge();
  useForegroundRecovery();
};

// ShellServices stays after Desktop so its effects still run after the desktop's
const Index = (): React.ReactElement => (
  <>
    <Desktop>
      <Taskbar />
      <AppsLoader />
    </Desktop>
    <ShellServices />
  </>
);

export default memo(Index);
