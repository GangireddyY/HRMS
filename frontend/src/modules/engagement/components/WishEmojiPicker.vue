<script setup lang="ts">
import { computed, ref } from 'vue';
import { Smile, X } from '@lucide/vue';
import { WISH_EMOJI_CATEGORIES } from '@/modules/engagement/emoji-data';

/** Inline WhatsApp-style emoji panel (expands under the wish field — no floating overlay). */
const props = withDefaults(defineProps<{ toggleLabel?: string; hideLabel?: string }>(), {
  toggleLabel: 'Add emoji',
  hideLabel: 'Hide emojis',
});
const open = defineModel<boolean>('open', { default: false });
const emit = defineEmits<{ pick: [emoji: string] }>();

const category = ref<(typeof WISH_EMOJI_CATEGORIES)[number]['id']>('smileys');
const active = computed(() => WISH_EMOJI_CATEGORIES.find((c) => c.id === category.value) ?? WISH_EMOJI_CATEGORIES[0]!);

function pick(emoji: string) {
  emit('pick', emoji);
}
</script>

<template>
  <div class="overflow-hidden rounded-b-xl border-t border-line/70 bg-surface-2/40">
    <div class="flex items-center justify-between gap-2 px-3 py-2">
      <button
        type="button"
        class="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-fg-muted transition hover:bg-surface hover:text-fg"
        :aria-expanded="open"
        @click="open = !open"
      >
        <Smile :size="14" aria-hidden="true" />
        {{ open ? props.hideLabel : props.toggleLabel }}
      </button>
      <button
        v-if="open"
        type="button"
        class="inline-flex h-7 w-7 items-center justify-center rounded-md text-fg-muted transition hover:bg-surface hover:text-fg"
        aria-label="Close emoji picker"
        @click="open = false"
      >
        <X :size="14" aria-hidden="true" />
      </button>
    </div>

    <div v-if="open" class="border-t border-line/60 bg-surface" role="dialog" aria-label="Emoji picker">
      <div class="flex gap-0.5 overflow-x-auto px-2 py-1.5" role="tablist" aria-label="Emoji categories">
        <button
          v-for="c in WISH_EMOJI_CATEGORIES"
          :key="c.id"
          type="button"
          role="tab"
          :aria-selected="category === c.id"
          :title="c.label"
          :class="[
            'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-base transition',
            category === c.id ? 'bg-brand-500/15 ring-1 ring-brand-500/25' : 'hover:bg-surface-muted',
          ]"
          @click="category = c.id"
        >
          <span aria-hidden="true">{{ c.icon }}</span>
          <span class="sr-only">{{ c.label }}</span>
        </button>
      </div>
      <p class="px-3 pb-1 text-2xs font-medium text-fg-subtle">{{ active.label }}</p>
      <div class="grid max-h-44 grid-cols-8 gap-0.5 overflow-y-auto px-2 pb-2 sm:grid-cols-9">
        <button
          v-for="(e, i) in active.emojis"
          :key="`${category}-${i}`"
          type="button"
          class="flex h-9 items-center justify-center rounded-lg text-xl transition hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 active:scale-95"
          :aria-label="`Insert emoji`"
          @click="pick(e)"
        >
          {{ e }}
        </button>
      </div>
    </div>
  </div>
</template>
