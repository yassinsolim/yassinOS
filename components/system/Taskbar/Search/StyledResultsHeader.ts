import styled from "styled-components";

const StyledResultsHeader = styled.figcaption`
  font-size: 13px;
  font-weight: 600;
  user-select: none;

  button,
  span {
    display: block;
    padding: 7px 0 8px 12px;
  }

  button {
    background-color: transparent;
    color: inherit;
    font: inherit;
    text-align: left;
    width: 100%;

    &:hover {
      background-color: rgb(60 60 60 / 95%);
    }

    &:focus-visible {
      outline: 1px solid #fff;
      outline-offset: -1px;
    }
  }
`;

export default StyledResultsHeader;
