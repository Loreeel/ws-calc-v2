import { useEffect, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PixelCheckbox } from "@/components/form";
import { getJson } from "./api";
import { useCalc, useCalcState } from "./state/store";
import { BooksPanel } from "./features/books/BooksPanel";
import { BuffsPanel } from "./features/BuffsPanel";
import { ClassPanel } from "./features/ClassPanel";
import { DebugPanel } from "./features/DebugPanel";
import { EquipmentPanel } from "./features/equipment/EquipmentPanel";
import { useDerivedStatsSync } from "./features/params/derived";
import { OptimizerPanel } from "./features/optimizer/OptimizerPanel";
import { ParamsPanel } from "./features/params/ParamsPanel";
import { ResultsPanel } from "./features/ResultsPanel";
import { SavesPanel } from "./features/SavesPanel";
import { SkillGuide } from "./features/skill-guide/SkillGuide";
import { StatsPanel } from "./features/StatsPanel";
import { TalentsPanel } from "./features/TalentsPanel";
import { TargetPanel } from "./features/TargetPanel";

function Panel({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function ApiStatus() {
  const [status, setStatus] = useState<"checking" | "ok" | "down">("checking");
  useEffect(() => {
    getJson<{ ok: boolean }>("/api/health")
      .then((r) => setStatus(r.ok ? "ok" : "down"))
      .catch(() => setStatus("down"));
  }, []);
  return (
    <Badge variant={status === "ok" ? "outline" : status === "down" ? "destructive" : "outline"} title="Бекенд нужен для интеграций; калькулятор работает и без него">
      API: {status === "ok" ? "в сети" : status === "down" ? "недоступен" : "…"}
    </Badge>
  );
}

export function App() {
  const envMode = useCalcState().envMode;
  const setEnvMode = useCalc((x) => x.setEnvMode);
  useDerivedStatsSync();

  return (
    <div className="mx-auto flex min-h-screen max-w-[100rem] flex-col gap-4 px-3 py-4 sm:gap-5 sm:p-4 md:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl">WS <span className="text-primary">Calc</span></h1>
        <div className="flex items-center gap-4">
          <label className="flex cursor-pointer items-center gap-2 text-sm" title="Dev-режим открывает незавершённый функционал (напр. защиту)">
            <PixelCheckbox aria-label="Dev-режим" checked={envMode === "dev"} onChange={(on) => setEnvMode(on ? "dev" : "prod")} />
            <span>Dev-режим</span>
          </label>
          {(import.meta.env.DEV || import.meta.env.VITE_API_URL) && <ApiStatus />}
        </div>
      </header>

      <main className="grid min-w-0 items-start gap-4 sm:gap-5 lg:grid-cols-[minmax(18rem,22rem)_minmax(0,1fr)] xl:grid-cols-[minmax(18rem,22rem)_minmax(0,1fr)_minmax(19rem,25rem)]">
        <div className="flex min-w-0 flex-col gap-4 sm:gap-5">
          <Panel title="Класс">
            <ClassPanel />
          </Panel>
          <Panel title="Цель">
            <TargetPanel />
          </Panel>
        </div>

        <Card className="min-w-0">
          <CardContent className="min-w-0">
            <Tabs defaultValue="stats">
              <TabsList className="h-auto w-full flex-wrap justify-start group-data-horizontal/tabs:h-auto sm:w-fit">
                <TabsTrigger value="stats">Основная</TabsTrigger>
                <TabsTrigger value="gear">Экипировка</TabsTrigger>
                <TabsTrigger value="talents">Навыки и таланты</TabsTrigger>
                <TabsTrigger value="guide">Описания</TabsTrigger>
                <TabsTrigger value="books">Учебники</TabsTrigger>
                <TabsTrigger value="buffs">Бафы</TabsTrigger>
                <TabsTrigger value="params">Параметры</TabsTrigger>
                <TabsTrigger value="optimizer">Оптимизатор</TabsTrigger>
              </TabsList>
              <TabsContent value="stats" className="pt-3">
                <StatsPanel />
              </TabsContent>
              <TabsContent value="gear" className="pt-3">
                <EquipmentPanel />
              </TabsContent>
              <TabsContent value="talents" className="pt-3">
                <TalentsPanel />
              </TabsContent>
              <TabsContent value="guide" className="pt-3">
                <SkillGuide />
              </TabsContent>
              <TabsContent value="books" className="pt-3">
                <BooksPanel />
              </TabsContent>
              <TabsContent value="buffs" className="pt-3">
                <BuffsPanel />
              </TabsContent>
              <TabsContent value="params" className="pt-3">
                <ParamsPanel />
              </TabsContent>
              <TabsContent value="optimizer" className="pt-3">
                <OptimizerPanel />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        <Panel title="Итог" className="min-w-0 lg:col-span-2 xl:col-span-1 xl:sticky xl:top-4">
          <ResultsPanel />
        </Panel>
      </main>

      <div className="grid min-w-0 items-start gap-4 sm:gap-5 lg:grid-cols-2">
        <Panel title="Сохранённые сборки">
          <SavesPanel />
        </Panel>
        <Panel title="Debug: проверка формул">
          <DebugPanel />
        </Panel>
      </div>

      <footer className="mt-auto pt-4 text-center text-xs text-muted-foreground">
        Неофициальный калькулятор по Warspear Online. Данные и формулы собраны из открытых источников и сообщества.
      </footer>
    </div>
  );
}
