import styled from "styled-components";

const StyledStatusBar = styled.footer`
  background-color: rgb(25 25 25);
  border-top: 1px solid rgb(19 19 19);
  bottom: 0;
  color: rgb(145 140 143);
  display: flex;
  font-size: 16px;
  height: 30px;
  place-content: space-between;
  position: fixed;
  width: 100%;
  z-index: 1;

  ol.status {
    display: flex;
    place-content: flex-end;
    place-items: center;

    &:first-of-type {
      padding-left: 8px;
    }

    &:last-of-type {
      padding-right: 8px;
    }

    li {
      margin: 0 4px;
      padding: 4px 8px;
      white-space: nowrap;

      button {
        color: inherit;
        font-size: inherit;
        padding: 4px 8px;

        &:focus-visible {
          outline: 2px solid ${({ theme }) => theme.colors.highlight};
          outline-offset: -2px;
        }

        &.pretty {
          position: relative;
          top: -2px;
        }

        svg {
          fill: currentColor;
          height: 16px;
          width: 16px;
        }
      }

      &:hover {
        background-color: rgb(37 37 37);
      }

      &:active {
        background-color: rgb(34 34 34);
      }

      &.clickable {
        padding: 0;
      }

      &.save {
        svg {
          margin-top: 4px;
        }
      }
    }
  }
`;

export default StyledStatusBar;
