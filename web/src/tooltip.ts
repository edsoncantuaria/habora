import { reactive, type Directive } from "vue";

export type TipSide = "right" | "top";

/** Estado único do tooltip: um só elemento (components/Tooltip.vue) serve a tela toda. */
export const tipState = reactive<{
  text: string;
  side: TipSide;
  x: number;
  y: number;
  owner: HTMLElement | null;
}>({ text: "", side: "right", x: 0, y: 0, owner: null });

interface TipMeta {
  text: string;
  side: TipSide;
  timer: number;
  off: () => void;
}
const metas = new WeakMap<HTMLElement, TipMeta>();
const GAP = 8;
const HOVER_DELAY = 280;

function show(el: HTMLElement, meta: TipMeta): void {
  if (!meta.text) return;
  const rect = el.getBoundingClientRect();
  tipState.text = meta.text;
  tipState.side = meta.side;
  tipState.x =
    meta.side === "right" ? rect.right + GAP : rect.left + rect.width / 2;
  tipState.y =
    meta.side === "right" ? rect.top + rect.height / 2 : rect.top - GAP;
  tipState.owner = el;
}
function hide(el: HTMLElement): void {
  const meta = metas.get(el);
  if (meta) window.clearTimeout(meta.timer);
  if (tipState.owner === el) tipState.owner = null;
}

/**
 * v-tip="texto": tooltip próprio no lugar do atributo title.
 * Hover (com atraso curto) e foco por teclado; Esc, clique e perda de foco fecham.
 * Texto vazio desliga (ex.: rótulo já visível com o painel expandido).
 * v-tip:top posiciona acima; o padrão é à direita.
 */
export const vTip: Directive<HTMLElement, string | undefined, "right" | "top"> =
  {
    mounted(el, binding) {
      const meta: TipMeta = {
        text: binding.value ?? "",
        side: binding.arg ?? "right",
        timer: 0,
        off: () => undefined,
      };
      const enter = () => {
        window.clearTimeout(meta.timer);
        meta.timer = window.setTimeout(() => show(el, meta), HOVER_DELAY);
      };
      const focus = () => {
        if (el.matches(":focus-visible")) show(el, meta);
      };
      const leave = () => hide(el);
      const key = (e: KeyboardEvent) => {
        if (e.key === "Escape") hide(el);
      };
      el.addEventListener("mouseenter", enter);
      el.addEventListener("mouseleave", leave);
      el.addEventListener("mousedown", leave);
      el.addEventListener("focus", focus);
      el.addEventListener("blur", leave);
      el.addEventListener("keydown", key);
      meta.off = () => {
        el.removeEventListener("mouseenter", enter);
        el.removeEventListener("mouseleave", leave);
        el.removeEventListener("mousedown", leave);
        el.removeEventListener("focus", focus);
        el.removeEventListener("blur", leave);
        el.removeEventListener("keydown", key);
      };
      metas.set(el, meta);
    },
    updated(el, binding) {
      const meta = metas.get(el);
      if (!meta) return;
      meta.text = binding.value ?? "";
      meta.side = binding.arg ?? "right";
      if (tipState.owner === el) {
        if (meta.text) tipState.text = meta.text;
        else hide(el);
      }
    },
    unmounted(el) {
      hide(el);
      metas.get(el)?.off();
      metas.delete(el);
    },
  };
