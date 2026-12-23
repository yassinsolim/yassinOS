import { memo, useState } from "react";
import { Avatar, Verified } from "components/apps/Messenger/Icons";
import StyledProfile from "components/apps/Messenger/StyledProfile";
import { useNip05Domain } from "components/apps/Messenger/hooks";

type ProfileProps = {
  nip05?: string;
  onMouseDown?: () => void;
  picture?: string;
  pubkey?: string;
  userName?: string;
};

// The menu opens at the pointer, so a key press opens it from the picture
const pressWithKeyboard = (event: React.KeyboardEvent<HTMLElement>): void => {
  if (event.key !== "Enter" && event.key !== " ") return;

  event.preventDefault();

  const { currentTarget } = event;
  const { bottom, left } = currentTarget.getBoundingClientRect();

  currentTarget.dispatchEvent(
    new MouseEvent("mousedown", {
      bubbles: true,
      cancelable: true,
      clientX: left,
      clientY: bottom,
    })
  );
};

const Profile: FC<ProfileProps> = ({
  children,
  nip05,
  onMouseDown,
  picture,
  pubkey,
  userName = "Unknown",
}) => {
  const verifiedDomain = useNip05Domain(nip05, pubkey);
  const [loadedImage, setLoadedImage] = useState("");

  return (
    <StyledProfile $clickable={Boolean(onMouseDown)}>
      <div
        aria-haspopup={onMouseDown && "menu"}
        aria-label={onMouseDown && `${userName} options`}
        onKeyDown={onMouseDown && pressWithKeyboard}
        onMouseDown={onMouseDown}
        role={onMouseDown && "button"}
        tabIndex={onMouseDown && 0}
      >
        {picture && (
          <img
            alt={userName}
            onLoad={() => setLoadedImage(picture)}
            src={picture}
            style={
              loadedImage === picture
                ? {}
                : { position: "absolute", visibility: "hidden" }
            }
          />
        )}
        {(!picture || loadedImage !== picture) && <Avatar />}
        {verifiedDomain && (
          <div className="verified" title={verifiedDomain}>
            <Verified />
          </div>
        )}
      </div>
      <figcaption>
        <span>{userName}</span>
        {children}
      </figcaption>
    </StyledProfile>
  );
};

export default memo(Profile);
