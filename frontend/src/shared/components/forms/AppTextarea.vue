<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useId, watch } from 'vue';
import AppFormField from '@/shared/components/forms/AppFormField.vue';

const props = withDefaults(
  defineProps<{
    label?: string;
    placeholder?: string;
    error?: string;
    help?: string;
    required?: boolean;
    disabled?: boolean;
    rows?: number;
    maxlength?: number;
    id?: string;
    /** Grow with the content up to this many rows. */
    maxRows?: number;
    /** Borderless field for use inside a custom composer chrome. */
    flush?: boolean;
  }>(),
  { rows: 3, maxRows: 10 },
);
const model = defineModel<string | null>();
const autoId = useId();
const fieldId = computed(() => props.id ?? autoId);
const el = ref<HTMLTextAreaElement | null>(null);
const count = computed(() => (model.value ?? '').length);

function resize() {
  const area = el.value;
  if (!area) return;
  const line = parseFloat(getComputedStyle(area).lineHeight) || 20;
  area.style.height = 'auto';
  area.style.height = `${Math.min(area.scrollHeight + 2, line * props.maxRows + 18)}px`;
}

watch(model, () => void nextTick(resize));
onMounted(resize);

/** Insert text at the caret (or append). Used by emoji pickers and similar. */
function insertText(text: string) {
  const area = el.value;
  const current = model.value ?? '';
  if (!area) {
    model.value = current + text;
    return;
  }
  const start = area.selectionStart ?? current.length;
  const end = area.selectionEnd ?? current.length;
  const next = current.slice(0, start) + text + current.slice(end);
  const max = props.maxlength;
  model.value = max != null ? next.slice(0, max) : next;
  void nextTick(() => {
    const pos = Math.min(start + text.length, model.value?.length ?? 0);
    area.focus();
    area.setSelectionRange(pos, pos);
    resize();
  });
}

defineExpose({ insertText, focus: () => el.value?.focus() });
</script>

<template>
  <AppFormField :id="fieldId" :label="label" :error="error" :help="help" :required="required">
    <template #default="{ describedby, invalid }">
      <div class="relative">
        <textarea
          :id="fieldId"
          ref="el"
          :value="model ?? ''"
          :rows="rows"
          :maxlength="maxlength"
          :placeholder="placeholder"
          :required="required"
          :disabled="disabled"
          :aria-invalid="invalid || undefined"
          :aria-describedby="describedby"
          :class="[
            'resize-none leading-relaxed',
            flush
              ? 'block w-full border-0 bg-transparent px-3 py-3 text-sm text-fg shadow-none outline-none placeholder:text-fg-subtle focus:ring-0'
              : 'input-base',
            maxlength && 'pb-6',
            !flush && invalid && 'input-invalid',
          ]"
          @input="model = ($event.target as HTMLTextAreaElement).value"
        />
        <span
          v-if="maxlength"
          :class="['pointer-events-none absolute end-3 bottom-2 text-2xs tabular-nums', count >= maxlength ? 'text-danger-fg' : 'text-fg-subtle']"
          aria-hidden="true"
        >
          {{ count }} / {{ maxlength }}
        </span>
      </div>
    </template>
  </AppFormField>
</template>
