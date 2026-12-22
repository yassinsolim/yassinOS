import { css } from "styled-components";

// inset, so containers that clip their overflow can't hide it
const focusRing = css`
  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.highlight};
    outline-offset: -2px;
  }
`;

export default focusRing;
