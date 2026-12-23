import styled from "styled-components";

const StyledProfile = styled.figure`
  > button,
  > div {
    position: relative;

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

  > button {
    background: none;
    color: inherit;
    cursor: pointer;
    font: inherit;

    &:focus-visible {
      border-radius: 50%;
      outline: 2px solid #fff;
      outline-offset: 2px;
    }
  }

  > div {
    cursor: default;
  }
`;

export default StyledProfile;
