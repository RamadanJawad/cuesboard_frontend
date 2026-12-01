<script setup>
import { computed } from 'vue';

const props = defineProps({
  draft: { type: Object, required: true },
  availableVenues: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  error: { type: String, default: '' },
  stepNumber: { type: Number, default: 4 },
  creationMode: { type: String, default: 'normal' },
  totalSteps: { type: Number, default: 6 },
});
defineEmits(['toggle-venue', 'retry']);

const venues = computed(() => props.availableVenues.filter((venue) => venue.active !== false));
const selectedVenueIds = computed(() => {
  const ids = props.draft.dateVenue.venueIds;
  return Array.isArray(ids) ? ids : (props.draft.dateVenue.venueId ? [props.draft.dateVenue.venueId] : []);
});
const selectedVenues = computed(() => venues.value.filter((venue) => selectedVenueIds.value.includes(venue.id)));
</script>

<template>
  <section class="ct-form-section">
    <header>
      <div>
        <h2>{{ $t('createTournament.date.venueTitle') }}</h2>
        <p>{{ $t('createTournament.date.venueSubtitle') }}</p>
      </div>
      <small>{{ $t('createTournament.stepOf', { step: stepNumber, total: totalSteps }) }}</small>
    </header>

    <div class="ct-venue-step-actions">
      <RouterLink class="ct-quiet ct-venue-add" :to="{ name: 'organizer-venues', query: { returnTo: 'tournament-create-step-4', mode: creationMode, step: stepNumber } }">＋ {{ $t('createTournament.date.addVenue') }}</RouterLink>
    </div>

    <div v-if="loading" class="ct-empty-venues" role="status">
      <p>{{ $t('common.status.loading') }}</p>
    </div>

    <div v-else-if="error" class="ct-empty-venues" role="alert">
      <p>{{ error }}</p>
      <button class="ct-quiet" type="button" @click="$emit('retry')">{{ $t('common.actions.retry') }}</button>
    </div>

    <div v-else-if="venues.length" class="ct-venue-picker" role="group" :aria-label="$t('createTournament.date.venueTitle')">
      <p class="ct-venue-picker__count" aria-live="polite">{{ $t('createTournament.date.venuesSelected', { count: selectedVenues.length }) }}</p>
      <label
        v-for="venue in venues"
        :key="venue.id"
        class="ct-venue-option"
        :class="{ selected: selectedVenueIds.includes(venue.id) }"
      >
        <input
          type="checkbox"
          :value="venue.id"
          :checked="selectedVenueIds.includes(venue.id)"
          @change="$emit('toggle-venue', { venue, selected: $event.target.checked })"
        >
        <img v-if="venue.image" class="ct-venue-option__image" :src="venue.image" :alt="venue.name">
        <div v-else class="ct-venue-option__image ct-venue-option__image--empty" aria-hidden="true"><svg class="org-icon"><use href="#org-building" /></svg></div>
        <span class="ct-venue-option__copy">
          <bdi dir="auto"><strong>{{ venue.name }}</strong></bdi>
          <small>{{ [venue.city, venue.country].filter(Boolean).join(', ') }}</small>
          <small>{{ venue.address }}</small>
          <small v-if="venue.tables || venue.tableCount">{{ $t('createTournament.date.tablesAvailable', { count: venue.tables ?? venue.tableCount }) }}</small>
        </span>
        <span v-if="selectedVenueIds.includes(venue.id)" class="ct-venue-option__selected">{{ $t('createTournament.date.selectedVenue') }}</span>
      </label>
    </div>

    <div v-else class="ct-empty-venues">
      <p>{{ $t('createTournament.date.noVenues') }}</p>
    </div>

    <ul v-if="selectedVenues.length" class="ct-selected-venues" :aria-label="$t('createTournament.date.venuesSelected', { count: selectedVenues.length })">
      <li v-for="(venue, index) in selectedVenues" :key="venue.id" class="ct-selected-venue">
        <img v-if="venue.image" class="ct-selected-venue__image" :src="venue.image" :alt="venue.name">
        <div v-else class="ct-selected-venue__image ct-selected-venue__image--empty" aria-hidden="true"><svg class="org-icon"><use href="#org-building" /></svg></div>
        <div>
          <small>{{ index === 0 ? $t('createTournament.date.primaryVenue') : $t('createTournament.date.selectedVenue') }}</small>
          <h3><bdi dir="auto">{{ venue.name }}</bdi></h3>
          <p>{{ [venue.address, venue.city, venue.country].filter(Boolean).join(', ') }}</p>
          <p v-if="venue.contactNumber">{{ venue.contactNumber }}</p>
          <p v-if="venue.notes">{{ venue.notes }}</p>
        </div>
      </li>
    </ul>
  </section>
</template>
