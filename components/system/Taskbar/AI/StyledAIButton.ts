import styled from "styled-components";
import focusRing from "styles/common/focusRing";

const StyledAIButton = styled.div`
  contain: strict;
  display: flex;
  height: 100%;
  place-content: center;
  place-items: center;
  position: absolute;
  right: 0;
  width: ${({ theme }) => theme.sizes.taskbar.ai.buttonWidth};

  ${focusRing}

  svg {
    height: 22px;
    width: 22px;
  }

  &:hover {
    background-color: ${({ theme }) => theme.colors.taskbar.hover};
  }

  &:active {
    background-color: ${({ theme }) => theme.colors.taskbar.foreground};
  }
`;

export default StyledAIButton;
