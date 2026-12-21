<script setup lang="ts">
import { ref } from "vue";
import { t } from "../i18n";
import { initials } from "../ui";

const props = defineProps<{
  modelValue: string;
  name: string;
  round?: boolean;
}>();
const emit = defineEmits<{ "update:modelValue": [string] }>();
const input = ref<HTMLInputElement | null>(null);
const error = ref("");
const photoErrorId = `photo-error-${Math.random().toString(36).slice(2, 8)}`;

function onFile(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) return;
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
    error.value = t("photoFormat");
    return;
  }
  error.value = "";
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 720 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas
        .getContext("2d")
        ?.drawImage(img, 0, 0, canvas.width, canvas.height);
      emit("update:modelValue", canvas.toDataURL("image/jpeg", 0.82));
    };
    img.src = String(reader.result);
  };
  reader.readAsDataURL(file);
}
</script>
<template>
  <div class="photo-field">
    <div class="photo-preview" :class="{ round }">
      <img v-if="modelValue" :src="modelValue" :alt="name" />
      <span v-else>{{ initials(name || "M") }}</span>
    </div>
    <div class="photo-actions">
      <button
        type="button"
        class="btn ghost"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="error ? photoErrorId : undefined"
        @click="input?.click()"
      >
        {{ t("choosePhoto") }}
      </button>
      <button
        v-if="modelValue"
        type="button"
        class="btn link danger"
        @click="emit('update:modelValue', '')"
      >
        {{ t("removePhoto") }}
      </button>
    </div>
    <p v-if="error" :id="photoErrorId" class="field-error" role="alert">
      {{ error }}
    </p>
    <input
      ref="input"
      type="file"
      accept="image/png,image/jpeg,image/webp"
      class="visually-hidden"
      tabindex="-1"
      aria-hidden="true"
      @change="onFile"
    />
  </div>
</template>
