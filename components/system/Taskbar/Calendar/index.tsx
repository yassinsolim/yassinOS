import { useTheme } from "styled-components";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Down, Up } from "components/system/Taskbar/Calendar/Icons";
import StyledCalendar from "components/system/Taskbar/Calendar/StyledCalendar";
import {
  CELEBRATIONS,
  type Calendar as ICalendar,
  celebrate,
  createCalendar,
} from "components/system/Taskbar/Calendar/functions";
import useTaskbarItemTransition from "components/system/Taskbar/useTaskbarItemTransition";
import Button from "styles/common/Button";
import { FOCUSABLE_ELEMENT, PREVENT_SCROLL } from "utils/constants";
import { haltEvent, hasFinePointer, label } from "utils/functions";
import { spotlightEffect } from "utils/spotlightEffect";

const DAY_NAMES = [
  ["Su", "Sunday"],
  ["Mo", "Monday"],
  ["Tu", "Tuesday"],
  ["We", "Wednesday"],
  ["Th", "Thursday"],
  ["Fr", "Friday"],
  ["Sa", "Saturday"],
];

const getClockElement = (): HTMLElement | null =>
  document.querySelector<HTMLElement>("main>nav [role=timer]");

type CalendarProps = {
  toggleCalendar: (showCalendar?: boolean) => void;
};

const Calendar: FC<CalendarProps> = ({ toggleCalendar }) => {
  const [date, setDate] = useState(() => new Date());
  const [calendar, setCalendar] = useState<ICalendar>(() =>
    createCalendar(date)
  );
  const today = useMemo(() => new Date(), []);
  const isCurrentDate = useMemo(
    () =>
      date.getMonth() === today.getMonth() &&
      date.getFullYear() === today.getFullYear(),
    [date, today]
  );
  const changeMonth = useCallback(
    (direction: number): void => {
      const newDate = new Date(date);
      const newMonth = newDate.getMonth() + direction;

      newDate.setDate(1);
      newDate.setMonth(newMonth);

      const isCurrentMonth =
        (newMonth === 12 ? 0 : newMonth === -1 ? 11 : newMonth) ===
        today.getMonth();

      if (isCurrentMonth) newDate.setDate(today.getDate());

      setDate(newDate);
      setCalendar(createCalendar(newDate));
    },
    [date, today]
  );
  const calendarRef = useRef<HTMLElement>(null);
  const {
    sizes: {
      calendar: { maxHeight },
    },
  } = useTheme();
  const calendarTransition = useTaskbarItemTransition(maxHeight, false);
  const finePointer = useMemo(() => hasFinePointer(), []);
  const closeOnBlur = useCallback(
    ({ relatedTarget }: React.FocusEvent) => {
      if (
        !calendarRef.current?.contains(relatedTarget) &&
        !(relatedTarget && getClockElement()?.contains(relatedTarget))
      ) {
        toggleCalendar(false);
      }
    },
    [toggleCalendar]
  );
  const closeOnEscape = useCallback(
    (event: React.KeyboardEvent) => {
      if (event.key === "Escape") {
        // prevented, so an embedding page isn't told that Escape went unused
        event.preventDefault();
        getClockElement()?.focus(PREVENT_SCROLL);
        toggleCalendar(false);
      }
    },
    [toggleCalendar]
  );

  useEffect(() => calendarRef.current?.focus(PREVENT_SCROLL), []);

  return (
    calendar && (
      <StyledCalendar
        ref={calendarRef}
        aria-label="Calendar"
        onBlur={closeOnBlur}
        onContextMenu={haltEvent}
        onKeyDown={closeOnEscape}
        {...calendarTransition}
        {...FOCUSABLE_ELEMENT}
      >
        <table>
          <thead>
            <tr>
              <td colSpan={DAY_NAMES.length}>
                <div>
                  <header aria-live="polite">
                    {`${date.toLocaleString("default", {
                      month: "long",
                    })}, ${date.getFullYear()}`}
                  </header>
                  <nav>
                    <Button
                      onClick={() => changeMonth(-1)}
                      {...label("Previous month")}
                    >
                      <Up />
                    </Button>
                    <Button
                      onClick={() => changeMonth(1)}
                      {...label("Next month")}
                    >
                      <Down />
                    </Button>
                  </nav>
                </div>
              </td>
            </tr>
            <tr>
              {DAY_NAMES.map(([shortName, fullName]) => (
                <th key={shortName} aria-label={fullName} scope="col">
                  {shortName}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className={isCurrentDate ? "curr" : undefined}>
            {calendar?.map((week) => (
              <tr key={week.toString()}>
                {week.map(([day, type]) => (
                  <td
                    key={`${day}${type}`}
                    ref={(tdRef: HTMLTableCellElement) => {
                      if (finePointer && type !== "today") {
                        spotlightEffect(tdRef, true, 2, true);
                      }
                    }}
                    aria-current={
                      isCurrentDate && type === "today" ? "date" : undefined
                    }
                    className={type}
                    onClick={(event) => {
                      if (CELEBRATIONS[date.getMonth() + 1]?.[day]) {
                        celebrate(event.clientX + 23, event.clientY + 20);
                      }
                    }}
                  >
                    {day}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </StyledCalendar>
    )
  );
};

export default memo(Calendar);
