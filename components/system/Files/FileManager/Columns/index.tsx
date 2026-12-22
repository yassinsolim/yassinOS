import { memo, useCallback, useRef } from "react";
import { useTheme } from "styled-components";
import dynamic from "next/dynamic";
import { sortFiles } from "components/system/Files/FileManager/functions";
import { type SortBy } from "components/system/Files/FileManager/useSortBy";
import StyledColumns from "components/system/Files/FileManager/Columns/StyledColumns";
import {
  DEFAULT_COLUMN_ORDER,
  type ColumnName,
  type Columns as ColumnsObject,
} from "components/system/Files/FileManager/Columns/constants";
import { useSession } from "contexts/session";
import { type Files } from "components/system/Files/FileManager/useFolder";

const Down = dynamic(() =>
  import("components/apps/FileExplorer/NavigationIcons").then((mod) => mod.Down)
);

type ColumnsProps = {
  columns: ColumnsObject;
  directory: string;
  files: Files;
  setColumns: React.Dispatch<React.SetStateAction<ColumnsObject | undefined>>;
};

const Columns: FC<ColumnsProps> = ({
  columns,
  directory,
  files,
  setColumns,
}) => {
  const { sizes } = useTheme();
  const resizingRef = useRef<{
    name: ColumnName;
    startWidth: number;
    startX: number;
  }>(undefined);
  const { setSortOrder, sortOrders } = useSession();
  const [, sortedBy = "name", ascending] = sortOrders[directory] ?? [];
  const onPointerDownCapture = useCallback(
    (name: ColumnName) => (event: React.PointerEvent<HTMLLIElement>) => {
      if (event.button !== 0) return;

      if ((event.target as HTMLElement).className === "resize") {
        resizingRef.current = {
          name,
          startWidth: columns[name].width,
          startX: event.clientX,
        };
        // Keep following the pointer once it leaves the header
        event.currentTarget.setPointerCapture(event.pointerId);
      } else {
        resizingRef.current = undefined;
      }
    },
    [columns]
  );
  const onPointerMoveCapture = useCallback(
    (event: React.PointerEvent<HTMLLIElement>) => {
      if (!resizingRef.current) return;

      const { name, startWidth, startX } = resizingRef.current;
      const width = Math.max(
        startWidth + event.clientX - startX,
        sizes.fileManager.columnMinWidth
      );

      setColumns(
        (currentColumns) =>
          currentColumns && {
            ...currentColumns,
            [name]: { ...currentColumns[name], width },
          }
      );
    },
    [setColumns, sizes.fileManager.columnMinWidth]
  );
  const onPointerCancelCapture = useCallback(() => {
    resizingRef.current = undefined;
  }, []);
  const onPointerUpCapture = useCallback(
    (name: string) => (event: React.PointerEvent<HTMLLIElement>) => {
      if (event.button !== 0) return;

      if (resizingRef.current) {
        resizingRef.current = undefined;
      } else {
        const sortBy = name as SortBy;

        setSortOrder(
          directory,
          Object.keys(sortFiles(directory, files, sortBy, !ascending)),
          sortBy,
          !ascending
        );
      }
    },
    [ascending, directory, files, setSortOrder]
  );

  return (
    <StyledColumns>
      <ol>
        {DEFAULT_COLUMN_ORDER.map((name) => (
          <li
            key={columns[name].name}
            onPointerCancelCapture={onPointerCancelCapture}
            onPointerDownCapture={onPointerDownCapture(name)}
            onPointerMoveCapture={onPointerMoveCapture}
            onPointerUpCapture={onPointerUpCapture(name)}
            style={{ width: `${columns[name].width}px` }}
          >
            {sortedBy === name && <Down flip={ascending} />}
            <div className="name">{columns[name].name}</div>
            <span className="resize" />
          </li>
        ))}
      </ol>
    </StyledColumns>
  );
};

export default memo(Columns);
