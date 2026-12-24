import { nextTick, onBeforeUnmount, ref, watch } from "vue";
import { pushLayer } from "./layers";

const GAP = 4;
const EDGE = 8;
const MAX_HEIGHT = 300;

/** Posiciona o menu (fixed) dentro da área visível, abrindo para cima se preciso. */
function place(anchor: HTMLElement, menu: HTMLElement, align: "start" | "end") {
  const rect = anchor.getBoundingClientRect();
  const bar = document.querySelector(".bottom-bar");
  const barVisible = bar && getComputedStyle(bar).display !== "none";
  const floor = barVisible
    ? bar.getBoundingClientRect().top
    : window.innerHeight;
  const limit = floor - EDGE;
  menu.style.minWidth = `${Math.max(rect.width, 130)}px`;
  menu.style.maxHeight = "none";
  const natural = menu.scrollHeight + 2;
  const below = limit - rect.bottom - GAP;
  const above = rect.top - GAP - EDGE;
  const up = natural > below && above > below;
  const height = Math.max(
    96,
    Math.min(natural, MAX_HEIGHT, up ? above : below),
  );
  const width = menu.offsetWidth;
  const left = align === "end" ? rect.right - width : rect.left;
  menu.style.maxHeight = `${height}px`;
  menu.style.left = `${Math.max(EDGE, Math.min(left, window.innerWidth - width - EDGE))}px`;
  menu.style.top = `${up ? rect.top - GAP - height : rect.bottom + GAP}px`;
  menu.dataset.side = up ? "up" : "down";
}

export function useDropdown(align: "start" | "end" = "start") {
  const open = ref(false);
  const anchor = ref<HTMLElement | null>(null);
  const menu = ref<HTMLElement | null>(null);
  let release: (() => void) | null = null;

  const items = () => [
    ...(menu.value?.querySelectorAll<HTMLElement>("button") ?? []),
  ];
  function close(refocus = false) {
    open.value = false;
    if (refocus) anchor.value?.focus();
  }
  const reposition = () => {
    if (anchor.value && menu.value) place(anchor.value, menu.value, align);
  };
  function onPointer(event: Event) {
    const target = event.target as Node;
    if (anchor.value?.contains(target) || menu.value?.contains(target)) return;
    close();
  }
  function onKey(event: KeyboardEvent) {
    const list = items();
    if (event.key === "Tab") return close(true);
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step || list.length === 0) return;
    event.preventDefault();
    const at = list.indexOf(document.activeElement as HTMLElement);
    const next = at < 0 ? (step > 0 ? 0 : list.length - 1) : at + step;
    list[(next + list.length) % list.length].focus();
  }
  function detach() {
    release?.();
    release = null;
    document.removeEventListener("pointerdown", onPointer, true);
    window.removeEventListener("resize", reposition);
    window.removeEventListener("scroll", reposition, true);
    menu.value?.removeEventListener("keydown", onKey);
    anchor.value?.removeEventListener("keydown", onKey);
  }
  watch(open, async (value) => {
    if (!value) return detach();
    release = pushLayer(() => close(true));
    await nextTick();
    if (!open.value) return;
    reposition();
    document.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    menu.value?.addEventListener("keydown", onKey);
    anchor.value?.addEventListener("keydown", onKey);
  });
  onBeforeUnmount(detach);
  return { open, anchor, menu, close, reposition };
}
