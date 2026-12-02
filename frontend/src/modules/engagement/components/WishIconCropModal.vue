<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { AppButton, AppModal } from '@/shared/components';

/** Circular crop preview — drag to pan, zoom to fit the card icon before upload. */
const props = defineProps<{ open: boolean; file: File | null }>();
const emit = defineEmits<{ close: []; confirm: [file: File] }>();

const VIEW = 220;
const EXPORT = 512;

const sourceUrl = ref<string | null>(null);
const img = ref<HTMLImageElement | null>(null);
const ready = ref(false);
const exporting = ref(false);
const zoom = ref(100);
const pan = reactive({ x: 0, y: 0 });
const drag = reactive({ active: false, startX: 0, startY: 0, originX: 0, originY: 0 });

const baseScale = computed(() => {
  const el = img.value;
  if (!el?.naturalWidth) return 1;
  return Math.max(VIEW / el.naturalWidth, VIEW / el.naturalHeight);
});

const scale = computed(() => baseScale.value * (zoom.value / 100));

const drawSize = computed(() => {
  const el = img.value;
  if (!el) return { w: 0, h: 0 };
  return { w: el.naturalWidth * scale.value, h: el.naturalHeight * scale.value };
});

const maxPan = computed(() => ({
  x: Math.max(0, (drawSize.value.w - VIEW) / 2),
  y: Math.max(0, (drawSize.value.h - VIEW) / 2),
}));

function clampPan() {
  pan.x = Math.min(maxPan.value.x, Math.max(-maxPan.value.x, pan.x));
  pan.y = Math.min(maxPan.value.y, Math.max(-maxPan.value.y, pan.y));
}

const imageStyle = computed(() => ({
  width: `${drawSize.value.w}px`,
  height: `${drawSize.value.h}px`,
  transform: `translate(calc(-50% + ${pan.x}px), calc(-50% + ${pan.y}px))`,
}));

function revoke() {
  if (sourceUrl.value) URL.revokeObjectURL(sourceUrl.value);
  sourceUrl.value = null;
  img.value = null;
  ready.value = false;
}

function resetView() {
  zoom.value = 100;
  pan.x = 0;
  pan.y = 0;
}

async function loadFile(file: File) {
  revoke();
  resetView();
  const url = URL.createObjectURL(file);
  sourceUrl.value = url;
  const image = new Image();
  image.decoding = 'async';
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error('Could not read image'));
    image.src = url;
  });
  img.value = image;
  ready.value = true;
  clampPan();
}

watch(
  () => [props.open, props.file] as const,
  ([open, file]) => {
    if (open && file) void loadFile(file).catch(() => emit('close'));
    if (!open) revoke();
  },
  { immediate: true },
);

onBeforeUnmount(revoke);

watch(zoom, () => clampPan());

function onPointerDown(e: PointerEvent) {
  if (!ready.value) return;
  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  drag.active = true;
  drag.startX = e.clientX;
  drag.startY = e.clientY;
  drag.originX = pan.x;
  drag.originY = pan.y;
}

function onPointerMove(e: PointerEvent) {
  if (!drag.active) return;
  pan.x = drag.originX + (e.clientX - drag.startX);
  pan.y = drag.originY + (e.clientY - drag.startY);
  clampPan();
}

function onPointerUp() {
  drag.active = false;
}

async function confirm() {
  const el = img.value;
  if (!el || !props.file || exporting.value) return;
  exporting.value = true;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = EXPORT;
    canvas.height = EXPORT;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');

    const s = scale.value;
    const left = VIEW / 2 - drawSize.value.w / 2 + pan.x;
    const top = VIEW / 2 - drawSize.value.h / 2 + pan.y;
    const ratio = EXPORT / VIEW;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, EXPORT, EXPORT);
    ctx.drawImage(el, left * ratio, top * ratio, el.naturalWidth * s * ratio, el.naturalHeight * s * ratio);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
    if (!blob) throw new Error('Export failed');
    const name = props.file.name.replace(/\.[^.]+$/, '') || 'wish-icon';
    emit('confirm', new File([blob], `${name}-icon.jpg`, { type: 'image/jpeg' }));
  } finally {
    exporting.value = false;
  }
}
</script>

<template>
  <AppModal
    :open="open"
    title="Fit card icon"
    description="Drag to move, zoom to fill the circle — this is how it appears on wishes."
    size="sm"
    dialog
    :guide="false"
    :guard-changes="false"
    @close="emit('close')"
  >
    <div class="space-y-4">
      <div class="flex justify-center">
        <div
          class="relative touch-none overflow-hidden rounded-full bg-surface-muted ring-2 ring-line shadow-inner"
          :style="{ width: `${VIEW}px`, height: `${VIEW}px` }"
          :class="drag.active ? 'cursor-grabbing' : 'cursor-grab'"
          role="img"
          aria-label="Card icon crop preview. Drag to reposition."
          @pointerdown="onPointerDown"
          @pointermove="onPointerMove"
          @pointerup="onPointerUp"
          @pointercancel="onPointerUp"
        >
          <img
            v-if="sourceUrl && ready"
            :src="sourceUrl"
            alt=""
            draggable="false"
            class="pointer-events-none absolute left-1/2 top-1/2 max-w-none select-none"
            :style="imageStyle"
          />
          <div v-else class="grid h-full place-items-center text-xs text-fg-muted">Loading…</div>
        </div>
      </div>

      <div class="space-y-1.5">
        <div class="flex items-center justify-between text-xs text-fg-muted">
          <label for="wish-icon-zoom">Zoom</label>
          <span>{{ zoom }}%</span>
        </div>
        <input
          id="wish-icon-zoom"
          v-model.number="zoom"
          type="range"
          min="100"
          max="250"
          step="5"
          class="w-full accent-brand-500"
          :disabled="!ready"
        />
      </div>
    </div>

    <template #footer>
      <AppButton variant="secondary" @click="emit('close')">Cancel</AppButton>
      <AppButton :loading="exporting" :disabled="!ready" @click="confirm">Use image</AppButton>
    </template>
  </AppModal>
</template>
