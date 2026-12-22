import { memo, useCallback } from "react";
import StyledSidebarButton from "components/system/StartMenu/Sidebar/StyledSidebarButton";
import { spotlightEffect } from "utils/spotlightEffect";
import { hasFinePointer } from "utils/functions";

type SidebarButton = {
  action?: () => void;
  active?: boolean;
  heading?: boolean;
  icon: React.JSX.Element;
  name: string;
  tooltip?: string;
};

export type SidebarButtons = SidebarButton[];

const SidebarButtonComponent: FC<SidebarButton> = ({
  action,
  active,
  heading,
  icon,
  name,
  tooltip,
}) => (
  <li>
    <StyledSidebarButton
      ref={useCallback((buttonRef: HTMLButtonElement | null) => {
        if (hasFinePointer()) spotlightEffect(buttonRef, true);
      }, [])}
      $active={active}
      aria-label={name}
      onClick={action}
      onKeyDown={(event) => {
        // the start menu starts a search with any typed character
        if (event.key === " ") event.stopPropagation();
      }}
      title={tooltip}
    >
      <figure>
        {icon}
        <figcaption>{heading ? <strong>{name}</strong> : name}</figcaption>
      </figure>
    </StyledSidebarButton>
  </li>
);

export default memo(SidebarButtonComponent);
