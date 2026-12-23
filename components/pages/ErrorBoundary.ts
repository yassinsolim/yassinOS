import { Component, createElement } from "react";
import ComponentError from "components/system/Apps/ComponentError";
import { isDev } from "utils/functions";

const RELOAD_KEY = "errorReloadedAt";
const RELOAD_GAP_MS = 60_000;

type ErrorBoundaryProps = {
  FallbackRender?: React.ReactNode;
};

type ErrorBoundaryState = {
  hasError: boolean;
};

// A crash that comes back after a reload would otherwise reload forever
const canReload = (): boolean => {
  try {
    const now = Date.now();

    if (now - Number(sessionStorage.getItem(RELOAD_KEY)) < RELOAD_GAP_MS) {
      return false;
    }

    sessionStorage.setItem(RELOAD_KEY, now.toString());

    return true;
  } catch {
    return false;
  }
};

export class ErrorBoundary extends Component<
  React.PropsWithChildren<ErrorBoundaryProps>,
  ErrorBoundaryState
> {
  public constructor(props: React.PropsWithChildren<ErrorBoundaryProps>) {
    super(props);
    this.state = { hasError: false };
  }

  public override shouldComponentUpdate(): boolean {
    return false;
  }

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public override componentDidCatch(): void {
    const { FallbackRender } = this.props;

    if (!FallbackRender && !isDev() && canReload()) window.location.reload();
  }

  public override render(): React.ReactNode {
    const {
      props: { children, FallbackRender },
      state: { hasError },
    } = this;

    if (!hasError) return children;

    return FallbackRender ?? createElement(ComponentError);
  }
}
