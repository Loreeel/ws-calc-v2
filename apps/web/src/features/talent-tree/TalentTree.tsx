/*
 * Игровое дерево талантов — как окно «Таланты» в игре (сверено по скриншотам окна; размеры —
 * gui_layouts/menutalents_large.ini: ячейка 44 px, промежуток 19 px):
 *  - тёмно-синий фон, сверху полоса с названием дерева и стрелками переключения;
 *  - рамка узла по виду таланта (talents.csd +4): обычная, «звёздная» (усиления навыков), узорная (крупные таланты);
 *    узлы невыбранной ветки или чужой гильдии — серая полосатая рамка;
 *  - связи — стрелки в промежутках от требования к узлу: жёлтые, если требование изучено, иначе серые;
 *  - выбор ветки — баннер подветки (золотой у выбранной), ранг — белым с обводкой в углу ячейки.
 * ЛКМ — +1 ранг (после максимума — снять), ПКМ — −1.
 */
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { GameIcon } from "@/components/GameIcon";
import { iconUrl, nodeKey, nodeText, type ClassGameData, type GameNode, type GameSubtree, type GameTree } from "@/data/game";
import { cn } from "@/lib/utils";
import { useCalc, useCalcState } from "@/state/store";
import { isAutoNode } from "../params/skill-plus";
import { currentArea, isCharmNode, isReachable, nodeState, selectArea, setNodeRank, type NodeState } from "./logic";

/** Размеры окна игры: ячейка и промежуток */
const SLOT = 44;
const GAP = 19;
const CELL = SLOT + GAP;
const PAD = 18;
/** Баннер подветки: арт 74×29, вдвое крупнее */
const BANNER_W = 148;
const BANNER_H = 58;

const pos = (n: { row: number; col: number }) => ({ left: PAD + n.col * CELL, top: PAD + n.row * CELL });
const center = (n: { row: number; col: number }) => ({ x: PAD + n.col * CELL + SLOT / 2, y: PAD + n.row * CELL + SLOT / 2 });

const GOLD = "#f2b632";
const GREY = "#a9a7bb";

/** Рамка ячейки: деревянно-золотая у доступных, серая полосатая — у неактивной ветки/гильдии */
const FRAME_ACTIVE = "linear-gradient(150deg, #f6d27a 0%, #c98a35 30%, #7a4a1c 62%, #3c2410 100%)";
const FRAME_INACTIVE = "repeating-linear-gradient(135deg, #59537c 0 3px, #d2cfe2 3px 6px)";

/** Уголки «звёздной» и узорной рамок (поверх ячейки, выступают наружу) */
function FrameCorners({ kind, active }: { kind: "skill" | "major"; active: boolean }) {
  const color = kind === "major" ? (active ? "#e48ac2" : "#c7a4c0") : active ? "#ecc860" : "#c9c8d6";
  const star = "M0,-9 L2.2,-2.2 L9,0 L2.2,2.2 L0,9 L-2.2,2.2 L-9,0 L-2.2,-2.2 Z";
  const corners: [number, number][] = [
    [0, 0],
    [SLOT, 0],
    [0, SLOT],
    [SLOT, SLOT],
  ];
  return (
    <svg className="pointer-events-none absolute -inset-[9px]" width={SLOT + 18} height={SLOT + 18} viewBox={`-9 -9 ${SLOT + 18} ${SLOT + 18}`} aria-hidden>
      {corners.map(([x, y]) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
          <path d={star} fill={color} stroke="#2a1a0a" strokeWidth={0.8} />
          {kind === "major" && <circle r={2.4} fill="#8c2a5e" stroke={color} strokeWidth={0.8} />}
        </g>
      ))}
    </svg>
  );
}

/** Ячейка в рамке окна игры */
function Slot({ active, kind, children }: { active: boolean; kind?: "skill" | "major"; children: React.ReactNode }) {
  return (
    <>
      <span className="absolute inset-0 rounded-[5px] p-[4px] shadow-[0_2px_4px_rgb(0_0_0/0.6)]" style={{ background: active ? FRAME_ACTIVE : FRAME_INACTIVE }}>
        <span className="grid size-full place-items-center rounded-[2px] bg-[#0b1424] shadow-[inset_0_0_0_1px_rgb(0_0_0/0.8)]">{children}</span>
      </span>
      {kind && <FrameCorners kind={kind} active={active} />}
    </>
  );
}

function TreeNode({ data, tree, node, st, reachable, inactive }: {
  data: ClassGameData;
  tree: GameTree;
  node: GameNode;
  st: NodeState;
  reachable: boolean;
  inactive: boolean;
}) {
  const mutate = useCalc((x) => x.mutate);
  const set = (rank: number) => mutate((s) => setNodeRank(s, data, tree, node, rank));
  const picked = st.rank > 0;
  const branchName = st.area?.slot === "branch" ? data.binding.branches.find((b) => b.id === st.area!.id)?.name : null;
  const parents = node.pre.map((id) => tree.nodes.find((n) => n.id === id)?.name).filter(Boolean);
  const charm = isCharmNode(tree, node);
  const auto = !st.talent && !charm && isAutoNode(data.classId, node);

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
          style={{ ...pos(node), width: SLOT, height: SLOT }}
          className="absolute outline-none hover:brightness-125 focus-visible:ring-3 focus-visible:ring-ring/60"
        >
          <Slot active={!inactive} kind={node.frame}>
            <GameIcon id={node.icon} className={cn(!picked && (!reachable || inactive) && "opacity-55 saturate-50", !picked && "brightness-75")} />
          </Slot>
          {/* Как в игре: зелёная точка — активный талант (крупные таланты, в игре их можно отключать) */}
          {node.frame === "major" && picked && !inactive && <span className="absolute top-[5px] left-[5px] size-[7px] rounded-full bg-[#3fd14a] ring-1 ring-black" />}
          {(st.talent || charm || auto) && <span className="absolute top-[5px] right-[5px] size-[6px] rotate-45 bg-primary ring-1 ring-black" title="Влияет на расчёт" />}
          <span className="pointer-events-none absolute right-[5px] bottom-[3px] text-[11px] leading-none font-bold tabular-nums text-white [text-shadow:-1px_-1px_0_#000,1px_-1px_0_#000,-1px_1px_0_#000,1px_1px_0_#000]">
            {st.rank}/{st.max}
          </span>
        </button>
      </TooltipTrigger>
      <TooltipContent side="right" className="max-w-xs flex-col items-start gap-1 text-left">
        <div className="font-semibold">{st.talent?.name ?? node.name}</div>
        <div className="text-xs opacity-80">
          Ранг {st.rank} из {st.max}
          {branchName && ` · ${branchName}`}
        </div>
        <div className="text-xs">{node.values ? nodeText(node, st.rank) : (st.talent?.description ?? nodeText(node, st.rank))}</div>
        {node.values && st.talent && <div className="text-xs opacity-70">В калькуляторе: {st.talent.description}</div>}
        {charm && <div className="text-xs opacity-70 italic">Учитывается в значениях чар на вкладке «Экипировка».</div>}
        {node.forum && <div className="text-xs opacity-70">Числа с форума игры (обновление {node.forum}).</div>}
        {!st.talent && !charm && auto && <div className="text-xs opacity-70 italic">Калькулятор сам прибавляет это к параметрам или навыку.</div>}
        {!st.talent && !charm && !auto && <div className="text-xs opacity-70 italic">Не влияет на расчёт — отмечается только для сборки.</div>}
        {!reachable && parents.length > 0 && <div className="text-xs opacity-70">В игре нужен: {parents.join(" или ")}</div>}
      </TooltipContent>
    </Tooltip>
  );
}

/** Баннер подветки: выбирает ветку дерева класса */
function SubtreeBanner({ data, sub }: { data: ClassGameData; sub: GameSubtree }) {
  const state = useCalcState();
  const mutate = useCalc((x) => x.mutate);
  const branch = data.binding.branches.find((b) => b.subtree === sub.id);
  const chosen = !!branch && currentArea(state, "branch") === branch.id;
  const c = center(sub);
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={`Ветка «${sub.name}»`}
          aria-pressed={chosen}
          onClick={() => branch && mutate((s) => selectArea(s, data, "branch", chosen ? null : branch.id))}
          style={{ left: c.x - BANNER_W / 2 - 4, top: c.y - BANNER_H / 2 - 4, width: BANNER_W + 8, height: BANNER_H + 8 }}
          className="absolute rounded-[4px] p-[4px] shadow-[0_2px_6px_rgb(0_0_0/0.7)] outline-none hover:brightness-110 focus-visible:ring-3 focus-visible:ring-ring/60"
        >
          <span
            className="absolute inset-0 rounded-[4px]"
            style={{
              background: chosen
                ? "linear-gradient(150deg, #fff1a8 0%, #e0a83a 35%, #9a6416 70%, #f2c75a 100%)"
                : "linear-gradient(150deg, #f4f4f8 0%, #a9a9b8 40%, #6c6c7e 75%, #d4d4de 100%)",
            }}
          />
          {sub.icon && (
            <img
              src={iconUrl(sub.icon)}
              alt=""
              width={BANNER_W}
              height={BANNER_H}
              draggable={false}
              className={cn("relative block [image-rendering:pixelated]", !chosen && "saturate-[0.35]")}
            />
          )}
          <span className="absolute -top-1 -right-1 size-2.5 rotate-45 border border-black/60" style={{ background: chosen ? "#c13fd1" : "#9a9aae" }} />
        </button>
      </TooltipTrigger>
      <TooltipContent side="right" className="max-w-xs flex-col items-start gap-1 text-left">
        <div className="font-semibold">{sub.name}</div>
        <div className="text-xs opacity-80">{chosen ? "Выбранная ветка" : "Выбрать ветку — отметки другой ветки снимутся"}</div>
      </TooltipContent>
    </Tooltip>
  );
}

/** Стрелка-связь в промежутке между требованием и узлом */
function Arrow({ from, to, lit, k }: { from: { x: number; y: number }; to: { x: number; y: number }; lit: boolean; k: string }) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  if (!len) return null;
  const ux = dx / len, uy = dy / len;
  // Середина промежутка: от края одной ячейки до края другой
  const edge = Math.abs(ux) > Math.abs(uy) ? SLOT / 2 / Math.abs(ux) : SLOT / 2 / Math.abs(uy);
  const a = { x: from.x + ux * edge, y: from.y + uy * edge };
  const b = { x: to.x - ux * edge, y: to.y - uy * edge };
  const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const color = lit ? GOLD : GREY;
  const long = Math.hypot(b.x - a.x, b.y - a.y) > GAP + 4;
  return (
    <g key={k}>
      {long && <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={color} strokeOpacity={0.55} strokeWidth={3} />}
      <path
        transform={`translate(${m.x} ${m.y}) rotate(${angle})`}
        d="M-6,-3.5 L0,-3.5 L0,-7.5 L7,0 L0,7.5 L0,3.5 L-6,3.5 Z"
        fill={color}
        stroke="#1a1206"
        strokeWidth={1}
        strokeLinejoin="round"
      />
    </g>
  );
}

export function TalentTree({ data, tree, nav }: { data: ClassGameData; tree: GameTree; nav?: { prev: () => void; next: () => void } }) {
  const state = useCalcState();
  const b = data.binding;
  const subs = tree.subtrees ?? [];
  const all = [...tree.nodes, ...subs];
  const maxRow = Math.max(...all.map((n) => n.row));
  const maxCol = Math.max(...all.map((n) => n.col));
  const width = PAD * 2 + maxCol * CELL + SLOT;
  const height = PAD * 2 + maxRow * CELL + SLOT;
  const activeBranch = currentArea(state, "branch");
  const activeGuild = currentArea(state, "guild");
  const guildOfTree = b.guildTrees.find((g) => g.treeId === tree.id)?.guild;

  const states = new Map(tree.nodes.map((n) => [n.id, nodeState(state, data, tree, n)]));
  const inactiveOf = (st: NodeState) =>
    st.area ? (st.area.slot === "branch" ? activeBranch != null && activeBranch !== st.area.id : activeGuild != null && activeGuild !== guildOfTree) : false;
  const subChosen = (id: number) => {
    const br = b.branches.find((x) => x.subtree === id);
    return !!br && activeBranch === br.id;
  };
  const arrows = [
    ...tree.nodes.flatMap((n) => [
      ...n.pre.map((pid) => {
        const p = tree.nodes.find((x) => x.id === pid);
        const pst = states.get(pid);
        if (!p || !pst) return null;
        return <Arrow key={`${pid}-${n.id}`} k={`${pid}-${n.id}`} from={center(p)} to={center(n)} lit={pst.rank > 0 && !inactiveOf(states.get(n.id)!)} />;
      }),
      ...(n.sub ?? []).map((sid) => {
        const s = subs.find((x) => x.id === sid);
        if (!s) return null;
        return <Arrow key={`s${sid}-${n.id}`} k={`s${sid}-${n.id}`} from={{ x: center(s).x, y: center(s).y + BANNER_H / 2 - SLOT / 2 }} to={center(n)} lit={subChosen(sid)} />;
      }),
    ]),
    ...subs.flatMap((s) =>
      s.pre.map((pid) => {
        const p = tree.nodes.find((x) => x.id === pid);
        if (!p) return null;
        return <Arrow key={`${pid}-s${s.id}`} k={`${pid}-s${s.id}`} from={center(p)} to={{ x: center(s).x, y: center(s).y - BANNER_H / 2 + SLOT / 2 }} lit={(states.get(pid)?.rank ?? 0) > 0} />;
      }),
    ),
  ];

  return (
    <div data-tree={tree.id} className="overflow-hidden rounded-md border-2 border-[#8a6a32] bg-[#0f1e35] shadow-[0_0_0_1px_#000,inset_0_0_30px_rgb(0_0_0/0.5)]">
      {/* Полоса с названием дерева, как в окне игры */}
      <div className="flex items-center gap-2 border-b-2 border-[#8a6a32] bg-[linear-gradient(#4a4128,#2c2716)] px-2 py-1">
        {nav && (
          <button type="button" aria-label="Предыдущее дерево" onClick={nav.prev} className="grid h-7 w-10 place-items-center rounded-sm border border-[#1d2b4a] bg-[linear-gradient(#7aa0e0,#3b5fa8)] text-[#ffd34d] hover:brightness-110">
            ◀
          </button>
        )}
        <span className="flex-1 text-center text-sm font-semibold text-[#ffcc33] [text-shadow:0_1px_0_#000]">{tree.name}</span>
        {nav && (
          <button type="button" aria-label="Следующее дерево" onClick={nav.next} className="grid h-7 w-10 place-items-center rounded-sm border border-[#1d2b4a] bg-[linear-gradient(#7aa0e0,#3b5fa8)] text-[#ffd34d] hover:brightness-110">
            ▶
          </button>
        )}
      </div>
      <div
        className="max-h-[75vh] overflow-auto"
        style={{
          backgroundColor: "#11233d",
          backgroundImage: "radial-gradient(rgb(255 255 255 / 0.035) 1px, transparent 1px)",
          backgroundSize: "4px 4px",
        }}
      >
        <div className="relative mx-auto" style={{ width, height }}>
          <svg className="pointer-events-none absolute inset-0" width={width} height={height}>
            {arrows}
          </svg>
          {subs.map((s) => (
            <SubtreeBanner key={`s${s.id}`} data={data} sub={s} />
          ))}
          {tree.nodes.map((n) => {
            const st = states.get(n.id)!;
            return <TreeNode key={n.id} data={data} tree={tree} node={n} st={st} reachable={isReachable(state, data, tree, n)} inactive={inactiveOf(st)} />;
          })}
        </div>
      </div>
    </div>
  );
}
