import styled from "styled-components";

type StyledProfileProps = {
  $clickable?: boolean;
};

const StyledProfile = styled.figure<StyledProfileProps>`
  > div {
    cursor: ${({ $clickable }) => ($clickable ? "pointer" : "default")};
    position: relative;

    &:focus-visible {
      border-radius: 50%;
      outline: 2px solid #fff;
      outline-offset: 2px;
    }

    > img,
    > svg {
      cursor: inherit;
    }

    div.verified {
      cursor: inherit;

      svg {
        border: none;
        bottom: 2px;
        color: #000;
        cursor: inherit;
        fill: #000;
        height: 18px;
        left: -2px;
        max-width: 18px;
        min-height: auto;
        min-width: 18px;
        position: absolute;
        width: 18px;

        path {
          cursor: inherit;
        }
      }
    }
  }
`;

export default StyledProfile;
