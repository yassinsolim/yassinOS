import { type Position } from "react-rnd";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import MenuItemEntry from "components/system/Menu/MenuItemEntry";
import StyledMenu from "components/system/Menu/StyledMenu";
import menuTransition from "components/system/Menu/menuTransition";
import { useMenu } from "contexts/menu/index";
import { type MenuState } from "contexts/menu/useMenuContextState";
import {
  FOCUSABLE_ELEMENT,
  ONE_TIME_PASSIVE_EVENT,
  PREVENT_SCROLL,
  TASKBAR_HEIGHT,
} from "utils/constants";
import { haltEvent, viewHeight, viewWidth } from "utils/functions";

type MenuProps = {
  restoreFocus?: () => void;
  subMenu?: MenuState;
};

const MENU_ITEMS_SELECTOR =
  ":scope > ol > li:not(.disabled) > [role^='menuitem']";

const getNextItemIndex = (
  key: string,
  currentIndex: number,
  itemCount: number
): number | undefined => {
  switch (key) {
    case "ArrowDown":
      return (currentIndex + 1) % itemCount;
    case "ArrowUp":
      return currentIndex > 0 ? currentIndex - 1 : itemCount - 1;
    case "Home":
      return 0;
    case "End":
      return itemCount - 1;
    default:
      return undefined;
  }
};

export const getMenuItems = (menu?: Element | null): HTMLElement[] => [
  ...(menu?.querySelectorAll<HTMLElement>(MENU_ITEMS_SELECTOR) || []),
];

export const topLeftPosition = (): Position => ({
  x: 0,
  y: 0,
});

const Menu: FC<MenuProps> = ({ restoreFocus, subMenu }) => {
  const { menu: baseMenu = {}, setMenu } = useMenu();
  const {
    items,
    staticX = 0,
    staticY = 0,
    x = 0,
    y = 0,
  } = subMenu || baseMenu || {};
  const [offset, setOffset] = useState<Position>(topLeftPosition);
  const menuRef = useRef<HTMLElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | undefined>(undefined);
  const focusPreviousElement = useCallback(() => {
    previousFocusRef.current?.focus(PREVENT_SCROLL);
    previousFocusRef.current = undefined;
  }, []);
  const resetMenu = useCallback(
    ({ relatedTarget }: Partial<React.FocusEvent | React.MouseEvent> = {}) => {
      if (
        !(relatedTarget instanceof HTMLElement) ||
        !menuRef.current?.contains(relatedTarget)
      ) {
        setMenu(Object.create(null) as MenuState);
      }
    },
    [setMenu]
  );
  const isSubMenu = Boolean(subMenu);
  const offsetCalculated = useRef<Partial<DOMRect>>({});
  const calculateOffset = useCallback(() => {
    if (
      !menuRef.current ||
      (offsetCalculated.current.x === x && offsetCalculated.current.y === y)
    ) {
      return;
    }

    offsetCalculated.current = { x, y };

    const {
      height = 0,
      width = 0,
      x: menuX = 0,
      y: menuY = 0,
    } = menuRef.current?.getBoundingClientRect() || {};
    const [vh, vw] = [viewHeight(), viewWidth()];
    const newOffset = { x: 0, y: 0 };

    if (!staticX) {
      const subMenuOffscreenX = Boolean(subMenu) && menuX + width > vw;

      newOffset.x =
        Math.round(Math.max(0, x + width - vw)) +
        (subMenuOffscreenX ? Math.round(width + (subMenu?.x || 0)) : 0);

      const adjustedOffsetX =
        subMenuOffscreenX && menuX - newOffset.x < 0
          ? newOffset.x - (newOffset.x - menuX)
          : 0;

      if (adjustedOffsetX > 0) newOffset.x = adjustedOffsetX;
    }

    if (!staticY) {
      const adjustedHeight = vh - TASKBAR_HEIGHT;
      const bottomOffset = y + height > adjustedHeight ? adjustedHeight - y : 0;
      const topAdjustedBottomOffset =
        bottomOffset + height > adjustedHeight ? 0 : bottomOffset;
      const subMenuOffscreenY =
        Boolean(subMenu) && menuY + height > adjustedHeight;

      newOffset.y =
        Math.round(
          Math.max(0, y + height - (adjustedHeight - topAdjustedBottomOffset))
        ) + (subMenuOffscreenY ? Math.round(height + (subMenu?.y || 0)) : 0);
    }

    setOffset(newOffset);
  }, [staticX, staticY, subMenu, x, y]);
  const menuCallbackRef = useCallback(
    (ref: HTMLElement) => {
      menuRef.current = ref;
      calculateOffset();
    },
    [calculateOffset]
  );

  useEffect(() => {
    if ((subMenu || baseMenu)?.items && (x || y)) calculateOffset();
  }, [baseMenu, calculateOffset, subMenu, x, y]);

  useEffect(() => {
    if (items && !subMenu) {
      const focusedElement = document.activeElement;

      if (
        focusedElement instanceof HTMLElement &&
        focusedElement !== document.body
      ) {
        if (!menuRef.current?.contains(focusedElement)) {
          previousFocusRef.current = focusedElement;
        }

        const options: AddEventListenerOptions = {
          capture: true,
          ...ONE_TIME_PASSIVE_EVENT,
        };

        const menuUnfocused = ({
          relatedTarget,
          type,
        }: FocusEvent | MouseEvent): void => {
          if (
            !(relatedTarget instanceof HTMLElement) ||
            !menuRef.current?.contains(relatedTarget)
          ) {
            resetMenu();
          }

          focusedElement.removeEventListener(
            type === "click" ? "blur" : "click",
            menuUnfocused,
            { capture: true }
          );
        };

        focusedElement.addEventListener("click", menuUnfocused, options);
        focusedElement.addEventListener("blur", menuUnfocused, options);
      } else {
        previousFocusRef.current = undefined;
        menuRef.current?.focus(PREVENT_SCROLL);
      }
    }
  }, [items, resetMenu, subMenu]);

  useEffect(() => {
    if (!items) offsetCalculated.current = {};
    // eslint-disable-next-line react-hooks-addons/no-unused-deps
  }, [items, offset.x, offset.y, subMenu]);

  useEffect(() => {
    const resetOnEscape = ({ key }: KeyboardEvent): void => {
      if (key === "Escape") {
        if (menuRef.current?.contains(document.activeElement)) {
          focusPreviousElement();
        }

        resetMenu();
      }
    };

    if (items) {
      window.addEventListener("keydown", resetOnEscape, { passive: true });
    }

    return () => window.removeEventListener("keydown", resetOnEscape);
  }, [focusPreviousElement, items, resetMenu]);

  useEffect(() => {
    // capture, as focus stays outside of the menu until an arrow key is used
    const moveFocus = (event: KeyboardEvent): void => {
      const { activeElement } = document;
      const openMenu =
        (menuRef.current?.contains(activeElement) &&
          activeElement?.closest("[role=menu]")) ||
        menuRef.current;
      const menuItems = getMenuItems(openMenu);
      const nextItemIndex = getNextItemIndex(
        event.key,
        menuItems.indexOf(activeElement as HTMLElement),
        menuItems.length
      );

      if (nextItemIndex !== undefined) {
        haltEvent(event);
        menuItems[nextItemIndex]?.focus(PREVENT_SCROLL);
      }
    };
    const captureOptions = { capture: true };

    if (items && !subMenu) {
      window.addEventListener("keydown", moveFocus, captureOptions);
    }

    return () =>
      window.removeEventListener("keydown", moveFocus, captureOptions);
  }, [items, subMenu]);

  return items ? (
    <StyledMenu
      ref={menuCallbackRef}
      $isSubMenu={isSubMenu}
      $x={staticX || x - offset.x}
      $y={staticY || y - offset.y}
      // capture on the base menu also covers its sub menus
      onBlurCapture={isSubMenu ? undefined : resetMenu}
      onContextMenu={haltEvent}
      role="menu"
      {...menuTransition}
      {...FOCUSABLE_ELEMENT}
    >
      <ol role="none">
        {items.map((item, index) => (
          <MenuItemEntry
            // eslint-disable-next-line react/no-array-index-key
            key={`${item.label || "item"}-${index}`}
            isSubMenu={isSubMenu}
            resetMenu={resetMenu}
            restoreFocus={restoreFocus || focusPreviousElement}
            {...item}
          />
        ))}
      </ol>
    </StyledMenu>
  ) : // eslint-disable-next-line unicorn/no-null
  null;
};

export default memo(Menu);
