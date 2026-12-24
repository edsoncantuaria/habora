<script setup lang="ts">
const props = defineProps<{
  modelValue: string;
  mask: (value: string) => string;
}>();
const emit = defineEmits<{ "update:modelValue": [string] }>();

function onInput(event: Event) {
  const input = event.target as HTMLInputElement;
  const raw = input.value;
  // Apagando, não remascara: senão o separador volta e o cursor não anda.
  const deleting = (event as InputEvent).inputType?.startsWith("delete");
  const atEnd = input.selectionStart === raw.length;
  const next = deleting && !atEnd ? raw : props.mask(raw);
  if (next !== raw) {
    const typed = raw.slice(0, input.selectionStart ?? raw.length);
    const keep = typed.replace(/\D/g, "").length;
    input.value = next;
    if (!atEnd) {
      let at = 0;
      for (let seen = 0; at < next.length && seen < keep; at++)
        if (/\d/.test(next[at])) seen++;
      input.setSelectionRange(at, at);
    }
  }
  emit("update:modelValue", next);
}
</script>
<template>
  <input :value="modelValue" @input="onInput" />
</template>
