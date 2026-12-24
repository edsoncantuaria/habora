/** Pilha de camadas abertas (modal, menu, seletor): Esc fecha só a de cima. */
const stack: (() => void)[] = [];

window.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || stack.length === 0) return;
  event.preventDefault();
  stack[stack.length - 1]();
});

export function pushLayer(close: () => void): () => void {
  stack.push(close);
  return () => {
    const index = stack.indexOf(close);
    if (index >= 0) stack.splice(index, 1);
  };
}
