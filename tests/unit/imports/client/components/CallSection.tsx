import { Meteor } from "meteor/meteor";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { assert } from "chai";
import { Device } from "mediasoup-client";
import sinon from "sinon";
import { ThemeProvider } from "styled-components";
import CallSection from "../../../../../imports/client/components/CallSection";
import type { CallState } from "../../../../../imports/client/hooks/useCallState";
import { CallJoinState } from "../../../../../imports/client/hooks/useCallState";
import { MeteorUserProvider } from "../../../../../imports/client/hooks/useMeteorUser";
import { lightTheme } from "../../../../../imports/client/theme";
import type { PeerType } from "../../../../../imports/lib/models/mediasoup/Peers";
import type { RouterType } from "../../../../../imports/lib/models/mediasoup/Routers";

function makePeer(name: string): PeerType {
  return {
    _id: `peer_${name}`,
    createdServer: "server",
    hunt: "hunt",
    call: "puzzle",
    tab: `tab_${name}`,
    initialPeerState: "active",
    remoteMutedBy: undefined,
    muted: false,
    deafened: false,
    deleted: false,
    createdBy: name,
    createdAt: new Date(1000),
    updatedBy: undefined,
    updatedAt: new Date(1000),
  };
}

describe("CallSection", function () {
  let audioContext: AudioContext;

  beforeEach(function () {
    audioContext = new AudioContext();
    sinon.stub(Meteor, "user").returns({ _id: "self" });
  });

  afterEach(async function () {
    cleanup();
    sinon.restore();
    await audioContext.close();
  });

  const renderCall = () => {
    const audioState = { audioContext, mediaSource: new MediaStream() };
    const other = makePeer("other");
    const callState: CallState = {
      callState: CallJoinState.IN_CALL,
      audioState,
      device: sinon.createStubInstance(Device),
      // Only checked for presence
      router: {} as RouterType,
      transports: { send: undefined, recv: undefined },
      transportStates: { send: "connected", recv: "connected" },
      audioControls: { muted: false, deafened: false },
      selfPeer: makePeer("self"),
      otherPeers: [other],
      peerStreams: new Map([[other._id, new MediaStream()]]),
      allowInitialPeerStateNotification: false,
      remoteMutedBy: undefined,
      error: undefined,
    };
    const section = (deafened: boolean) => (
      <ThemeProvider theme={lightTheme}>
        <MeteorUserProvider>
          <CallSection
            muted
            deafened={deafened}
            audioContext={audioContext}
            localStream={audioState.mediaSource}
            callersExpanded
            onToggleCallersExpanded={sinon.spy()}
            callState={callState}
            callDispatch={sinon.spy()}
          />
        </MeteorUserProvider>
      </ThemeProvider>
    );
    const { container, rerender } = render(section(false));
    const audio = container.querySelector("audio");
    assert.isNotNull(audio);
    return {
      audio,
      setDeafened: (deafened: boolean) => rerender(section(deafened)),
      openMuteModal: () => {
        // The mute button overlays the other caller's avatar, after the icon
        // showing that we're muted
        const icons = container.querySelectorAll(
          '[data-icon="microphone-slash"]',
        );
        fireEvent.click(icons.item(icons.length - 1));
      },
    };
  };

  it("silences other callers only while deafened", function () {
    const { audio, setDeafened } = renderCall();
    assert.isFalse(audio.muted);

    setDeafened(true);
    assert.isTrue(audio.muted);

    setDeafened(false);
    assert.isFalse(audio.muted);
  });

  it("keeps a caller muted for me after undeafening", function () {
    const { audio, setDeafened, openMuteModal } = renderCall();
    openMuteModal();
    fireEvent.click(screen.getByRole("button", { name: "Mute for me" }));
    assert.isTrue(audio.muted);

    setDeafened(true);
    setDeafened(false);
    assert.isTrue(audio.muted);
  });
});
