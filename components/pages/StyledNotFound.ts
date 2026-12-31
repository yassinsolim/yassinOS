import styled from "styled-components";

// GlobalStyle paints the page with the desktop's background, sets no text
// colour and shrinks the fixed body to its content
const StyledNotFound = styled.main`
  align-items: center;
  color: ${({ theme }) => theme.colors.text};
  display: flex;
  flex-direction: column;
  gap: 12px;
  justify-content: center;
  min-height: 70vh;
  padding: 32px;
  text-align: center;
  width: 100vw;

  h1 {
    font-size: 28px;
  }

  a {
    border: 1px solid currentColor;
    border-radius: 8px;
    color: inherit;
    cursor: pointer;
    padding: 10px 14px;
    text-decoration: none;

    &:focus-visible {
      outline: 2px solid ${({ theme }) => theme.colors.highlight};
      outline-offset: 2px;
    }
  }
`;

export default StyledNotFound;
