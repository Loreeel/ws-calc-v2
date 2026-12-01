import { useEffect, useState } from "react";
import { Shield, Sword, Shirt, Gem, Crown, Footprints, type LucideIcon } from "lucide-react";
import { getJson } from "./api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

type Rarity = "common" | "uncommon" | "rare" | "epic" | "legendary";

const rarityText: Record<Rarity, string> = {
  common: "text-rarity-common",
  uncommon: "text-rarity-uncommon",
  rare: "text-rarity-rare",
  epic: "text-rarity-epic",
  legendary: "text-rarity-legendary",
};

// Демонстрационные данные: настоящие предметы появятся после разбора .pak
const demoSlots: { slot: string; icon: LucideIcon; item?: { name: string; rarity: Rarity; stats: string[] } }[] = [
  { slot: "Шлем", icon: Crown, item: { name: "Демо-шлем", rarity: "rare", stats: ["Защита +120", "Крит. удар +3%"] } },
  { slot: "Доспех", icon: Shirt, item: { name: "Демо-доспех", rarity: "epic", stats: ["Защита +340", "Здоровье +180"] } },
  { slot: "Оружие", icon: Sword, item: { name: "Демо-клинок", rarity: "legendary", stats: ["Урон 210–260", "Крит. урон +15%"] } },
  { slot: "Щит", icon: Shield, item: { name: "Демо-щит", rarity: "uncommon", stats: ["Блок +6%"] } },
  { slot: "Кольцо", icon: Gem },
  { slot: "Обувь", icon: Footprints, item: { name: "Демо-сапоги", rarity: "common", stats: ["Уклонение +2%"] } },
];

function EquipmentSlot({ slot, icon: Icon, item }: (typeof demoSlots)[number]) {
  const cell = (
    <button
      type="button"
      aria-label={item ? `${slot}: ${item.name}` : `${slot}: пусто`}
      className="pixel-inset grid size-16 place-items-center hover:brightness-125 focus-visible:outline-2 focus-visible:outline-ring"
    >
      <Icon className={item ? `size-7 ${rarityText[item.rarity]}` : "size-7 text-muted-foreground/40"} />
    </button>
  );
  if (!item) return cell;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{cell}</TooltipTrigger>
      <TooltipContent side="right" className="flex-col items-start gap-0.5">
        <span className={`font-heading text-base ${rarityText[item.rarity]}`}>{item.name}</span>
        <span className="text-xs text-muted-foreground">{slot}</span>
        {item.stats.map((s) => (
          <span key={s} className="tabular-nums">{s}</span>
        ))}
      </TooltipContent>
    </Tooltip>
  );
}

export function App() {
  const [status, setStatus] = useState<"checking" | "ok" | "down">("checking");

  useEffect(() => {
    getJson<{ ok: boolean }>("/api/health")
      .then((r) => setStatus(r.ok ? "ok" : "down"))
      .catch(() => setStatus("down"));
  }, []);

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-4xl text-accent-foreground">WS Calc</h1>
        <Badge variant={status === "ok" ? "default" : status === "down" ? "destructive" : "outline"}>
          API: {status === "ok" ? "в сети" : status === "down" ? "недоступен" : "проверка…"}
        </Badge>
      </header>

      <div className="grid items-start gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Экипировка</CardTitle>
            <CardDescription>Наведите на слот, чтобы увидеть тултип предмета.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid w-fit grid-cols-3 gap-2">
              {demoSlots.map((s) => (
                <EquipmentSlot key={s.slot} {...s} />
              ))}
            </div>
          </CardContent>
          <CardFooter className="gap-2">
            <Button>Рассчитать</Button>
            <Button variant="secondary">Сбросить</Button>
          </CardFooter>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Персонаж</CardTitle>
            <CardDescription>Табы, поле ввода, диалог.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Tabs defaultValue="stats">
              <TabsList>
                <TabsTrigger value="stats">Статы</TabsTrigger>
                <TabsTrigger value="skills">Навыки</TabsTrigger>
                <TabsTrigger value="talents">Таланты</TabsTrigger>
              </TabsList>
              <TabsContent value="stats" className="pt-2">
                <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1 tabular-nums">
                  <dt className="text-muted-foreground">Критический удар</dt><dd>12.5%</dd>
                  <dt className="text-muted-foreground">Критический урон</dt><dd>165%</dd>
                  <dt className="text-muted-foreground">Содействие</dt><dd>8%</dd>
                </dl>
              </TabsContent>
              <TabsContent value="skills" className="pt-2 text-muted-foreground">Здесь будут навыки.</TabsContent>
              <TabsContent value="talents" className="pt-2 text-muted-foreground">Здесь будут таланты.</TabsContent>
            </Tabs>

            <label className="flex flex-col gap-1.5">
              <span className="font-heading text-sm text-muted-foreground">Имя персонажа</span>
              <Input placeholder="Например, Странник" />
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="outline">Открыть окно</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle className="font-heading text-xl text-accent-foreground">Сохранить сборку?</DialogTitle>
                    <DialogDescription>Сборка появится в вашем профиле.</DialogDescription>
                  </DialogHeader>
                  <DialogFooter>
                    <DialogClose asChild>
                      <Button variant="secondary">Отмена</Button>
                    </DialogClose>
                    <Button>Сохранить</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
              <Button size="sm">Маленькая</Button>
              <Button variant="destructive" size="sm">Удалить</Button>
              <Button disabled size="sm">Недоступна</Button>
            </div>

            <div className="flex flex-wrap gap-2">
              {(Object.keys(rarityText) as Rarity[]).map((r) => (
                <Badge key={r} variant="outline" className={rarityText[r]}>{r}</Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
