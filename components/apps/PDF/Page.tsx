import { useRef, useEffect, memo } from "react";
import { useProcesses } from "contexts/process";

type PageProps = {
  element: HTMLDivElement;
  id: string;
  page: number;
};

const VISIBILITY_THRESHOLDS = Array.from(
  { length: 11 },
  (_, index) => index / 20
);

const Page: FC<PageProps> = ({ element, id, page }) => {
  const containerRef = useRef<HTMLLIElement | null>(null);
  const {
    argument,
    processes: { [id]: process },
  } = useProcesses();
  const { componentWindow } = process || {};

  useEffect(() => {
    if (element) containerRef.current?.append(element);

    return () => element?.remove();
  }, [element]);

  useEffect(() => {
    const container = containerRef.current;
    // eslint-disable-next-line no-undef-init, unicorn/no-useless-undefined
    let observer: IntersectionObserver | undefined = undefined;

    if (
      container instanceof HTMLElement &&
      componentWindow instanceof HTMLElement
    ) {
      let wasCurrent = false;

      observer = new IntersectionObserver(
        (entries) =>
          entries.forEach(
            ({ intersectionRatio, intersectionRect, rootBounds }) => {
              // Zoomed in, half of a page can be taller than the whole window
              const isCurrent =
                intersectionRatio >= 0.5 ||
                (rootBounds !== null &&
                  intersectionRect.height > 0 &&
                  intersectionRect.height >= rootBounds.height / 2);

              if (isCurrent && !wasCurrent) argument(id, "page", page);

              wasCurrent = isCurrent;
            }
          ),
        { root: componentWindow, threshold: VISIBILITY_THRESHOLDS }
      );

      observer.observe(container);
    }

    return () => observer?.disconnect();
  }, [argument, componentWindow, id, page]);

  return <li ref={containerRef} />;
};

export default memo(Page);
