/* Подбор сборки идёт десятки секунд — в отдельном потоке, чтобы страница не замирала */
import { indexEquipment, searchBuilds, type CalcState, type EquipmentData, type ParamLine, type SearchOptions, type SearchProgress, type SearchResult } from "@wscalc/calc";

export interface WorkerRequest {
  state: CalcState;
  treeLines: ParamLine[];
  data: EquipmentData;
  options: SearchOptions;
}
export type WorkerReply = { progress: SearchProgress } | { result: SearchResult } | { error: string };

const scope = self as unknown as { onmessage: ((e: MessageEvent<WorkerRequest>) => void) | null; postMessage: (m: WorkerReply) => void };

scope.onmessage = ({ data: { state, treeLines, data, options } }) => {
  try {
    scope.postMessage({ result: searchBuilds(state, treeLines, indexEquipment(data), options, (progress) => scope.postMessage({ progress })) });
  } catch (e) {
    scope.postMessage({ error: e instanceof Error ? e.message : String(e) });
  }
};
