<script setup lang="ts">
import { tipState } from "../tooltip";
</script>
<template>
  <Transition name="tip">
    <div
      v-if="tipState.owner"
      class="tip"
      :class="`tip-${tipState.side}`"
      role="tooltip"
      :style="{ left: `${tipState.x}px`, top: `${tipState.y}px` }"
    >
      {{ tipState.text }}
    </div>
  </Transition>
</template>
