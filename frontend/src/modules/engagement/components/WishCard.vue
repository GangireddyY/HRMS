<script setup lang="ts">
import type { WishItem } from '@/modules/engagement/types';
import { wishTitleText } from '@/modules/engagement/wish-display';
import { AppAvatar, AppBadge } from '@/shared/components';
import { formatDate, timeAgo } from '@/shared/utils/format';

defineProps<{ wish: WishItem }>();
</script>

<template>
  <article class="card flex h-full flex-col overflow-hidden">
    <div
      :class="[
        'relative px-4 pb-4 pt-5',
        wish.kind === 'BIRTHDAY' && 'bg-gradient-to-br from-rose-500/15 via-amber-400/10 to-transparent',
        wish.kind === 'WORK_ANNIVERSARY' && 'bg-gradient-to-br from-violet-500/15 via-sky-400/10 to-transparent',
        wish.kind === 'FESTIVAL' && 'bg-gradient-to-br from-amber-500/20 via-orange-400/10 to-transparent',
      ]"
    >
      <AppBadge class="absolute end-3 top-3" size="sm" tone="brand">{{ formatDate(wish.occasionDate) }}</AppBadge>
      <img
        v-if="wish.imageUrl"
        :src="wish.imageUrl"
        alt=""
        class="h-12 w-12 rounded-full object-cover ring-1 ring-line/50"
      />
      <span v-else class="text-3xl" aria-hidden="true">{{ wish.emoji }}</span>
      <h3 class="mt-3 text-sm font-semibold text-fg">{{ wishTitleText(wish.title, wish.emoji) }}</h3>
      <p class="mt-1 text-sm leading-relaxed text-fg-muted">{{ wish.message }}</p>
    </div>
    <footer class="mt-auto flex items-center gap-2 border-t border-line/70 px-4 py-3">
      <AppAvatar v-if="wish.employee" :name="wish.employee.name" :src="wish.employee.avatarUrl" size="xs" />
      <div class="min-w-0 flex-1">
        <p v-if="wish.employee" class="truncate text-xs font-medium text-fg">{{ wish.employee.name }}</p>
        <p v-else-if="wish.festivalLabel" class="truncate text-xs font-medium text-fg">{{ wish.festivalLabel }} · everyone</p>
        <p class="text-2xs text-fg-subtle">Sent {{ timeAgo(wish.createdAt) }}</p>
      </div>
    </footer>
  </article>
</template>
