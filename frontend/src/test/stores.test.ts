import { beforeEach, describe, expect, it } from "vitest";
import { useSim } from "../stores/simulationStore";
import { useAuth } from "../stores/authStore";
import { setToken, getToken } from "../lib/api";

describe("simulation store", () => {
  beforeEach(() => {
    useSim.setState({
      held: null, selectedId: null, activeCable: null, cableFrom: null, cameraPreset: "default",
      focusAnchor: null, focusNonce: 0, exploded: false, transparent: false, notice: null, post: null, diagnostics: [],
    });
  });

  it("holds a component and clears conflicting tool modes", () => {
    useSim.getState().setActiveCable("atx24");
    useSim.getState().hold("cpu-intel-i5-13600k");
    const s = useSim.getState();
    expect(s.held).toEqual({ componentId: "cpu-intel-i5-13600k", rotation: 0 });
    expect(s.selectedId).toBe("cpu-intel-i5-13600k");
    expect(s.activeCable).toBeNull();
    expect(s.cableFrom).toBeNull();
  });

  it("rotates the held component in 90 degree steps and wraps around", () => {
    useSim.getState().hold("cpu-intel-i5-13600k");
    useSim.getState().rotateHeld();
    expect(useSim.getState().held?.rotation).toBe(90);
    useSim.getState().rotateHeld();
    useSim.getState().rotateHeld();
    expect(useSim.getState().held?.rotation).toBe(270);
    useSim.getState().rotateHeld();
    expect(useSim.getState().held?.rotation).toBe(0);
  });

  it("ignores rotation when nothing is held", () => {
    useSim.getState().rotateHeld();
    expect(useSim.getState().held).toBeNull();
  });

  it("cancels holding when passed null", () => {
    useSim.getState().hold("gpu-asus-rtx4060-dual");
    useSim.getState().hold(null);
    expect(useSim.getState().held).toBeNull();
  });

  it("selecting a cable type cancels any held component", () => {
    useSim.getState().hold("gpu-asus-rtx4060-dual");
    useSim.getState().setActiveCable("pcie8");
    const s = useSim.getState();
    expect(s.activeCable).toBe("pcie8");
    expect(s.held).toBeNull();
    expect(s.cableFrom).toBeNull();
  });

  it("locate() focuses an anchor and bumps the nonce so repeated calls retrigger the camera", () => {
    useSim.getState().locate("cpu");
    const first = useSim.getState().focusNonce;
    expect(useSim.getState().focusAnchor).toBe("cpu");
    useSim.getState().locate("cpu");
    expect(useSim.getState().focusNonce).toBe(first + 1);
  });

  it("toggles view options and stores notices with a timestamp", () => {
    useSim.getState().setExploded(true);
    useSim.getState().setTransparent(true);
    useSim.getState().setCameraPreset("top");
    useSim.getState().setNotice({ kind: "ok", text: "Installed" });
    const s = useSim.getState();
    expect(s.exploded).toBe(true);
    expect(s.transparent).toBe(true);
    expect(s.cameraPreset).toBe("top");
    expect(s.notice?.text).toBe("Installed");
    expect(typeof s.notice?.at).toBe("number");
    useSim.getState().setNotice(null);
    expect(useSim.getState().notice).toBeNull();
  });
});

describe("auth store", () => {
  it("logout clears the token and the user", () => {
    setToken("some-token");
    useAuth.setState({ user: { id: "u1", email: "a@b.dev", name: "Tester", role: "user" } });
    useAuth.getState().logout();
    expect(getToken()).toBeNull();
    expect(useAuth.getState().user).toBeNull();
  });
});
