import { memo, useState } from "react";
import { Avatar, Verified } from "components/apps/Messenger/Icons";
import StyledProfile from "components/apps/Messenger/StyledProfile";
import { useNip05Domain } from "components/apps/Messenger/hooks";
import { type ContextMenuCapture } from "contexts/menu/useMenuContextState";

type ProfileProps = {
  nip05?: string;
  onMouseDown?: ContextMenuCapture["onContextMenuCapture"];
  picture?: string;
  pubkey?: string;
  userName?: string;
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
  const pictureContent = (
    <>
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
    </>
  );

  return (
    <StyledProfile>
      {onMouseDown ? (
        <button
          aria-haspopup="menu"
          aria-label={`${userName} options`}
          onClick={({ currentTarget }) =>
            // On mouse down, the click which follows would close the menu
            onMouseDown(undefined, currentTarget.getBoundingClientRect())
          }
          type="button"
        >
          {pictureContent}
        </button>
      ) : (
        <div>{pictureContent}</div>
      )}
      <figcaption>
        <span>{userName}</span>
        {children}
      </figcaption>
    </StyledProfile>
  );
};

export default memo(Profile);
