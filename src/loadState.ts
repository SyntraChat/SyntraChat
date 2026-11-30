import type { Snapshot } from "./api";

export function accountLoadLabel(data: Snapshot, id: string): string {
  switch (data.viewStates[id]?.state) {
    case "loading":
      return "Loading…";
    case "loaded":
      return "Page loaded";
    case "blocked":
      return "Navigation blocked";
    default:
      return "Tab open";
  }
}
