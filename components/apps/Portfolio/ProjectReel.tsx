import {
  memo,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type FC,
} from "react";
import { useIsVisible } from "hooks/useIsVisible";
import { PREVENT_SCROLL } from "utils/constants";
import { isParentPaused, onParentPauseChange } from "utils/embedBridge";

type ReelMedia = {
  av1: string;
  h264: string;
  poster: string;
};

type ReelProps = {
  name: string;
  reel: string;
};

type ReelDialogProps = ReelProps & {
  onClose: () => void;
};

type ProjectReelProps = ReelProps & {
  onWatchingChange: (watching: boolean) => void;
  paused: boolean;
};

const AV1_TYPE = 'video/mp4; codecs="av01.0.08M.08"';
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

export const getReelMedia = (reel: string): ReelMedia => ({
  av1: `/showcase/${reel}-av1.mp4`,
  h264: `/showcase/${reel}-h264.mp4`,
  poster: `/showcase/${reel}-poster.webp`,
});

const prefersReducedMotion = (): boolean =>
  window.matchMedia(REDUCED_MOTION).matches;

const onReducedMotionChange = (listener: () => void): (() => void) => {
  const query = window.matchMedia(REDUCED_MOTION);

  query.addEventListener("change", listener);

  return () => query.removeEventListener("change", listener);
};

// the browser takes the first one it can play: AV1 is the smaller file
const ReelSources: FC<{ reel: string }> = ({ reel }) => {
  const { av1, h264 } = getReelMedia(reel);

  return (
    <>
      <source src={av1} type={AV1_TYPE} />
      <source src={h264} type="video/mp4" />
    </>
  );
};

const ReelDialog: FC<ReelDialogProps> = ({ name, onClose, reel }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const close = useCallback(() => dialogRef.current?.close(), []);

  useEffect(() => {
    const dialog = dialogRef.current;
    let pressedBackdrop = false;
    const onPointerDown = ({ target }: PointerEvent): void => {
      pressedBackdrop = target === dialog;
    };
    // a drag on the video's timeline that ends outside is a click on the
    // dialog too, so the press has to have started on the backdrop
    const onClick = ({ target }: MouseEvent): void => {
      if (pressedBackdrop && target === dialog) close();
    };
    // prevented, so that the room around an embedded yassinOS doesn't take the
    // same Escape as leaving the monitor
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== "Escape") return;

      event.preventDefault();
      close();
    };

    if (!dialog?.open) dialog?.showModal();
    closeRef.current?.focus(PREVENT_SCROLL);

    dialog?.addEventListener("pointerdown", onPointerDown);
    dialog?.addEventListener("click", onClick);
    window.addEventListener("keydown", onKeyDown, { capture: true });

    return () => {
      dialog?.removeEventListener("pointerdown", onPointerDown);
      dialog?.removeEventListener("click", onClick);
      window.removeEventListener("keydown", onKeyDown, { capture: true });
    };
  }, [close]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-modal="true"
      className="theater"
      onClose={onClose}
    >
      <div className="theater-head">
        <h3 id={titleId}>{name}</h3>
        <button ref={closeRef} className="button" onClick={close} type="button">
          Close
        </button>
      </div>
      <video
        height={720}
        poster={getReelMedia(reel).poster}
        width={1280}
        autoPlay
        controls
        loop
        muted
        playsInline
      >
        <ReelSources reel={reel} />
      </video>
    </dialog>
  );
};

const ProjectReel: FC<ProjectReelProps> = ({
  name,
  onWatchingChange,
  paused,
  reel,
}) => {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [watching, setWatching] = useState(false);
  const isVisible = useIsVisible(triggerRef, ".scroll");
  const parentPaused = useSyncExternalStore(
    onParentPauseChange,
    isParentPaused
  );
  const reducedMotion = useSyncExternalStore(
    onReducedMotionChange,
    prefersReducedMotion
  );
  const playing = isVisible && !paused && !parentPaused && !reducedMotion;
  const onWatch = useCallback(() => {
    setWatching(true);
    onWatchingChange(true);
  }, [onWatchingChange]);
  const onClose = useCallback(() => {
    setWatching(false);
    onWatchingChange(false);
    triggerRef.current?.focus(PREVENT_SCROLL);
  }, [onWatchingChange]);

  useEffect(() => {
    const video = videoRef.current;

    if (playing) {
      video?.play().catch(() => {
        // Paused again before it started, or autoplay is off: the poster stays
      });
    } else {
      video?.pause();
    }
  }, [playing]);

  return (
    <>
      <button
        ref={triggerRef}
        aria-haspopup="dialog"
        aria-label={`Watch the ${name} video`}
        className="reel"
        onClick={onWatch}
        type="button"
      >
        <img
          alt=""
          decoding="async"
          height={720}
          loading="lazy"
          src={getReelMedia(reel).poster}
          width={1280}
        />
        <video
          ref={videoRef}
          height={720}
          preload="none"
          width={1280}
          loop
          muted
          playsInline
        >
          <ReelSources reel={reel} />
        </video>
        <span className="reel-badge">
          <svg aria-hidden="true" viewBox="0 0 10 10">
            <path d="M2 1v8l7-4z" />
          </svg>
          Watch
        </span>
      </button>
      {watching && <ReelDialog name={name} onClose={onClose} reel={reel} />}
    </>
  );
};

export default memo(ProjectReel);
