import { useEffect, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PixelCheckbox } from "@/components/form";
import { getJson } from "./api";
import { useCalc, useCalcState } from "./state/store";
import { BuffsPanel } from "./features/BuffsPanel";
import { ClassPanel } from "./features/ClassPanel";
import { DebugPanel } from "./features/DebugPanel";
import { EquipmentPanel } from "./features/equipment/EquipmentPanel";
import { ResultsPanel } from "./features/ResultsPanel";
import { SavesPanel } from "./features/SavesPanel";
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

  return (
    <div className="mx-auto flex min-h-screen max-w-[100rem] flex-col gap-5 p-4 md:p-6">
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

      <main className="grid items-start gap-5 lg:grid-cols-2 xl:grid-cols-[minmax(20rem,24rem)_minmax(0,1fr)_minmax(20rem,26rem)]">
        <div className="flex flex-col gap-5">
          <Panel title="Класс">
            <ClassPanel />
          </Panel>
          <Panel title="Цель">
            <TargetPanel />
          </Panel>
        </div>

        <Card>
          <CardContent>
            <Tabs defaultValue="stats">
              <TabsList>
                <TabsTrigger value="stats">Основная</TabsTrigger>
                <TabsTrigger value="gear">Экипировка</TabsTrigger>
                <TabsTrigger value="talents">Навыки и таланты</TabsTrigger>
                <TabsTrigger value="buffs">Бафы</TabsTrigger>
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
              <TabsContent value="buffs" className="pt-3">
                <BuffsPanel />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        <Panel title="Итог" className="lg:col-span-2 xl:col-span-1 xl:sticky xl:top-4">
          <ResultsPanel />
        </Panel>
      </main>

      <div className="grid items-start gap-5 lg:grid-cols-2">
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
