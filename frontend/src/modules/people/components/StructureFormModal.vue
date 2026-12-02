<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { LocateFixed } from '@lucide/vue';
import { currentPosition } from '@/core/native/native';
import { structureApi, type StructureKind } from '@/modules/people/api/people.api';
import type { CostCenter, Department, Designation, Grade, Location } from '@/modules/people/types';
import { AppAlert, AppButton, AppInput, AppModal, AppSelect, AppSwitch, AppTextarea } from '@/shared/components';
import { useFormErrors } from '@/shared/composables/use-form-errors';
import { useFeedbackStore } from '@/shared/stores/feedback.store';
import { COUNTRY_OPTIONS, timezoneOptions } from '@/shared/utils/options';
import { placeFromCoords } from '@/shared/utils/reverse-geocode';

type Row = Department | Designation | Location | Grade | CostCenter;

const props = defineProps<{ open: boolean; kind: StructureKind; row: Row | null; departments: Department[] }>();
const emit = defineEmits<{ close: []; saved: [] }>();

const LABELS: Record<StructureKind, string> = { departments: 'department', designations: 'designation', locations: 'location', grades: 'grade', 'cost-centers': 'cost center' };
const { fieldErrors, formError, handle, reset } = useFormErrors();
const saving = ref(false);
const form = reactive({
  name: '',
  code: '',
  parentId: null as string | null,
  description: '',
  level: '' as string | number,
  addressLine1: '',
  city: '',
  state: '',
  country: null as string | null,
  timezone: null as string | null,
  latitude: '' as string | number,
  longitude: '' as string | number,
  geofenceRadiusM: '' as string | number,
  /** One network per line. */
  allowedNetworks: '',
  punchPhotoRequired: false,
  isActive: true,
});

watch(
  () => [props.open, props.row] as const,
  ([open, row]) => {
    if (!open) return;
    reset();
    const r = (row ?? {}) as Partial<Department & Designation & Location>;
    Object.assign(form, {
      name: r.name ?? '',
      code: r.code ?? '',
      parentId: r.parentId ?? null,
      description: r.description ?? '',
      level: r.level ?? '',
      addressLine1: r.addressLine1 ?? '',
      city: r.city ?? '',
      state: r.state ?? '',
      country: r.country ?? null,
      timezone: r.timezone ?? null,
      latitude: r.latitude ?? '',
      longitude: r.longitude ?? '',
      geofenceRadiusM: r.geofenceRadiusM ?? '',
      allowedNetworks: (r.allowedNetworks ?? []).join('\n'),
      punchPhotoRequired: r.punchPhotoRequired ?? false,
      isActive: r.isActive ?? true,
    });
  },
  { immediate: true },
);

const title = computed(() => `${props.row ? 'Edit' : 'New'} ${LABELS[props.kind]}`);
const parentOptions = computed(() => props.departments.filter((d) => d.id !== props.row?.id).map((d) => ({ value: d.id, label: d.name })));
const timezones = computed(() => timezoneOptions(form.timezone ?? undefined));

function body(): Record<string, unknown> {
  const common = { name: form.name, isActive: form.isActive };
  if (props.kind === 'departments') return { ...common, code: form.code, parentId: form.parentId, description: form.description };
  if (props.kind === 'designations') return { ...common, level: form.level === '' ? null : Number(form.level), description: form.description };
  if (props.kind === 'grades') return { ...common, code: form.code, level: form.level === '' ? null : Number(form.level), description: form.description };
  if (props.kind === 'cost-centers') return { ...common, code: form.code, description: form.description };
  const num = (v: string | number) => (v === '' || v === null ? null : Number(v));
  const networks = form.allowedNetworks
    .split(/[\n,]/)
    .map((v) => v.trim())
    .filter(Boolean);
  return {
    ...common,
    code: form.code,
    addressLine1: form.addressLine1,
    city: form.city,
    state: form.state,
    country: form.country,
    timezone: form.timezone,
    latitude: num(form.latitude),
    longitude: num(form.longitude),
    geofenceRadiusM: num(form.geofenceRadiusM),
    allowedNetworks: networks.length ? networks : null,
    punchPhotoRequired: form.punchPhotoRequired,
  };
}
const feedback = useFeedbackStore();
const locating = ref(false);
async function useMyPosition() {
  locating.value = true;
  try {
    const pos = await currentPosition({ accurate: true });
    if (pos.latitude == null || pos.longitude == null) {
      feedback.warning('Could not read your position', 'Allow location access in the browser, then try again.');
      return;
    }
    form.latitude = pos.latitude;
    form.longitude = pos.longitude;
    if (form.geofenceRadiusM === '' || form.geofenceRadiusM == null) form.geofenceRadiusM = 200;

    const place = await placeFromCoords(pos.latitude, pos.longitude);
    if (place) {
      if (place.city) form.city = place.city;
      if (place.state) form.state = place.state;
      if (place.country) form.country = place.country;
      if (place.timezone) form.timezone = place.timezone;
      if (place.addressLine1 && !form.addressLine1.trim()) form.addressLine1 = place.addressLine1;
      feedback.success(
        'Position applied',
        [place.city, place.state, place.country].filter(Boolean).join(', ') || `${pos.latitude}, ${pos.longitude}`,
      );
    } else {
      feedback.success('Coordinates filled', `${pos.latitude}, ${pos.longitude}. City and region could not be looked up — enter them by hand.`);
    }
  } finally {
    locating.value = false;
  }
}
const canSave = computed(() => (props.kind === 'grades' ? form.name.trim().length >= 1 : form.name.trim().length >= 2) && (props.kind !== 'cost-centers' || !!form.code.trim()));

async function save() {
  reset();
  saving.value = true;
  try {
    if (props.row) await structureApi.update(props.kind, props.row.id, body());
    else await structureApi.create(props.kind, body());
    emit('saved');
  } catch (e) {
    handle(e, `Could not save ${LABELS[props.kind]}`);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <AppModal :open="open" :title="title" @close="emit('close')">
    <form id="structure-form" class="space-y-4" novalidate @submit.prevent="save">
      <AppAlert v-if="formError">{{ formError }}</AppAlert>
      <div :class="kind === 'designations' ? 'grid gap-4 sm:grid-cols-[1fr_140px]' : kind === 'grades' ? 'grid gap-4 sm:grid-cols-[1fr_120px_110px]' : 'grid gap-4 sm:grid-cols-[1fr_160px]'">
        <AppInput v-model="form.name" label="Name" required autofocus :placeholder="kind === 'grades' ? 'e.g. L3 – Senior' : undefined" :error="fieldErrors.name" />
        <AppInput v-if="kind !== 'designations'" v-model="form.code" label="Code" :required="kind === 'cost-centers'" :placeholder="kind === 'cost-centers' ? 'e.g. CC-100' : kind === 'grades' ? 'e.g. L3' : 'e.g. ENG'" :error="fieldErrors.code" />
        <AppInput v-if="kind === 'designations' || kind === 'grades'" v-model="form.level" label="Level" type="number" :min="1" :max="50" help="1 = most junior" :error="fieldErrors.level" />
      </div>
      <AppSelect v-if="kind === 'departments'" v-model="form.parentId" label="Parent department" placeholder="None (top level)" :options="parentOptions" :error="fieldErrors.parentId" />
      <template v-if="kind === 'locations'">
        <AppInput v-model="form.addressLine1" label="Address" :error="fieldErrors.addressLine1" />
        <div class="grid gap-4 sm:grid-cols-2">
          <AppInput v-model="form.city" label="City" :error="fieldErrors.city" />
          <AppInput v-model="form.state" label="State / province" :error="fieldErrors.state" />
          <AppSelect v-model="form.country" label="Country" placeholder="Select…" :options="COUNTRY_OPTIONS" :error="fieldErrors.country" />
          <AppSelect v-model="form.timezone" label="Time zone" placeholder="Organization default" :options="timezones" :error="fieldErrors.timezone" />
        </div>
        <fieldset class="rounded-xl border border-line p-4">
          <legend class="px-1 text-sm font-medium text-fg">Punch geofence</legend>
          <p class="mb-3 text-xs text-fg-muted">
            Web punch-ins of people at this location must come from within the radius, except on approved work-from-home days. Leave the radius empty to allow punching from anywhere.
            “Use my current position” also fills city, state, country and time zone from the map.
          </p>
          <div class="grid gap-4 sm:grid-cols-3">
            <AppInput v-model="form.latitude" label="Latitude" type="number" :min="-90" :max="90" :step="0.000001" :error="fieldErrors.latitude" />
            <AppInput v-model="form.longitude" label="Longitude" type="number" :min="-180" :max="180" :step="0.000001" :error="fieldErrors.longitude" />
            <AppInput v-model="form.geofenceRadiusM" label="Radius" type="number" :min="25" :max="50000" suffix="m" :error="fieldErrors.geofenceRadiusM" />
          </div>
          <AppButton class="mt-3" type="button" size="sm" variant="secondary" :icon="LocateFixed" :loading="locating" @click="useMyPosition">
            Use my current position
          </AppButton>
        </fieldset>
        <fieldset class="space-y-3 rounded-xl border border-line p-4">
          <legend class="px-1 text-sm font-medium text-fg">Punch-in checks</legend>
          <AppTextarea
            v-model="form.allowedNetworks"
            label="Office networks"
            :rows="3"
            placeholder="One per line, e.g. 203.0.113.0/24 or 198.51.100.7"
            help="Web punch-ins must come from one of these public IP addresses or ranges (except on work-from-home days). Leave empty to allow any network."
            :error="fieldErrors.allowedNetworks"
          />
          <AppSwitch v-model="form.punchPhotoRequired" label="Photo with every punch-in" description="People here take a photo with the camera when they punch in on the web; managers and HR can see it." />
        </fieldset>
      </template>
      <AppTextarea v-if="kind !== 'locations'" v-model="form.description" label="Description" :rows="2" :maxlength="500" :error="fieldErrors.description" />
      <AppSwitch v-model="form.isActive" label="Active" description="Inactive entries stay on existing employees but can't be chosen for new ones." />
    </form>
    <template #footer>
      <AppButton variant="secondary" @click="emit('close')">Cancel</AppButton>
      <AppButton type="submit" form="structure-form" :loading="saving" :disabled="!canSave">{{ row ? 'Save changes' : `Create ${LABELS[kind]}` }}</AppButton>
    </template>
  </AppModal>
</template>
