const TIMEOUT_MS = 5_000;

// Firefox reports error codes without any text
const ERROR_DESCRIPTIONS: Record<number, string> = {
  401: "Unauthorized",
  701: "Could not reach the TURN server",
};

export type TurnTestResult =
  | {
      success: true;
      address: string | null;
      port: number | null;
      elapsedMs: number;
    }
  | { success: false; errors: string[] };

// The TURN server only gives us a relay candidate once it has accepted our
// credentials and allocated a port, so we don't need a peer to connect to.
export default async function testTurnServer(
  iceServer: RTCIceServer,
): Promise<TurnTestResult> {
  const pc = new RTCPeerConnection({
    iceServers: [iceServer],
    iceTransportPolicy: "relay",
  });
  let timeout: number | undefined;
  try {
    const startedAt = performance.now();
    const errors = new Set<string>();
    const result = new Promise<TurnTestResult>((resolve) => {
      pc.addEventListener("icecandidateerror", (e) => {
        const text = e.errorText || ERROR_DESCRIPTIONS[e.errorCode];
        errors.add(text ? `${e.errorCode}: ${text}` : `${e.errorCode}`);
      });
      pc.addEventListener("icecandidate", ({ candidate }) => {
        if (candidate?.type === "relay") {
          resolve({
            success: true,
            address: candidate.address,
            port: candidate.port,
            elapsedMs: performance.now() - startedAt,
          });
        } else if (!candidate) {
          resolve({ success: false, errors: [...errors] });
        }
      });
      timeout = window.setTimeout(() => {
        resolve({
          success: false,
          errors: [
            ...errors,
            `No answer after ${TIMEOUT_MS / 1000} seconds. The TURN server may be down, or a firewall may be blocking it.`,
          ],
        });
      }, TIMEOUT_MS);
    });

    // ICE gathering doesn't start unless there's something to negotiate
    pc.createDataChannel("turn-test");
    await pc.setLocalDescription();
    return await result;
  } finally {
    window.clearTimeout(timeout);
    pc.close();
  }
}
