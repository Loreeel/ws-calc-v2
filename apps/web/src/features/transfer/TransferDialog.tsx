/*
 * «Перенести из ddmeter»: код или ссылка из ddmeter («Мой персонаж» → «Перенести в калькулятор»).
 * Ссылка с #char=… открывает окно сама, уже с разобранным кодом; применяется кнопкой — текущая сборка заменяется.
 */
import { useEffect, useState } from "react";
import { decodeCharacterCode, GAME_CLASS_ID, hasCharacterCode, WS_CLASSES, type CharacterTransfer } from "@wscalc/calc";
import { Hint } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useCalc } from "@/state/store";
import { loadGameTrees } from "@/data/game";
import { loadEquipment } from "../equipment/data";
import { applyTransfer, type FullReport } from "./logic";

const className = (gameId: number | null) => {
  const id = Object.entries(GAME_CLASS_ID).find(([, g]) => g === gameId)?.[0];
  return WS_CLASSES.find((c) => c.id === id)?.name ?? "не известен";
};

/** Код из адреса страницы (#char=…); адрес очищается, чтобы перезагрузка не переносила снова */
function takeCodeFromHash(): string | null {
  const m = /[#&]char=([^&]+)/.exec(window.location.hash);
  if (!m) return null;
  history.replaceState(null, "", window.location.pathname + window.location.search);
  return decodeURIComponent(m[1]!);
}

export function TransferButton() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  useEffect(() => {
    const code = takeCodeFromHash();
    if (code) {
      setText(code);
      setOpen(true);
    }
  }, []);
  return (
    <>
      <Button type="button" variant="secondary" onClick={() => setOpen(true)} title="Персонаж из ddmeter: экипировка, навыки, реликвии, таланты">
        Перенести из ddmeter
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        {open && <TransferDialog initial={text} onDone={() => setOpen(false)} />}
      </Dialog>
    </>
  );
}

function TransferDialog({ initial, onDone }: { initial: string; onDone: () => void }) {
  const mutate = useCalc((x) => x.mutate);
  const [text, setText] = useState(initial);
  const [data, setData] = useState<CharacterTransfer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<FullReport | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setData(null);
    setError(null);
    if (!text.trim()) return;
    if (!hasCharacterCode(text)) {
      setError("Не найден код персонажа — он начинается с «wsc1.»");
      return;
    }
    let alive = true;
    decodeCharacterCode(text).then(
      (d) => alive && setData(d),
      (e: unknown) => alive && setError(e instanceof Error ? e.message : String(e)),
    );
    return () => {
      alive = false;
    };
  }, [text]);

  async function apply() {
    if (!data) return;
    setBusy(true);
    try {
      const [idx] = await Promise.all([loadEquipment(), loadGameTrees()]);
      let result: FullReport | null = null;
      mutate((s) => {
        result = applyTransfer(s, data, idx);
      });
      setReport(result);
    } catch (e) {
      setError(`Не удалось перенести: ${e instanceof Error ? e.message : e}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
      <DialogHeader>
        <DialogTitle className="text-xl font-medium text-primary">Перенести из ddmeter</DialogTitle>
        <DialogDescription>
          В ddmeter: «Мой персонаж» → «Перенести в калькулятор». Вставьте код или ссылку — текущие класс, экипировка, навыки и
          таланты заменятся (сохраните сборку, если она нужна).
        </DialogDescription>
      </DialogHeader>

      {report ? (
        <ReportView report={report} onDone={onDone} />
      ) : (
        <>
          <textarea
            aria-label="Код персонажа"
            className="surface min-h-24 w-full resize-y p-2 font-mono text-xs break-all"
            placeholder="wsc1.…"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          {error && <p className="text-sm text-destructive">{error}</p>}
          {data && (
            <ul className="flex flex-col gap-0.5 text-sm">
              <li>
                <span className="text-muted-foreground">Персонаж:</span> {data.n} · {className(data.c)}
              </li>
              <li>
                <span className="text-muted-foreground">Предметов:</span> {data.e.length} ·{" "}
                <span className="text-muted-foreground">навыков:</span> {data.s.length} ·{" "}
                <span className="text-muted-foreground">реликвий:</span> {data.r.length} ·{" "}
                <span className="text-muted-foreground">учебников:</span> {data.b.length} ·{" "}
                <span className="text-muted-foreground">талантов:</span> {data.t.length}
              </li>
            </ul>
          )}
          <div className="flex justify-end">
            <Button type="button" disabled={!data || busy} onClick={apply}>
              {busy ? "Переношу…" : "Применить"}
            </Button>
          </div>
        </>
      )}
    </DialogContent>
  );
}

function ReportView({ report, onDone }: { report: FullReport; onDone: () => void }) {
  return (
    <div className="flex flex-col gap-3 text-sm">
      <ul className="flex flex-col gap-0.5">
        <li>Класс: {report.classId ? WS_CLASSES.find((c) => c.id === report.classId)?.name : "не перенесён"}</li>
        <li>
          Экипировка: {report.items} предметов, чар {report.enchants}
          {report.itemsSkipped ? ` (не найдено в справочнике: ${report.itemsSkipped})` : ""}
          {report.charms ? `, «Чарующих» талантов ${report.charms}` : ""}
        </li>
        <li>
          Навыки калькулятора: {report.skills}, реликвий {report.relics}, учебников {report.books}
        </li>
        <li>Характеристики из окна игры: {report.stats ? `${report.stats} в поля «Основной»` : "нет"}</li>
        <li>
          Таланты в деревьях: {report.talents} из {report.talentsTotal}
        </li>
      </ul>
      {report.enchantsDiffer.length > 0 && (
        <div className="flex flex-col gap-1">
          <Hint>Чары, значение которых в калькуляторе отличается от игры:</Hint>
          <ul className="list-disc pl-5 text-xs text-muted-foreground">
            {report.enchantsDiffer.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ul>
        </div>
      )}
      {report.notes.map((n, i) => (
        <Hint key={i}>{n}</Hint>
      ))}
      <Hint>Бафы и цель в коде не передаются — проверьте их на вкладке «Бафы» и в блоке «Цель».</Hint>
      <div className="flex justify-end">
        <Button type="button" onClick={onDone}>
          Готово
        </Button>
      </div>
    </div>
  );
}
