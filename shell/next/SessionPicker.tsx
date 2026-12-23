import {
  type ProviderView,
  type SessionAttempt,
  type SessionKind,
} from "shell/session";
import styles from "shell/next/desktop.module.css";
import { useConfirmFocus } from "shell/next/useConfirmFocus";

const SessionPicker = ({
  attempt,
  labDraft,
  onCancel,
  onConfirm,
  onLabDraft,
  native,
  onOpen,
  onRetry,
  onSaveLab,
  onSaveStream,
  onStreamDraft,
  streamDraft,
  views,
}: {
  attempt: SessionAttempt;
  labDraft: string;
  native?: {
    app: string;
    host: string;
    hostLabel: string;
    onApp: (value: string) => void;
    onCancelSave: () => void;
    onConfirmSave: () => void;
    onHost: (value: string) => void;
    onHostLabel: (value: string) => void;
    onPreview: () => void;
    onSave: () => void;
    preview: string;
    promptSave: boolean;
  };
  onCancel: () => void;
  onConfirm: () => void;
  onLabDraft: (value: string) => void;
  onOpen: (providerId: SessionKind) => void;
  onRetry: () => void;
  onSaveLab: () => void;
  onSaveStream: () => void;
  onStreamDraft: (value: string) => void;
  streamDraft: string;
  views: readonly ProviderView[];
}): React.ReactElement => {
  const attemptRef = useConfirmFocus(
    attempt.name === "idle" ? undefined : `open-${attempt.providerId}`,
    attempt.name
  );
  const cancelSaveRef = useConfirmFocus(
    native?.promptSave ? "save-target" : undefined
  );

  return (
    <main className={styles.picker}>
      <h1>Choose a session</h1>
      <p className={styles.note}>
        Local runs in this browser. Stream and Lab stay off until a real handoff
        is configured. Nothing here stores a password.
      </p>
      <ul className={styles.choices}>
        {views.map((entry) => (
          <li key={entry.id} className={styles.choice}>
            <h2>{entry.title}</h2>
            <p className={styles.note}>{entry.privacy}</p>
            <p className={styles.note} id={`${entry.id}-reason`}>
              {entry.reason}
            </p>
            {entry.id === "stream" && native && (
              <>
                <label className={styles.field}>
                  Label
                  <input
                    onChange={(event) => native.onHostLabel(event.target.value)}
                    spellCheck={false}
                    value={native.hostLabel}
                  />
                </label>
                <label className={styles.field}>
                  Host
                  <input
                    onChange={(event) => native.onHost(event.target.value)}
                    spellCheck={false}
                    value={native.host}
                  />
                </label>
                <label className={styles.field}>
                  App
                  <input
                    onChange={(event) => native.onApp(event.target.value)}
                    spellCheck={false}
                    value={native.app}
                  />
                </label>
                {native.preview && (
                  <p className={styles.note}>{native.preview}</p>
                )}
                {native.promptSave && (
                  <p className={styles.note} id="save-prompt">
                    Save this host and app on this computer? No password is
                    stored.
                  </p>
                )}
              </>
            )}
            {entry.id === "stream" && !native && (
              <label className={styles.field}>
                Handoff id
                <input
                  onChange={(event) => onStreamDraft(event.target.value)}
                  spellCheck={false}
                  value={streamDraft}
                />
              </label>
            )}
            {entry.id === "lab" && (
              <label className={styles.field}>
                HTTPS page
                <input
                  onChange={(event) => onLabDraft(event.target.value)}
                  spellCheck={false}
                  type="url"
                  value={labDraft}
                />
              </label>
            )}
            <p>
              {entry.id === "stream" && native && (
                <>
                  <button
                    className={styles.quiet}
                    onClick={native.onPreview}
                    type="button"
                  >
                    Preview launch
                  </button>
                  {native.promptSave ? (
                    <>
                      <button
                        aria-describedby="save-prompt"
                        onClick={native.onConfirmSave}
                        type="button"
                      >
                        Confirm save
                      </button>
                      <button
                        ref={cancelSaveRef}
                        aria-describedby="save-prompt"
                        className={styles.quiet}
                        onClick={native.onCancelSave}
                        type="button"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      className={styles.quiet}
                      id="save-target"
                      onClick={native.onSave}
                      type="button"
                    >
                      Save target
                    </button>
                  )}
                </>
              )}
              {entry.id === "stream" && !native && (
                <button
                  className={styles.quiet}
                  onClick={onSaveStream}
                  type="button"
                >
                  Save handoff id
                </button>
              )}
              {entry.id === "lab" && (
                <button
                  className={styles.quiet}
                  onClick={onSaveLab}
                  type="button"
                >
                  Save address
                </button>
              )}
              <button
                aria-describedby={`${entry.id}-reason`}
                aria-disabled={!entry.enabled}
                id={`open-${entry.id}`}
                onClick={() => {
                  if (entry.enabled) onOpen(entry.id);
                }}
                type="button"
              >
                {entry.id === "local" ? "Open Local" : `Open ${entry.title}`}
              </button>
            </p>
          </li>
        ))}
      </ul>
      {attempt.name === "confirm" && (
        <section className={styles.choice}>
          <h2>Leave this page?</h2>
          <p className={styles.note} id="attempt-note">
            Confirm to hand off {attempt.providerId}. This page does not send a
            password.
          </p>
          <p>
            <button
              aria-describedby="attempt-note"
              onClick={onConfirm}
              type="button"
            >
              Confirm handoff
            </button>
            <button
              ref={attemptRef}
              aria-describedby="attempt-note"
              className={styles.quiet}
              onClick={onCancel}
              type="button"
            >
              Cancel
            </button>
          </p>
        </section>
      )}
      {attempt.name === "error" && (
        <section className={styles.choice}>
          <h2>Handoff failed</h2>
          <p className={styles.note} id="attempt-note" role="status">
            {attempt.message}
          </p>
          <p>
            <button onClick={onRetry} type="button">
              Retry
            </button>
            <button
              ref={attemptRef}
              aria-describedby="attempt-note"
              className={styles.quiet}
              onClick={onCancel}
              type="button"
            >
              Back
            </button>
          </p>
        </section>
      )}
      {(attempt.name === "handoff" || attempt.name === "resumed") && (
        <section className={styles.choice}>
          <h2>
            {attempt.name === "resumed" ? "Session resumed" : "Handed off"}
          </h2>
          <p className={styles.note} id="attempt-note" role="status">
            {attempt.name === "resumed"
              ? "The bridge resumed this session."
              : `Waiting on the ${attempt.providerId} handoff.`}
          </p>
          <button
            ref={attemptRef}
            aria-describedby="attempt-note"
            className={styles.quiet}
            onClick={onCancel}
            type="button"
          >
            Back
          </button>
        </section>
      )}
    </main>
  );
};

export default SessionPicker;
