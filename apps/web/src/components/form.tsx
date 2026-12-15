/*
 * Мелкие элементы формы в пиксельном стиле, общие для всех панелей калькулятора.
 */
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

const controlBase =
  "control h-9 min-w-0 px-2 text-sm text-foreground outline-none disabled:cursor-not-allowed disabled:opacity-40";

/**
 * Числовое поле. Пока поле в фокусе, внешнее значение не перетирает ввод
 * (можно стереть всё и набрать заново); пустое поле считается нулём, как в старом сайте.
 */
export function NumberField({
  value,
  onChange,
  min,
  max,
  step,
  disabled,
  className,
  id,
  "aria-label": ariaLabel,
  title,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  className?: string;
  id?: string;
  "aria-label"?: string;
  title?: string;
}) {
  const [text, setText] = useState(String(value));
  const focused = useRef(false);

  useEffect(() => {
    if (!focused.current) setText(String(value));
  }, [value]);

  return (
    <input
      id={id}
      type="number"
      inputMode="decimal"
      aria-label={ariaLabel}
      title={title}
      className={cn(controlBase, "w-full tabular-nums", className)}
      value={disabled ? "" : text}
      min={min}
      max={max}
      step={step ?? "any"}
      disabled={disabled}
      onFocus={() => (focused.current = true)}
      onBlur={() => {
        focused.current = false;
        setText(String(value));
      }}
      onChange={(e) => {
        setText(e.target.value);
        onChange(Number(e.target.value) || 0);
      }}
    />
  );
}

export function PixelSelect<T extends string | number>({
  value,
  options,
  onChange,
  className,
  "aria-label": ariaLabel,
  disabled,
}: {
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (v: T) => void;
  className?: string;
  "aria-label"?: string;
  disabled?: boolean;
}) {
  return (
    <select
      aria-label={ariaLabel}
      disabled={disabled}
      className={cn(controlBase, "cursor-pointer bg-input pr-1", className)}
      value={String(value)}
      onChange={(e) => {
        const raw = e.target.value;
        const match = options.find(([v]) => String(v) === raw);
        if (match) onChange(match[0]);
      }}
    >
      {options.map(([v, label]) => (
        <option key={String(v)} value={String(v)} className="bg-popover">
          {label}
        </option>
      ))}
    </select>
  );
}

export function PixelCheckbox({
  checked,
  onChange,
  id,
  disabled,
  title,
  "aria-label": ariaLabel,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  id?: string;
  disabled?: boolean;
  title?: string;
  "aria-label"?: string;
}) {
  return (
    <input
      id={id}
      type="checkbox"
      aria-label={ariaLabel}
      title={title}
      checked={checked}
      disabled={disabled}
      onChange={(e) => onChange(e.target.checked)}
      className="size-4 shrink-0 cursor-pointer accent-primary disabled:cursor-not-allowed disabled:opacity-40"
    />
  );
}

export function Stepper({
  value,
  min,
  max,
  onChange,
  disabled,
  label,
  maxButton,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  disabled?: boolean;
  label?: string;
  /** Кнопка «Макс.» — сразу максимум (стаки) */
  maxButton?: boolean;
}) {
  return (
    <div className="flex shrink-0 items-center gap-1" aria-label={label}>
      <Button
        size="icon-xs"
        variant="secondary"
        aria-label="Меньше"
        disabled={disabled || value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
      >
        <Minus />
      </Button>
      <span className="min-w-12 text-center text-sm font-bold tabular-nums">
        {value} / {max}
      </span>
      <Button
        size="icon-xs"
        variant="secondary"
        aria-label="Больше"
        disabled={disabled || value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
      >
        <Plus />
      </Button>
      {maxButton && (
        <Button size="xs" variant="secondary" disabled={disabled || value >= max} onClick={() => onChange(max)}>
          Макс.
        </Button>
      )}
    </div>
  );
}

/** Ряд кнопок-переключателей, одна выбрана (союз / фракция / класс / цель / режим). */
export function ChoiceRow<T extends string>({
  items,
  value,
  onChange,
  size = "sm",
  label,
}: {
  items: readonly { id: T; label: string; title?: string }[];
  value: T | null;
  onChange: (id: T) => void;
  size?: "sm" | "xs";
  label?: string;
}) {
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={label}>
      {items.map((it) => (
        <Button
          key={it.id}
          size={size}
          role="radio"
          aria-checked={value === it.id}
          title={it.title}
          variant={value === it.id ? "default" : "secondary"}
          onClick={() => value !== it.id && onChange(it.id)}
        >
          {it.label}
        </Button>
      ))}
    </div>
  );
}

/** Подпись + элемент управления */
export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: ReactNode;
  hint?: string;
  children: (id: string) => ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)}>
      <label htmlFor={id} className="flex items-center gap-1 text-xs text-muted-foreground" title={hint}>
        <span className="truncate">{label}</span>
        {hint && <InfoHint text={hint} />}
      </label>
      {children(id)}
    </div>
  );
}

/** Значок «?» с подсказкой */
export function InfoHint({ text }: { text: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          className="inline-grid size-4 shrink-0 cursor-help place-items-center rounded-full border border-border text-[10px] font-medium text-muted-foreground hover:text-foreground"
        >
          ?
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-sm whitespace-pre-line">{text}</TooltipContent>
    </Tooltip>
  );
}

/** Многострочная подсказка с разбивкой формулы поверх любого содержимого */
export function FormulaTooltip({ text, children }: { text: string; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent className="max-w-md whitespace-pre-line font-sans text-xs leading-relaxed">{text}</TooltipContent>
    </Tooltip>
  );
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h3 className="text-sm font-semibold text-foreground">{children}</h3>
      {aside}
    </div>
  );
}

export function Hint({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}
