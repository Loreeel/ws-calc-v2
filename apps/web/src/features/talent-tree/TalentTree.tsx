/*
 * Игровое дерево талантов: узлы на сетке по координатам из игры, связи, ветки.
 * ЛКМ — +1 ранг (после максимума — снять), ПКМ — −1.
 */
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { GameIcon } from "@/components/GameIcon";
import { nodeKey, type ClassGameData, type GameNode, type GameTree } from "@/data/game";
import { cn } from "@/lib/utils";
import { useCalc, useCalcState } from "@/state/store";
import { currentArea, isReachable, nodeState, setNodeRank, type NodeState } from "./logic";

const CELL = 56;
const NODE = 44;

function TreeNode({ data, tree, node, st, reachable, dimmed }: {
  data: ClassGameData;
  tree: GameTree;
  node: GameNode;
  st: NodeState;
  reachable: boolean;
  dimmed: boolean;
}) {
  const mutate = useCalc((x) => x.mutate);
  const set = (rank: number) => mutate((s) => setNodeRank(s, data, tree, node, rank));
  const picked = st.rank > 0;
  const branchName = st.area?.slot === "branch" ? data.binding.branches.find((b) => b.id === st.area!.id)?.name : null;
  const parents = node.pre.map((id) => tree.nodes.find((n) => n.id === id)?.name).filter(Boolean);

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          data-node={nodeKey(tree, node)}
          aria-label={node.name + (branchName ? ` (${branchName})` : "")}
          aria-pressed={picked}
          onClick={() => set(st.rank >= st.max ? 0 : st.rank + 1)}
          onContextMenu={(e) => {
            e.preventDefault();
            if (st.rank > 0) set(st.rank - 1);
          }}
          style={{ left: node.col * CELL + (CELL - NODE) / 2, top: node.row * CELL + (CELL - NODE) / 2, width: NODE, height: NODE }}
          className={cn(
            "absolute grid place-items-center rounded-md border bg-card transition-[opacity,border-color,box-shadow] outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
            picked
              ? "border-primary shadow-[0_0_0_1px_var(--primary),0_0_14px_-2px_var(--primary)]"
              : "border-white/12 hover:border-white/40",
            !picked && (dimmed || !reachable) && "opacity-40 grayscale-[60%] hover:opacity-80 hover:grayscale-0",
          )}
        >
          <GameIcon id={node.icon} />
          {st.talent && <span className="absolute -top-1 -left-1 size-2 rounded-full bg-primary ring-2 ring-background" />}
          {(picked || st.max > 1) && (
            <span
              className={cn(
                "absolute -right-1.5 -bottom-1.5 rounded border bg-background px-1 text-[10px] leading-4 font-semibold tabular-nums",
                picked ? "border-primary/60 text-primary" : "text-muted-foreground",
              )}
            >
              {st.max > 1 ? `${st.rank}/${st.max}` : "✓"}
            </span>
          )}
        </button>
      </TooltipTrigger>
      <TooltipContent side="right" className="max-w-xs flex-col items-start gap-1 text-left">
        <div className="font-semibold">{st.talent?.name ?? node.name}</div>
        <div className="text-xs opacity-80">
          {st.max > 1 ? `Ранг ${st.rank} из ${st.max}` : picked ? "Изучен" : "Не изучен"}
          {branchName && ` · ${branchName}`}
        </div>
        <div className="text-xs">{st.talent?.description ?? node.description}</div>
        {!st.talent && <div className="text-xs opacity-70 italic">Не влияет на расчёт — отмечается только для сборки.</div>}
        {!reachable && parents.length > 0 && <div className="text-xs opacity-70">В игре нужен: {parents.join(" или ")}</div>}
      </TooltipContent>
    </Tooltip>
  );
}

export function TalentTree({ data, tree }: { data: ClassGameData; tree: GameTree }) {
  const state = useCalcState();
  const b = data.binding;
  const maxRow = Math.max(...tree.nodes.map((n) => n.row));
  const maxCol = Math.max(8, ...tree.nodes.map((n) => n.col));
  const width = (maxCol + 1) * CELL;
  const height = (maxRow + 1) * CELL;
  const isClassTree = tree.id === b.classTreeId;
  const activeBranch = currentArea(state, "branch");
  const activeGuild = currentArea(state, "guild");
  const guildOfTree = b.guildTrees.find((g) => g.treeId === tree.id)?.guild;

  const states = new Map(tree.nodes.map((n) => [n.id, nodeState(state, data, tree, n)]));
  const center = (n: GameNode) => ({ x: n.col * CELL + CELL / 2, y: n.row * CELL + CELL / 2 });

  return (
    <div data-tree={tree.id} className="max-h-[75vh] overflow-auto rounded-lg border bg-background/50 p-3">
      <div className="relative mx-auto" style={{ width, height }}>
        {isClassTree &&
          b.branches.map((br) => {
            const active = activeBranch === br.id;
            return (
              <div
                key={br.id}
                className={cn("absolute rounded-lg border", active ? "border-primary/40 bg-primary/5" : "border-white/8 bg-white/[0.02]")}
                style={{
                  left: Math.min(...br.cols) * CELL + 2,
                  top: b.branchStartRow * CELL + 6,
                  width: br.cols.length * CELL - 4,
                  height: (maxRow - b.branchStartRow + 1) * CELL - 6,
                }}
              >
                <span className={cn("absolute inset-x-0 top-1 text-center text-xs font-semibold", active ? "text-primary" : "text-muted-foreground")}>
                  {br.name}
                </span>
              </div>
            );
          })}

        <svg className="pointer-events-none absolute inset-0" width={width} height={height}>
          {tree.nodes.flatMap((n) =>
            n.pre.map((pid) => {
              const p = tree.nodes.find((x) => x.id === pid);
              if (!p) return null;
              const a = center(p);
              const c = center(n);
              const lit = (states.get(pid)?.rank ?? 0) > 0 && (states.get(n.id)?.rank ?? 0) > 0;
              return (
                <line
                  key={`${pid}-${n.id}`}
                  x1={a.x}
                  y1={a.y}
                  x2={c.x}
                  y2={c.y}
                  stroke={lit ? "var(--primary)" : "rgb(255 255 255 / 0.12)"}
                  strokeWidth={lit ? 2.5 : 2}
                />
              );
            }),
          )}
        </svg>

        {tree.nodes.map((n) => {
          const st = states.get(n.id)!;
          const dimmed = st.area
            ? st.area.slot === "branch"
              ? activeBranch != null && activeBranch !== st.area.id
              : activeGuild != null && activeGuild !== guildOfTree
            : false;
          return <TreeNode key={n.id} data={data} tree={tree} node={n} st={st} reachable={isReachable(state, data, tree, n)} dimmed={dimmed} />;
        })}
      </div>
    </div>
  );
}
