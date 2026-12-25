import { useEffect, useRef } from "react";
import { useSim } from "../stores/simulationStore";

/** Restores the last opened build (from localStorage) when a page that needs a build is opened directly. */
export function useActiveBuild() {
  const buildId = useSim((s) => s.buildId);
  const payload = useSim((s) => s.payload);
  const loading = useSim((s) => s.loading);
  const loadBuild = useSim((s) => s.loadBuild);
  const tried = useRef(false);

  useEffect(() => {
    if (buildId || tried.current) return;
    tried.current = true;
    const last = localStorage.getItem("pcbuilder3d.lastBuild");
    if (last) void loadBuild(last);
  }, [buildId, loadBuild]);

  return { buildId, payload, loading, hasBuild: !!buildId && !!payload };
}
