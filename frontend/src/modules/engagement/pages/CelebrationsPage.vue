<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue';
import { Cake, Eye, ImagePlus, PartyPopper, Send, Smile, Sparkles, UserRound } from '@lucide/vue';
import type { WishKind } from '@contracts';
import { engagementApi } from '@/modules/engagement/api/engagement.api';
import WishCard from '@/modules/engagement/components/WishCard.vue';
import WishEmojiPicker from '@/modules/engagement/components/WishEmojiPicker.vue';
import WishIconCropModal from '@/modules/engagement/components/WishIconCropModal.vue';
import type { WishImageSource, WishItem, WishPerson } from '@/modules/engagement/types';
import { wishTitleText } from '@/modules/engagement/wish-display';
import {
  AppAvatar,
  AppBadge,
  AppButton,
  AppCard,
  AppErrorState,
  AppPageHeader,
  AppSkeleton,
  AppTextarea,
} from '@/shared/components';
import { useAsync } from '@/shared/composables/use-async';
import { useFeedbackStore } from '@/shared/stores/feedback.store';
import { formatDate } from '@/shared/utils/format';

/** HR Celebrations: birthday, anniversary and festival text wishes with live employee preview. */
const feedback = useFeedbackStore();
const occasions = useAsync(() => engagementApi.wishOccasions());
const recent = useAsync(() => engagementApi.wishes({ page: 1, pageSize: 8 }));
const busy = ref<string | null>(null);
const composeEl = ref<HTMLElement | null>(null);
const wishField = ref<{ insertText: (text: string) => void } | null>(null);
const emojiOpen = ref(false);
const iconEmojiOpen = ref(false);
const imageInput = ref<HTMLInputElement | null>(null);
const imageFile = ref<File | null>(null);
const imagePreviewUrl = ref<string | null>(null);
const cropOpen = ref(false);
const cropSource = ref<File | null>(null);

function insertEmoji(emoji: string) {
  wishField.value?.insertText(emoji);
  if (draft.value && draft.value.templateIndex >= 0) {
    const t = draft.value.templates[draft.value.templateIndex];
    if (draft.value.message !== t) draft.value.templateIndex = -1;
  }
}

function clearImagePreview() {
  if (imagePreviewUrl.value) URL.revokeObjectURL(imagePreviewUrl.value);
  imagePreviewUrl.value = null;
  imageFile.value = null;
}

function resetComposeExtras() {
  emojiOpen.value = false;
  iconEmojiOpen.value = false;
  cropOpen.value = false;
  cropSource.value = null;
  clearImagePreview();
  if (imageInput.value) imageInput.value.value = '';
}

const composeSubtitle = computed(() => {
  const d = draft.value;
  if (!d) return '';
  if (d.kind === 'FESTIVAL') return `${d.festivalLabel} · ${formatDate(d.occasionDate)} · everyone`;
  return `${d.employee?.name ?? 'Someone'} · ${formatDate(d.occasionDate)}${d.employee?.department ? ` · ${d.employee.department}` : ''}`;
});

const iconPreviewUrl = computed(() => {
  const d = draft.value;
  if (!d) return null;
  if (d.imageSource === 'UPLOAD') return imagePreviewUrl.value;
  if (d.imageSource === 'PROFILE') return d.employee?.avatarUrl ?? null;
  return null;
});

const canUseProfilePhoto = computed(() => !!draft.value?.employee?.avatarUrl);

type Draft = {
  key: string;
  kind: WishKind;
  message: string;
  templates: string[];
  templateIndex: number;
  emoji: string;
  title: string;
  occasionDate: string;
  employee: WishPerson | null;
  festivalKey: string | null;
  festivalLabel: string | null;
  imageSource: WishImageSource;
  sendPayload: Parameters<typeof engagementApi.sendWish>[0];
};

const draft = ref<Draft | null>(null);

function rebuildTitle(d: Draft) {
  if (d.kind === 'FESTIVAL') {
    d.title = `${d.emoji} ${d.festivalLabel ?? 'Festival'} wishes`;
    return;
  }
  const first = d.employee?.name.split(' ')[0] || d.employee?.name || 'Someone';
  if (d.kind === 'BIRTHDAY') {
    d.title = `${d.emoji} Happy birthday, ${first}!`;
    return;
  }
  const yearsMatch = d.title.match(/(\d+)-year/);
  const years = yearsMatch?.[1] ?? '';
  d.title = years ? `${d.emoji} ${years}-year anniversary — ${first}` : `${d.emoji} Anniversary — ${first}`;
}

function pickTemplate(index: number) {
  if (!draft.value) return;
  draft.value.templateIndex = index;
  draft.value.message = draft.value.templates[index] ?? '';
}

function startCustom() {
  if (!draft.value) return;
  draft.value.templateIndex = -1;
  draft.value.message = '';
}

function onMessageEdit() {
  if (!draft.value || draft.value.templateIndex < 0) return;
  if (draft.value.message !== draft.value.templates[draft.value.templateIndex]) {
    draft.value.templateIndex = -1;
  }
}

function setCardEmoji(emoji: string) {
  if (!draft.value) return;
  draft.value.emoji = emoji;
  draft.value.imageSource = 'NONE';
  clearImagePreview();
  rebuildTitle(draft.value);
  iconEmojiOpen.value = false;
}

function openIconEmoji() {
  emojiOpen.value = false;
  iconEmojiOpen.value = !iconEmojiOpen.value;
}

function useProfilePhoto() {
  if (!draft.value?.employee?.avatarUrl) return;
  draft.value.imageSource = 'PROFILE';
  clearImagePreview();
  iconEmojiOpen.value = false;
}

function clearCardImage() {
  if (!draft.value) return;
  draft.value.imageSource = 'NONE';
  clearImagePreview();
  if (imageInput.value) imageInput.value.value = '';
}

function onImagePicked(ev: Event) {
  const input = ev.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file || !draft.value) return;
  if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) {
    feedback.warning('Use a PNG, JPG or WebP image');
    input.value = '';
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    feedback.warning('Keep the image under 5 MB');
    input.value = '';
    return;
  }
  iconEmojiOpen.value = false;
  cropSource.value = file;
  cropOpen.value = true;
  input.value = '';
}

function closeCropModal() {
  cropOpen.value = false;
  cropSource.value = null;
}

function applyCroppedIcon(file: File) {
  if (!draft.value) return;
  clearImagePreview();
  imageFile.value = file;
  imagePreviewUrl.value = URL.createObjectURL(file);
  draft.value.imageSource = 'UPLOAD';
  closeCropModal();
}

const todayLabel = computed(() => {
  const d = occasions.data.value;
  if (!d) return '';
  const n =
    d.birthdays.filter((b) => b.date === d.today).length +
    d.anniversaries.filter((a) => a.date === d.today).length +
    d.festivals.filter((f) => f.date === d.today).length;
  return n ? `${n} today` : 'Nothing today — looking ahead';
});

const previewWish = computed<WishItem | null>(() => {
  const d = draft.value;
  if (!d) return null;
  return {
    id: 'preview',
    kind: d.kind,
    festivalKey: d.festivalKey,
    festivalLabel: d.festivalLabel,
    emoji: d.emoji,
    title: d.title,
    message: d.message.trim() || 'Your message will appear here…',
    occasionDate: d.occasionDate,
    imageSource: d.imageSource,
    imageUrl: iconPreviewUrl.value,
    imageFit: 'COVER',
    imageAlign: 'CENTER',
    imageSize: 'MD',
    imageZoom: 100,
    createdAt: new Date().toISOString(),
    employee: d.employee,
  };
});

async function focusCompose() {
  await nextTick();
  composeEl.value?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function baseDraft(partial: Omit<Draft, 'templateIndex' | 'imageSource'>): Draft {
  return { ...partial, templateIndex: 0, imageSource: 'NONE' };
}

function openBirthday(b: NonNullable<typeof occasions.data.value>['birthdays'][number]) {
  resetComposeExtras();
  draft.value = baseDraft({
    key: `b-${b.employee.id}`,
    kind: 'BIRTHDAY',
    message: b.templates[0] ?? '',
    templates: b.templates,
    emoji: '🎂',
    title: `🎂 Happy birthday, ${b.employee.name.split(' ')[0] || b.employee.name}!`,
    occasionDate: b.date,
    employee: b.employee,
    festivalKey: null,
    festivalLabel: null,
    sendPayload: { kind: 'BIRTHDAY', employeeId: b.employee.id },
  });
  void focusCompose();
}

function openAnniversary(a: NonNullable<typeof occasions.data.value>['anniversaries'][number]) {
  resetComposeExtras();
  draft.value = baseDraft({
    key: `a-${a.employee.id}`,
    kind: 'WORK_ANNIVERSARY',
    message: a.templates[0] ?? '',
    templates: a.templates,
    emoji: '🎉',
    title: `🎉 ${a.years}-year anniversary — ${a.employee.name.split(' ')[0] || a.employee.name}`,
    occasionDate: a.date,
    employee: a.employee,
    festivalKey: null,
    festivalLabel: null,
    sendPayload: { kind: 'WORK_ANNIVERSARY', employeeId: a.employee.id },
  });
  void focusCompose();
}

function openFestival(f: NonNullable<typeof occasions.data.value>['festivals'][number]) {
  resetComposeExtras();
  draft.value = baseDraft({
    key: `f-${f.festivalKey}`,
    kind: 'FESTIVAL',
    message: f.templates[0] ?? '',
    templates: f.templates,
    emoji: f.emoji,
    title: `${f.emoji} ${f.label} wishes`,
    occasionDate: f.date,
    employee: null,
    festivalKey: f.festivalKey,
    festivalLabel: f.label,
    sendPayload: { kind: 'FESTIVAL', festivalKey: f.festivalKey },
  });
  void focusCompose();
}

async function send() {
  const d = draft.value;
  if (!d) return;
  busy.value = d.key;
  try {
    await engagementApi.sendWish(
      {
        ...d.sendPayload,
        message: d.message,
        emoji: d.emoji,
        imageSource: d.imageSource,
      },
      d.imageSource === 'UPLOAD' ? imageFile.value : null,
    );
    feedback.success('Wish sent', 'Everyone gets a notification and it appears on the Company feed.');
    draft.value = null;
    resetComposeExtras();
    await Promise.all([occasions.run(), recent.run()]);
  } catch (e) {
    feedback.error('Could not send the wish', e);
  } finally {
    busy.value = null;
  }
}

onBeforeUnmount(() => clearImagePreview());

function relative(date: string, today: string) {
  if (date === today) return 'Today';
  const a = new Date(`${today}T00:00:00Z`).getTime();
  const b = new Date(`${date}T00:00:00Z`).getTime();
  const days = Math.round((b - a) / 86_400_000);
  if (days === 1) return 'Tomorrow';
  if (days < 14) return `In ${days} days`;
  if (days < 45) return `In ${Math.round(days / 7)} weeks`;
  return formatDate(date);
}
</script>

<template>
  <div class="w-full space-y-5">
    <AppPageHeader title="Celebrations" :description="`Warm birthday, anniversary and festival wishes — Diwali, Holi, Eid, Christmas and more. ${todayLabel}.`">
      <template #actions>
        <AppButton variant="secondary" :icon="Sparkles" to="/me/engagement?tab=wishes">Open company wishes</AppButton>
      </template>
    </AppPageHeader>

    <AppSkeleton v-if="occasions.loading.value && !occasions.data.value" :lines="8" />
    <AppErrorState v-else-if="occasions.error.value" :error="occasions.error.value" @retry="occasions.run" />
    <template v-else-if="occasions.data.value">
      <AppCard title="Birthdays" :icon="Cake" description="People with a birthday in the next two weeks." :padded="false">
        <div v-if="!occasions.data.value.birthdays.length" class="flex items-start gap-3 px-5 py-4">
          <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-fg-muted">
            <Cake :size="16" aria-hidden="true" />
          </div>
          <div class="min-w-0">
            <p class="text-sm font-medium text-fg">No birthdays in the next two weeks</p>
            <p class="mt-0.5 text-xs text-fg-muted">People with a date of birth on their profile appear here.</p>
          </div>
        </div>
        <ul v-else class="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
          <li v-for="b in occasions.data.value.birthdays" :key="`b-${b.employee.id}-${b.date}`" class="flex flex-col overflow-hidden rounded-xl ring-1 ring-line/70">
            <div class="flex flex-1 flex-col bg-gradient-to-br from-rose-500/15 via-amber-400/10 to-transparent p-4">
              <div class="flex items-start gap-3">
                <AppAvatar :name="b.employee.name" :src="b.employee.avatarUrl" size="md" />
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <p class="truncate text-sm font-semibold text-fg">{{ b.employee.name }}</p>
                    <AppBadge size="sm" :tone="b.date === occasions.data.value.today ? 'success' : 'neutral'">{{ relative(b.date, occasions.data.value.today) }}</AppBadge>
                    <AppBadge v-if="b.sent" size="sm" tone="info">Sent</AppBadge>
                  </div>
                  <p class="mt-0.5 text-xs text-fg-muted">{{ formatDate(b.date) }} · turns {{ b.years }} · {{ b.employee.department || '—' }}</p>
                </div>
              </div>
              <div class="mt-auto pt-3">
                <AppButton v-if="!b.sent" class="w-full sm:w-auto" size="sm" :icon="PartyPopper" @click="openBirthday(b)">Wish happy birthday</AppButton>
                <p v-else class="text-xs text-fg-subtle">Wish already sent for this date.</p>
              </div>
            </div>
          </li>
        </ul>
      </AppCard>

      <AppCard title="Work anniversaries" :icon="PartyPopper" description="First completed year and beyond in the next two weeks." :padded="false">
        <div v-if="!occasions.data.value.anniversaries.length" class="flex items-start gap-3 px-5 py-4">
          <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-fg-muted">
            <PartyPopper :size="16" aria-hidden="true" />
          </div>
          <div class="min-w-0">
            <p class="text-sm font-medium text-fg">No work anniversaries soon</p>
            <p class="mt-0.5 text-xs text-fg-muted">First completed year and beyond show up here.</p>
          </div>
        </div>
        <ul v-else class="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
          <li v-for="a in occasions.data.value.anniversaries" :key="`a-${a.employee.id}-${a.date}`" class="flex flex-col overflow-hidden rounded-xl ring-1 ring-line/70">
            <div class="flex flex-1 flex-col bg-gradient-to-br from-violet-500/15 via-sky-400/10 to-transparent p-4">
              <div class="flex items-start gap-3">
                <AppAvatar :name="a.employee.name" :src="a.employee.avatarUrl" size="md" />
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <p class="truncate text-sm font-semibold text-fg">{{ a.employee.name }}</p>
                    <AppBadge size="sm" tone="violet">{{ a.years }} yr</AppBadge>
                    <AppBadge size="sm" :tone="a.date === occasions.data.value.today ? 'success' : 'neutral'">{{ relative(a.date, occasions.data.value.today) }}</AppBadge>
                    <AppBadge v-if="a.sent" size="sm" tone="info">Sent</AppBadge>
                  </div>
                  <p class="mt-0.5 text-xs text-fg-muted">{{ formatDate(a.date) }} · {{ a.employee.department || '—' }}</p>
                </div>
              </div>
              <div class="mt-auto pt-3">
                <AppButton v-if="!a.sent" class="w-full sm:w-auto" size="sm" :icon="Sparkles" @click="openAnniversary(a)">Celebrate anniversary</AppButton>
                <p v-else class="text-xs text-fg-subtle">Wish already sent for this date.</p>
              </div>
            </div>
          </li>
        </ul>
      </AppCard>

      <AppCard title="Festivals" :icon="Sparkles" description="Diwali, Holi, Eid, Christmas, New Year, Republic Day, Independence Day and Gandhi Jayanti." :padded="false">
        <ul v-if="occasions.data.value.festivals.length" class="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
          <li v-for="f in occasions.data.value.festivals" :key="`f-${f.festivalKey}-${f.date}`" class="flex flex-col overflow-hidden rounded-xl ring-1 ring-line/70">
            <div class="flex flex-1 flex-col bg-gradient-to-br from-amber-500/20 via-orange-400/10 to-transparent p-4">
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <p class="text-2xl leading-none" aria-hidden="true">{{ f.emoji }}</p>
                  <p class="mt-2 truncate text-sm font-semibold text-fg">{{ f.label }}</p>
                  <p class="mt-0.5 text-xs text-fg-muted">{{ f.blurb }} · {{ formatDate(f.date) }} · {{ relative(f.date, occasions.data.value.today) }}</p>
                </div>
                <AppBadge v-if="f.sent" size="sm" tone="info">Sent</AppBadge>
              </div>
              <div class="mt-auto pt-3">
                <AppButton v-if="!f.sent" class="w-full sm:w-auto" size="sm" :icon="Send" @click="openFestival(f)">Send festival wishes</AppButton>
                <p v-else class="text-xs text-fg-subtle">Wish already sent for this date.</p>
              </div>
            </div>
          </li>
        </ul>
        <div v-else class="flex items-start gap-3 px-5 py-4">
          <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-fg-muted">
            <Sparkles :size="16" aria-hidden="true" />
          </div>
          <div class="min-w-0">
            <p class="text-sm font-medium text-fg">No upcoming festivals</p>
            <p class="mt-0.5 text-xs text-fg-muted">Festival dates will appear here when the calendar has them.</p>
          </div>
        </div>
      </AppCard>
    </template>

    <div ref="composeEl">
      <AppCard
        v-if="draft && previewWish"
        title="Compose & preview"
        description="Write the wish, add emojis if you like, then confirm the preview before sending."
      >
        <div class="grid items-start gap-6 lg:grid-cols-2">
          <div class="space-y-4">
            <div class="space-y-2 rounded-xl bg-surface-2/70 px-3 py-2.5 ring-1 ring-line/60">
              <div class="flex items-start gap-3">
                <div class="relative shrink-0">
                  <img
                    v-if="iconPreviewUrl"
                    :src="iconPreviewUrl"
                    alt=""
                    class="h-10 w-10 rounded-full object-cover ring-1 ring-line/60"
                  />
                  <span
                    v-else
                    class="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-xl ring-1 ring-line/60"
                    aria-hidden="true"
                  >{{ draft.emoji }}</span>
                </div>
                <div class="min-w-0 flex-1">
                  <p class="truncate text-sm font-semibold text-fg">{{ wishTitleText(draft.title, draft.emoji) }}</p>
                  <p class="truncate text-xs text-fg-muted">{{ composeSubtitle }}</p>
                </div>
                <AppBadge size="sm" :tone="draft.kind === 'BIRTHDAY' ? 'success' : draft.kind === 'FESTIVAL' ? 'warning' : 'violet'">
                  {{ draft.kind === 'BIRTHDAY' ? 'Birthday' : draft.kind === 'FESTIVAL' ? 'Festival' : 'Anniversary' }}
                </AppBadge>
              </div>
              <div class="flex flex-wrap items-center gap-1.5 border-t border-line/50 pt-2">
                <span class="me-1 text-2xs font-medium text-fg-subtle">Card icon</span>
                <button
                  type="button"
                  class="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-fg-muted transition hover:bg-surface hover:text-fg"
                  :class="iconEmojiOpen && draft.imageSource === 'NONE' ? 'bg-surface text-fg ring-1 ring-line/70' : ''"
                  @click="openIconEmoji"
                >
                  <Smile :size="13" aria-hidden="true" />
                  Emoji
                </button>
                <button
                  type="button"
                  class="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-fg-muted transition hover:bg-surface hover:text-fg"
                  :class="draft.imageSource === 'UPLOAD' ? 'bg-surface text-fg ring-1 ring-line/70' : ''"
                  @click="imageInput?.click()"
                >
                  <ImagePlus :size="13" aria-hidden="true" />
                  Upload
                </button>
                <button
                  v-if="canUseProfilePhoto"
                  type="button"
                  class="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-fg-muted transition hover:bg-surface hover:text-fg"
                  :class="draft.imageSource === 'PROFILE' ? 'bg-surface text-fg ring-1 ring-line/70' : ''"
                  @click="useProfilePhoto"
                >
                  <UserRound :size="13" aria-hidden="true" />
                  Photo
                </button>
                <button
                  v-if="draft.imageSource !== 'NONE'"
                  type="button"
                  class="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-fg-muted transition hover:bg-surface hover:text-fg"
                  @click="clearCardImage"
                >
                  Clear
                </button>
                <input
                  ref="imageInput"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  class="sr-only"
                  @change="onImagePicked"
                />
              </div>
              <div v-if="iconEmojiOpen" class="overflow-hidden rounded-lg ring-1 ring-line/60">
                <WishEmojiPicker
                  v-model:open="iconEmojiOpen"
                  toggle-label="Pick icon emoji"
                  hide-label="Hide"
                  @pick="setCardEmoji"
                />
              </div>
            </div>

            <div>
              <p class="mb-1.5 text-xs font-medium text-fg-muted">Quick templates</p>
              <div class="flex flex-wrap gap-1.5">
                <button
                  v-for="(_, i) in draft.templates"
                  :key="i"
                  type="button"
                  :class="[
                    'rounded-full px-2.5 py-1 text-xs font-medium transition ring-1',
                    draft.templateIndex === i
                      ? 'bg-brand-500/15 text-fg ring-brand-500/30'
                      : 'bg-surface text-fg-muted ring-line/70 hover:text-fg hover:ring-line',
                  ]"
                  @click="pickTemplate(i)"
                >
                  {{ i + 1 }}
                </button>
                <button
                  type="button"
                  :class="[
                    'rounded-full px-2.5 py-1 text-xs font-medium transition ring-1',
                    draft.templateIndex < 0
                      ? 'bg-brand-500/15 text-fg ring-brand-500/30'
                      : 'bg-surface text-fg-muted ring-line/70 hover:text-fg hover:ring-line',
                  ]"
                  @click="startCustom"
                >
                  Custom
                </button>
              </div>
            </div>

            <div class="overflow-hidden rounded-xl bg-surface ring-1 ring-line-control focus-within:ring-2 focus-within:ring-brand-500/30">
              <label class="sr-only" for="celebration-wish">Wish message</label>
              <AppTextarea
                id="celebration-wish"
                ref="wishField"
                v-model="draft.message"
                flush
                :rows="5"
                :max-rows="8"
                maxlength="1000"
                :placeholder="draft.templateIndex < 0 ? 'Write a warm wish…' : 'Edit the template or add emojis…'"
                @update:model-value="onMessageEdit"
              />
              <WishEmojiPicker v-model:open="emojiOpen" @pick="insertEmoji" />
            </div>

            <div class="flex flex-wrap justify-end gap-2">
              <AppButton size="sm" variant="ghost" @click="draft = null; resetComposeExtras()">Cancel</AppButton>
              <AppButton size="sm" :icon="Send" :loading="busy === draft.key" :disabled="!draft.message.trim()" @click="send">
                {{ draft.kind === 'FESTIVAL' ? 'Send to company' : 'Send wish' }}
              </AppButton>
            </div>
          </div>

          <div class="space-y-4 lg:sticky lg:top-4">
            <div class="overflow-hidden rounded-xl ring-1 ring-line/60">
              <div class="flex items-center gap-1.5 border-b border-line/60 bg-surface-2/80 px-3 py-2">
                <Eye :size="14" class="text-fg-muted" aria-hidden="true" />
                <p class="text-xs font-semibold text-fg-muted">How others see it</p>
              </div>
              <div class="space-y-4 bg-surface p-3 sm:p-4">
                <div class="space-y-1.5">
                  <p class="text-2xs font-medium uppercase tracking-wide text-fg-subtle">Home</p>
                  <div class="overflow-hidden rounded-xl bg-gradient-to-r from-amber-500/20 via-rose-400/15 to-violet-500/15 p-3.5 ring-1 ring-line/50">
                    <div class="flex items-start gap-3">
                      <img
                        v-if="previewWish.imageUrl"
                        :src="previewWish.imageUrl"
                        alt=""
                        class="h-10 w-10 shrink-0 rounded-full object-cover ring-1 ring-line/50"
                      />
                      <span v-else class="shrink-0 text-2xl" aria-hidden="true">{{ previewWish.emoji }}</span>
                      <div class="min-w-0 flex-1">
                        <p class="text-sm font-semibold text-fg">{{ wishTitleText(previewWish.title, previewWish.emoji) }}</p>
                        <p class="mt-0.5 text-sm leading-snug text-fg-muted">{{ previewWish.message }}</p>
                        <span class="mt-2 inline-flex rounded-md bg-surface/90 px-2 py-0.5 text-2xs font-medium text-fg-muted ring-1 ring-line/50">See all wishes</span>
                      </div>
                    </div>
                  </div>
                </div>
                <div class="space-y-1.5">
                  <p class="text-2xs font-medium uppercase tracking-wide text-fg-subtle">Company · Wishes</p>
                  <WishCard :wish="previewWish" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </AppCard>
    </div>

    <AppCard title="Recently sent" description="These also show on My Workspace → Company → Wishes." :padded="false">
      <AppSkeleton v-if="recent.loading.value && !recent.data.value" class="p-5" :lines="3" />
      <div v-else-if="recent.data.value?.items.length" class="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
        <WishCard v-for="w in recent.data.value.items" :key="w.id" :wish="w" />
      </div>
      <div v-else class="flex items-start gap-3 px-5 py-4">
        <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-fg-muted">
          <PartyPopper :size="16" aria-hidden="true" />
        </div>
        <div class="min-w-0">
          <p class="text-sm font-medium text-fg">No wishes sent yet</p>
          <p class="mt-0.5 text-xs text-fg-muted">Send a birthday or festival greeting above.</p>
        </div>
      </div>
    </AppCard>

    <WishIconCropModal :open="cropOpen" :file="cropSource" @close="closeCropModal" @confirm="applyCroppedIcon" />
  </div>
</template>
