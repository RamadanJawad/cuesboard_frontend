<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useStore } from 'vuex';
import { useI18n } from 'vue-i18n';
import CueArenaHeader from '../components/layout/CueArenaHeader.vue';
import CueArenaMobileNav from '../components/layout/CueArenaMobileNav.vue';
import CueArenaFooter from '../components/layout/CueArenaFooter.vue';
import AppToast from '../components/common/AppToast.vue';
import EmptyState from '../components/common/EmptyState.vue';
import UpgradePackageCard from '../components/upgrade/UpgradePackageCard.vue';
import { useTimedNotice } from '../composables/useTimedNotice.js';
import { ORGANIZER_PACKAGE_GROUPS, effectiveSubscription, formatPackageDuration, formatPackagePrice, replaceCueArenaBrand } from '../utils/organizerPackages.js';

const store = useStore();
const { t, locale } = useI18n();
const { message: notice, showNotice } = useTimedNotice();

const packages = computed(() => store.getters['organizerPackages/packages']);
const loading = computed(() => store.getters['organizerPackages/loading']);
const error = computed(() => store.getters['organizerPackages/error']);
const hasLoaded = computed(() => store.getters['organizerPackages/hasLoaded']);
const isLoading = computed(() => loading.value || (!hasLoaded.value && !error.value));

const selected = ref(null);
const dialog = ref(null);
const requestError = ref('');
const success = ref(false);
const profileError = ref(false);
const requests = computed(() => store.getters['organizerPackages/requests']);
const requestsLoading = computed(() => store.getters['organizerPackages/requestsLoading']);
const requestsLoaded = computed(() => store.getters['organizerPackages/requestsLoaded']);
const requestsError = computed(() => store.getters['organizerPackages/requestsError']);
const pending = computed(() => store.getters['organizerPackages/pendingRequest']);
const subscriptions = computed(() => store.getters['organizerPackages/subscriptions']);
const subscriptionsLoading = computed(() => store.getters['organizerPackages/subscriptionsLoading']);
const subscriptionsLoaded = computed(() => store.getters['organizerPackages/subscriptionsLoaded']);
const subscriptionsError = computed(() => store.getters['organizerPackages/subscriptionsError']);
const submitting = computed(() => store.getters['organizerPackages/submitting']);
const user = computed(() => store.getters['auth/currentUser']);
const currentPlan = computed(() => {
  const organizerId = user.value?.organizer?.id;
  return organizerId == null ? null : effectiveSubscription(subscriptions.value.filter((item) => String(item.organizer_id) === String(organizerId)));
});
const canRequest = computed(() => store.getters['auth/isAuthenticated'] && requestsLoaded.value && !requestsLoading.value && !requestsError.value && !pending.value && !submitting.value);
const profileIncomplete = computed(() => user.value?.is_organizer === true && user.value?.organizer_profile_complete === false && subscriptions.value.some((item) => item.organizer_id != null && String(item.organizer_id) === String(user.value?.organizer?.id)));

function packageName(id) {
  if (id === null || id === undefined) return t('upgrade.notAvailable');
  const match = packages.value.find((item) => String(item.id) === String(id));
  return match?.name ? replaceCueArenaBrand(match.name) : t('upgrade.packageId', { id });
}
function formatDate(value) {
  if (!value || !Number.isFinite(Date.parse(value))) return t('upgrade.notAvailable');
  return new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium' }).format(new Date(value));
}
function valueOrUnavailable(value) { return value === null || value === undefined ? t('upgrade.notAvailable') : new Intl.NumberFormat(locale.value).format(value); }
function statusLabel(status) {
  return ['pending', 'approved', 'rejected', 'active', 'trialing', 'cancelled', 'expired'].includes(status) ? t(`upgrade.status.${status}`) : (status || t('upgrade.notAvailable'));
}
function statusIcon(status) {
  return ({
    pending: 'org-clock', trialing: 'org-clock',
    approved: 'org-check-circle', active: 'org-check-circle',
    rejected: 'org-x-circle', cancelled: 'org-x-circle', expired: 'org-x-circle',
  })[status] || 'org-info';
}
function errorMessage(error) {
  const errors = error?.payload?.errors;
  if (Array.isArray(errors)) {
    const message = errors.map((item) => typeof item === 'string' ? item : item?.msg || item?.message).filter(Boolean).join(' ');
    if (message) return message;
  }
  if (errors && typeof errors === 'object') {
    const message = Object.values(errors).flat().filter((item) => typeof item === 'string').join(' ');
    if (message) return message;
  }
  return error?.payload?.message || error?.message || t('upgrade.requestFailed');
}
async function openRequest(item) {
  if (!canRequest.value) return;
  selected.value = item;
  requestError.value = '';
  success.value = false;
  await nextTick();
  dialog.value?.showModal();
}
function closeDialog() { if (!submitting.value) dialog.value?.close(); }
async function submitRequest() {
  if (!canRequest.value || !selected.value) return;
  requestError.value = '';
  try {
    await store.dispatch('organizerPackages/submitRequest', selected.value.id);
    success.value = true;
    store.dispatch('organizerPackages/loadPrivate', 'subscriptions');
  } catch (error) { requestError.value = errorMessage(error); }
}
async function refreshProfile() {
  profileError.value = false;
  try {
    if (!await store.dispatch('auth/refreshProfile')) profileError.value = true;
  } catch { profileError.value = true; }
}
function packageGroupLabel(packageItem) {
  if (packageItem.group_label) return replaceCueArenaBrand(packageItem.group_label);
  const group = ORGANIZER_PACKAGE_GROUPS.find((item) => item.key === packageItem.group_key);
  return group ? t(`upgrade.groups.${group.fallbackKey}`) : t('upgrade.notSpecified');
}

function loadPackages(force = false) {
  return store.dispatch('organizerPackages/fetch', { force });
}

watch(() => store.getters['auth/sessionIdentity'], (identity) => {
  store.commit('organizerPackages/RESET_PRIVATE', identity);
});

onMounted(() => {
  loadPackages();
  store.dispatch('organizerPackages/loadPrivate', 'requests');
  store.dispatch('organizerPackages/loadPrivate', 'subscriptions');
  refreshProfile();
});
</script>

<template>
  <div class="ua-page">
    <CueArenaHeader prefix="ca" active-page="upgrade" container-class="app-container" />

    <main class="ua-main">
      <div class="ua-container">
        <section class="ua-hero" aria-labelledby="ua-title">
          <p class="ua-hero__eyebrow">
            <svg class="ua-hero__icon" aria-hidden="true"><use href="#org-crown" /></svg>
            {{ t('upgrade.eyebrow') }}
          </p>
          <h1 id="ua-title">{{ t('upgrade.title') }}</h1>
          <p class="ua-hero__description">{{ t('upgrade.description') }}</p>
        </section>

        <section v-if="profileError" class="ua-error" role="alert">
          <div class="ua-error__copy"><h2>{{ t('upgrade.profileLoadError') }}</h2></div>
          <button type="button" @click="refreshProfile">{{ t('common.actions.retry') }}</button>
        </section>
        <section v-else-if="profileIncomplete" class="ua-panel ua-profile" aria-labelledby="ua-profile-title">
          <div><h2 id="ua-profile-title">{{ t('upgrade.completeProfile') }}</h2><p>{{ t('upgrade.completeProfileDescription') }}</p></div>
          <RouterLink :to="{ name: 'organizer-edit' }" class="ua-button">{{ t('upgrade.completeProfile') }}</RouterLink>
        </section>

        <section v-if="pending" class="ua-panel ua-pending" role="status">
          <div><strong>{{ t('upgrade.pendingTitle') }}</strong><p>{{ t('upgrade.pendingDescription') }}</p></div>
          <a href="#package-requests">{{ t('upgrade.viewRequests') }}</a>
        </section>

        <section class="ua-section" aria-labelledby="ua-plan-title">
          <h2 id="ua-plan-title">{{ t('upgrade.currentPlan') }}</h2>
          <div v-if="subscriptionsLoading" class="ua-panel" role="status">{{ t('upgrade.loadingSubscriptions') }}</div>
          <div v-else-if="subscriptionsError" class="ua-error" role="alert"><div class="ua-error__copy"><h3>{{ t('upgrade.subscriptionError') }}</h3></div><button type="button" @click="store.dispatch('organizerPackages/loadPrivate', 'subscriptions')">{{ t('common.actions.retry') }}</button></div>
          <template v-else-if="subscriptionsLoaded">
            <div v-if="currentPlan" class="ua-panel ua-current-plan" :class="`ua-current-plan--${currentPlan.status}`">
              <header class="ua-plan-card__header">
                <div class="ua-plan-card__identity">
                  <span class="ua-plan-card__emblem" aria-hidden="true"><svg><use href="#org-crown" /></svg></span>
                  <h3>{{ packageName(currentPlan.subscription_package_id) }}</h3>
                </div>
                <span class="ua-status ua-status--icon" :class="`ua-status--${currentPlan.status}`">
                  <svg aria-hidden="true"><use :href="`#${statusIcon(currentPlan.status)}`" /></svg>
                  {{ statusLabel(currentPlan.status) }}
                </span>
              </header>
              <dl class="ua-plan-metrics">
                <div class="ua-plan-metric">
                  <dt><svg aria-hidden="true"><use href="#org-calendar" /></svg>{{ t('upgrade.startDate') }}</dt>
                  <dd>{{ formatDate(currentPlan.started_at) }}</dd>
                </div>
                <div class="ua-plan-metric">
                  <dt><svg aria-hidden="true"><use href="#org-clock" /></svg>{{ t('upgrade.expirationDate') }}</dt>
                  <dd>{{ formatDate(currentPlan.expires_at) }}</dd>
                </div>
                <div class="ua-plan-metric">
                  <dt><svg aria-hidden="true"><use href="#org-trophy" /></svg>{{ t('upgrade.competitionsUsed') }}</dt>
                  <dd>{{ valueOrUnavailable(currentPlan.number_of_used_competitions) }} / {{ valueOrUnavailable(currentPlan.number_of_competitions) }}</dd>
                </div>
                <div class="ua-plan-metric">
                  <dt><svg aria-hidden="true"><use href="#org-bolt" /></svg>{{ t('upgrade.remaining') }}</dt>
                  <dd>{{ valueOrUnavailable(currentPlan.remaining_competitions) }}</dd>
                </div>
                <div class="ua-plan-metric">
                  <dt><svg aria-hidden="true"><use href="#org-users" /></svg>{{ t('upgrade.maxPlayersPerCompetition') }}</dt>
                  <dd>{{ valueOrUnavailable(currentPlan.max_players_per_competition) }}</dd>
                </div>
              </dl>
            </div>
            <EmptyState v-else class="ua-empty ua-empty--centered" density="section" icon="org-info" :title="t('upgrade.noCurrentPlan')" :description="t('upgrade.noCurrentPlanDescription')" />
            <div v-if="subscriptions.length" class="ua-history-subscriptions">
              <h3>{{ t('upgrade.subscriptionHistory') }}</h3>
              <article v-for="subscription in subscriptions" :key="subscription.id" class="ua-panel ua-subscription-row">
                <header class="ua-subscription-row__header">
                  <div class="ua-subscription-row__identity">
                    <span class="ua-plan-card__emblem" aria-hidden="true"><svg><use href="#org-card" /></svg></span>
                    <div class="ua-subscription-row__summary">
                      <h4>{{ packageName(subscription.subscription_package_id) }}</h4>
                      <p class="ua-subscription-row__period"><svg aria-hidden="true"><use href="#org-calendar" /></svg><span>{{ formatDate(subscription.started_at) }} — {{ formatDate(subscription.expires_at) }}</span></p>
                    </div>
                  </div>
                  <span class="ua-status ua-status--icon" :class="`ua-status--${subscription.status}`">
                    <svg aria-hidden="true"><use :href="`#${statusIcon(subscription.status)}`" /></svg>
                    {{ statusLabel(subscription.status) }}
                  </span>
                </header>
                <dl class="ua-plan-metrics ua-subscription-row__metrics">
                  <div class="ua-plan-metric">
                    <dt><svg aria-hidden="true"><use href="#org-trophy" /></svg>{{ t('upgrade.competitionsUsed') }}</dt>
                    <dd>{{ valueOrUnavailable(subscription.number_of_used_competitions) }} / {{ valueOrUnavailable(subscription.number_of_competitions) }}</dd>
                  </div>
                  <div class="ua-plan-metric">
                    <dt><svg aria-hidden="true"><use href="#org-bolt" /></svg>{{ t('upgrade.remaining') }}</dt>
                    <dd>{{ valueOrUnavailable(subscription.remaining_competitions) }}</dd>
                  </div>
                  <div class="ua-plan-metric">
                    <dt><svg aria-hidden="true"><use href="#org-users" /></svg>{{ t('upgrade.maxPlayersPerCompetition') }}</dt>
                    <dd>{{ valueOrUnavailable(subscription.max_players_per_competition) }}</dd>
                  </div>
                </dl>
              </article>
            </div>
          </template>
        </section>

        <section class="ua-catalog" aria-labelledby="ua-packages-heading" :aria-busy="isLoading">
          <div class="ua-catalog__heading">
            <h2 id="ua-packages-heading">{{ t('upgrade.packagesHeading') }}</h2>
          </div>

          <p v-if="isLoading" class="ua-sr-only" role="status" aria-live="polite">{{ t('upgrade.loading') }}</p>

          <div v-if="isLoading" class="ua-grid ua-grid--loading" aria-hidden="true">
            <article v-for="index in 3" :key="index" class="ua-skeleton-card">
              <span class="ua-skeleton ua-skeleton--group"></span>
              <span class="ua-skeleton ua-skeleton--name"></span>
              <span class="ua-skeleton ua-skeleton--description"></span>
              <span class="ua-skeleton ua-skeleton--price"></span>
              <span class="ua-skeleton ua-skeleton--detail"></span>
              <span class="ua-skeleton ua-skeleton--detail"></span>
              <span class="ua-skeleton ua-skeleton--button"></span>
            </article>
          </div>

          <section v-else-if="error" class="ua-error" role="alert">
            <span class="ua-error__icon" aria-hidden="true"><svg><use href="#org-info" /></svg></span>
            <div class="ua-error__copy">
              <h3>{{ t('upgrade.errorTitle') }}</h3>
              <p>{{ t('upgrade.errorDescription') }}</p>
            </div>
            <button type="button" :disabled="loading" @click="loadPackages(true)">{{ t('common.actions.retry') }}</button>
          </section>

          <template v-else-if="hasLoaded && packages.length === 0">
            <EmptyState
              class="ua-empty"
              density="section"
              icon="org-info"
              :title="t('upgrade.noPackagesTitle')"
              :description="t('upgrade.noPackagesDescription')"
            />
          </template>

          <template v-else-if="packages.length">
            <div class="ua-grid">
              <UpgradePackageCard
                v-for="packageItem in packages"
                :key="packageItem.id"
                :package-item="packageItem"
                :group-label="packageGroupLabel(packageItem)"
                :disabled="!canRequest"
                @request="openRequest"
              />
            </div>
          </template>
        </section>

        <section id="package-requests" class="ua-section" aria-labelledby="ua-requests-title">
          <h2 id="ua-requests-title">{{ t('upgrade.myRequests') }}</h2>
          <div v-if="requestsLoading" class="ua-panel" role="status"><span class="ua-sr-only">{{ t('upgrade.loadingRequests') }}</span><span class="ua-skeleton ua-skeleton--name" aria-hidden="true"></span><span class="ua-skeleton ua-skeleton--detail" aria-hidden="true"></span></div>
          <div v-else-if="requestsError" class="ua-error" role="alert"><div class="ua-error__copy"><h3>{{ t('upgrade.requestsError') }}</h3><p>{{ t('upgrade.errorDescription') }}</p></div><button type="button" @click="store.dispatch('organizerPackages/loadPrivate', 'requests')">{{ t('common.actions.retry') }}</button></div>
          <template v-else-if="requestsLoaded">
            <EmptyState v-if="!requests.length" class="ua-empty ua-empty--centered" density="section" icon="org-info" :title="t('upgrade.noRequests')" />
            <div v-else class="ua-request-list">
              <article v-for="request in requests" :key="request.id" class="ua-panel ua-request-card" :class="`ua-request-card--${request.status}`">
                <header class="ua-request-card__header">
                  <span class="ua-request-card__emblem" aria-hidden="true"><svg><use href="#org-card" /></svg></span>
                  <div class="ua-request-card__package">
                    <p>{{ t('upgrade.requestedPackage') }}</p>
                    <h3>{{ packageName(request.requested_package_id) }}</h3>
                  </div>
                  <span class="ua-status ua-request-card__status" :class="`ua-status--${request.status}`">
                    <svg aria-hidden="true"><use :href="`#${statusIcon(request.status)}`" /></svg>
                    {{ statusLabel(request.status) }}
                  </span>
                </header>
                <dl class="ua-request-details">
                  <div>
                    <dt><svg aria-hidden="true"><use href="#org-calendar" /></svg>{{ t('upgrade.requestDate') }}</dt>
                    <dd>{{ formatDate(request.created_at) }}</dd>
                  </div>
                  <div v-if="request.reviewed_at">
                    <dt><svg aria-hidden="true"><use href="#org-check-circle" /></svg>{{ t('upgrade.reviewDate') }}</dt>
                    <dd>{{ formatDate(request.reviewed_at) }}</dd>
                  </div>
                  <div v-if="request.status === 'approved'">
                    <dt><svg aria-hidden="true"><use href="#org-card" /></svg>{{ t('upgrade.assignedPackage') }}</dt>
                    <dd>{{ packageName(request.subscription?.subscription_package_id ?? request.assigned_package_id) }}</dd>
                  </div>
                  <div v-if="request.status === 'approved' && request.subscription">
                    <dt><svg aria-hidden="true"><use href="#org-info" /></svg>{{ t('upgrade.subscriptionStatus') }}</dt>
                    <dd>{{ statusLabel(request.subscription.status) }}</dd>
                  </div>
                  <div v-if="request.status === 'rejected' && request.rejection_reason" class="ua-request-details__reason">
                    <dt><svg aria-hidden="true"><use href="#org-info" /></svg>{{ t('upgrade.rejectionReason') }}</dt>
                    <dd>{{ request.rejection_reason }}</dd>
                  </div>
                </dl>
              </article>
            </div>
          </template>
        </section>

        <p class="ua-purchase-note">
          <svg aria-hidden="true"><use href="#org-info" /></svg>
          <span>{{ t('upgrade.requestNote') }}</span>
        </p>
      </div>
    </main>

    <dialog ref="dialog" class="ua-dialog" aria-labelledby="ua-dialog-title" @cancel.prevent="closeDialog">
      <div v-if="success" class="ua-dialog__content">
        <div class="ua-dialog__top"><span class="ua-dialog__emblem ua-dialog__emblem--success"><svg aria-hidden="true"><use href="#org-check-circle" /></svg></span><form method="dialog"><button class="ua-dialog__close" :aria-label="t('common.actions.close')"><svg aria-hidden="true"><use href="#org-x-circle" /></svg></button></form></div>
        <h2 id="ua-dialog-title">{{ t('upgrade.requestSubmitted') }}</h2>
        <p class="ua-dialog__description">{{ t('upgrade.requestSubmittedDescription') }}</p>
        <form method="dialog" class="ua-dialog__actions"><button class="ua-button">{{ t('upgrade.done') }}</button></form>
      </div>
      <div v-else-if="selected" class="ua-dialog__content">
        <div class="ua-dialog__top"><span class="ua-dialog__emblem"><svg aria-hidden="true"><use href="#org-crown" /></svg></span><form method="dialog"><button class="ua-dialog__close" :aria-label="t('common.actions.close')" :disabled="submitting"><svg aria-hidden="true"><use href="#org-x-circle" /></svg></button></form></div>
        <h2 id="ua-dialog-title">{{ t('upgrade.confirmTitle') }}</h2>
        <p class="ua-dialog__description">{{ t('upgrade.confirmDescription') }}</p>
        <div class="ua-dialog__summary">
          <div class="ua-dialog__summary-heading"><span>{{ t('upgrade.requestedPackage') }}</span><svg aria-hidden="true"><use href="#org-crown" /></svg></div>
          <div class="ua-dialog__package"><strong dir="auto">{{ selected.name }}</strong><span dir="auto">{{ formatPackagePrice(selected, locale) || t('upgrade.notSpecified') }}</span></div>
          <div class="ua-dialog__term"><svg aria-hidden="true"><use href="#org-calendar" /></svg><span>{{ formatPackageDuration(selected, t, locale) }}</span></div>
        </div>
        <p v-if="requestError" class="ua-dialog__error" role="alert">{{ requestError }}</p>
        <div class="ua-dialog__actions"><form method="dialog"><button class="ua-button ua-button--quiet" :disabled="submitting">{{ t('upgrade.cancel') }}</button></form><button type="button" class="ua-button" :disabled="!canRequest" @click="submitRequest">{{ submitting ? t('upgrade.submitting') : t('upgrade.confirmRequest') }}</button></div>
      </div>
    </dialog>
    <CueArenaFooter @notice="showNotice" />
    <CueArenaMobileNav />
    <AppToast :message="notice" show-icon />
  </div>
</template>

<style>
.ua-page {
  min-height: 100vh;
  background: var(--bg-base);
  color: var(--text-primary);
}


.ua-section { margin-block-start: 42px; scroll-margin-top: 100px; }
.ua-section > h2, .ua-history-subscriptions > h3 { margin: 0 0 16px; font-size: 20px; letter-spacing: -.025em; }
.ua-panel { border: 1px solid var(--border-subtle); border-radius: var(--radius-lg); padding: 21px; background: var(--surface-1); }
.ua-panel h2, .ua-panel h3, .ua-panel p { margin: 0; }
.ua-panel h2 { font-size: 18px; }
.ua-panel h3 { font-size: 16px; }
.ua-panel p { margin-block-start: 7px; color: var(--text-secondary); font-size: 13px; line-height: 1.6; }
.ua-profile, .ua-pending { display: flex; align-items: center; justify-content: space-between; gap: 18px; margin-block-start: 32px; }
.ua-pending { border-color: var(--accent-primary); }
.ua-pending a { color: var(--accent-text); font-size: 13px; font-weight: 750; white-space: nowrap; }
.ua-button { display: inline-flex; min-height: 43px; align-items: center; justify-content: center; border: 1px solid var(--accent-primary); border-radius: 10px; padding: 9px 16px; background: var(--accent-primary); color: var(--on-accent); font: inherit; font-size: 13px; font-weight: 750; text-decoration: none; cursor: pointer; }
.ua-button:hover:not(:disabled) { background: var(--accent-hover); }
.ua-button:disabled { opacity: .55; cursor: not-allowed; }
.ua-button--quiet { border-color: var(--border-subtle); background: var(--surface-2); color: var(--text-primary); }
.ua-button:focus-visible, .ua-pending a:focus-visible { outline: 3px solid var(--focus-ring); outline-offset: 2px; }
.ua-status { border-radius: 999px; padding: 5px 10px; background: var(--surface-2); color: var(--text-secondary); font-size: 11px; font-weight: 750; }
.ua-status--pending { background: var(--accent-subtle); color: var(--accent-text); }
.ua-status--trialing { background: var(--accent-subtle); color: var(--accent-text); }
.ua-status--approved { background: color-mix(in srgb, var(--success) 14%, var(--surface-1)); color: var(--success); }
.ua-status--active { background: color-mix(in srgb, var(--success) 14%, var(--surface-1)); color: var(--success); }
.ua-status--rejected { background: color-mix(in srgb, var(--danger) 10%, var(--surface-1)); color: var(--danger); }
.ua-status--cancelled, .ua-status--expired { background: var(--surface-2); color: var(--text-secondary); }
.ua-status--icon { display: inline-flex; align-items: center; gap: 6px; flex: 0 0 auto; border: 1px solid color-mix(in srgb, currentColor 16%, transparent); padding: 7px 10px; white-space: nowrap; }
.ua-status--icon svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.ua-current-plan, .ua-subscription-row { overflow: hidden; padding: 0; }
.ua-current-plan { position: relative; }
.ua-current-plan::before { position: absolute; inset-block: 0; inset-inline-start: 0; width: 3px; background: var(--success); content: ''; }
.ua-current-plan--trialing::before { background: var(--accent-primary); }
.ua-current-plan--cancelled::before, .ua-current-plan--expired::before, .ua-current-plan--rejected::before { background: var(--text-muted); }
.ua-plan-card__header, .ua-subscription-row__header { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 19px 22px; }
.ua-plan-card__identity, .ua-subscription-row__identity { display: flex; min-width: 0; align-items: center; gap: 13px; }
.ua-plan-card__identity h3, .ua-subscription-row__summary h4 { min-width: 0; margin: 0; color: var(--text-primary); font-size: 17px; font-weight: 800; letter-spacing: -.02em; overflow-wrap: anywhere; }
.ua-plan-card__emblem { display: grid; width: 42px; height: 42px; flex: 0 0 42px; place-items: center; border: 1px solid color-mix(in srgb, var(--accent-primary) 18%, var(--border-subtle)); border-radius: 13px; background: var(--accent-subtle); color: var(--accent-text); }
.ua-plan-card__emblem svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.ua-plan-metrics { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr)); gap: 1px; margin: 0; border-block-start: 1px solid var(--border-subtle); background: var(--border-subtle); }
.ua-plan-metric { min-width: 0; padding: 14px 18px 16px; background: var(--surface-1); }
.ua-plan-metric dt { display: flex; min-height: 30px; align-items: center; gap: 8px; color: var(--text-secondary); font-size: 11px; line-height: 1.4; }
.ua-plan-metric dt svg { width: 30px; height: 30px; flex: 0 0 30px; border: 1px solid color-mix(in srgb, var(--accent-primary) 12%, var(--border-subtle)); border-radius: 9px; padding: 7px; background: var(--accent-subtle); color: var(--accent-text); fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.ua-plan-metric dd { margin: 8px 0 0; margin-inline-start: 38px; color: var(--text-primary); font-size: 14px; font-weight: 800; line-height: 1.45; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
.ua-subscription-row__summary { min-width: 0; }
.ua-subscription-row__period { display: flex; align-items: center; gap: 6px; margin: 4px 0 0; color: var(--text-secondary); font-size: 12px; line-height: 1.5; }
.ua-subscription-row__period svg { width: 14px; height: 14px; flex: 0 0 14px; fill: none; color: var(--accent-text); stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.ua-subscription-row__period span { overflow-wrap: anywhere; }
.ua-request-card { position: relative; overflow: hidden; padding: 0; }
.ua-request-card::before { position: absolute; inset-block: 0; inset-inline-start: 0; width: 3px; background: var(--accent-primary); content: ''; }
.ua-request-card--approved::before { background: var(--success); }
.ua-request-card--rejected::before { background: var(--danger); }
.ua-request-card__header { display: flex; align-items: center; gap: 14px; padding: 20px 22px; }
.ua-request-card__emblem { display: grid; width: 44px; height: 44px; flex: 0 0 44px; place-items: center; border: 1px solid color-mix(in srgb, var(--accent-primary) 18%, var(--border-subtle)); border-radius: 13px; background: var(--accent-subtle); color: var(--accent-text); }
.ua-request-card__emblem svg { width: 21px; height: 21px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.ua-request-card__package { min-width: 0; flex: 1; }
.ua-request-card__package p { margin: 0 0 4px; color: var(--text-secondary); font-size: 11px; line-height: 1.4; }
.ua-request-card__package h3 { overflow-wrap: anywhere; }
.ua-request-card__status { display: inline-flex; align-items: center; gap: 6px; flex: 0 0 auto; border: 1px solid color-mix(in srgb, currentColor 16%, transparent); padding: 7px 10px; }
.ua-request-card__status svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.ua-request-details { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 190px), 1fr)); margin: 0; border-block-start: 1px solid var(--border-subtle); }
.ua-request-details > div { min-width: 0; padding: 15px 22px; }
.ua-request-details > div + div { border-inline-start: 1px solid var(--border-subtle); }
.ua-request-details dt { display: flex; align-items: center; gap: 7px; color: var(--text-secondary); font-size: 11px; line-height: 1.45; }
.ua-request-details dt svg { width: 15px; height: 15px; flex: 0 0 15px; fill: none; color: var(--accent-text); stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.ua-request-details dd { margin: 6px 0 0 22px; color: var(--text-primary); font-size: 13px; font-weight: 700; line-height: 1.5; overflow-wrap: anywhere; }
.ua-request-details__reason { grid-column: 1 / -1; border-block-start: 1px solid var(--border-subtle); }
.ua-request-details__reason dd { font-weight: 500; }
.ua-history-subscriptions { margin-block-start: 24px; }
.ua-request-list, .ua-history-subscriptions { display: grid; gap: 12px; }
.ua-history-subscriptions > h3 { margin-bottom: 0; font-size: 16px; }
.ua-dialog { width: min(490px, calc(100% - 32px)); max-height: calc(100% - 32px); border: 1px solid var(--border-subtle); border-radius: 20px; padding: 0; background: var(--surface-1); color: var(--text-primary); box-shadow: 0 24px 80px rgb(0 0 0 / .28); }
.ua-dialog::backdrop { background: rgb(0 0 0 / .58); }
.ua-dialog__content { padding: clamp(24px, 5vw, 32px); }
.ua-dialog__top { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-block-end: 22px; }
.ua-dialog__emblem { display: grid; width: 52px; height: 52px; place-items: center; border: 1px solid color-mix(in srgb, var(--accent-primary) 18%, var(--border-subtle)); border-radius: 16px; background: var(--accent-subtle); color: var(--accent-text); }
.ua-dialog__emblem--success { background: var(--success-soft); border-color: var(--success-border); color: var(--success); }
.ua-dialog__emblem svg { width: 24px; height: 24px; }
.ua-dialog svg { fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.ua-dialog__close { display: grid; width: 36px; height: 36px; place-items: center; border: 1px solid transparent; border-radius: 10px; background: transparent; color: var(--text-muted); cursor: pointer; }
.ua-dialog__close svg { width: 20px; height: 20px; }
.ua-dialog__close:hover:not(:disabled) { background: var(--surface-2); color: var(--text-primary); }
.ua-dialog__close:focus-visible { outline: 3px solid var(--focus-ring); outline-offset: 2px; }
.ua-dialog__close:disabled { opacity: .5; cursor: not-allowed; }
.ua-dialog h2 { margin: 0; font-size: 24px; letter-spacing: -.035em; line-height: 1.2; }
.ua-dialog__description { margin: 10px 0 0; color: var(--text-secondary); font-size: 13px; line-height: 1.7; }
.ua-dialog__summary { margin-block-start: 24px; border: 1px solid color-mix(in srgb, var(--accent-primary) 18%, var(--border-subtle)); border-radius: 14px; padding: 17px 18px; background: color-mix(in srgb, var(--accent-primary) 4%, var(--surface-1)); }
.ua-dialog__summary-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; color: var(--text-secondary); font-size: 11px; font-weight: 700; }
.ua-dialog__summary-heading svg { width: 17px; height: 17px; color: var(--accent-text); }
.ua-dialog__package { display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; gap: 8px 16px; margin-block-start: 10px; }
.ua-dialog__package strong { font-size: 17px; letter-spacing: -.02em; overflow-wrap: anywhere; }
.ua-dialog__package > span { color: var(--accent-text); font-size: 17px; font-weight: 800; font-variant-numeric: tabular-nums; }
.ua-dialog__term { display: flex; align-items: center; gap: 6px; margin-block-start: 8px; color: var(--text-secondary); font-size: 12px; }
.ua-dialog__term svg { width: 15px; height: 15px; }
.ua-dialog .ua-dialog__error { color: var(--danger); overflow-wrap: anywhere; }
.ua-dialog__actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 10px; margin-block-start: 26px; }
.ua-dialog__actions .ua-button { min-height: 46px; padding-inline: 20px; }

.ua-main {
  min-height: 60vh;
  padding-block: clamp(40px, 6vw, 76px) 72px;
}

.ua-container {
  width: var(--app-container-width);
  margin-inline: auto;
}

.ua-hero {
  max-width: 760px;
  border-inline-start: 2px solid var(--accent-primary);
  padding-inline-start: clamp(17px, 2.2vw, 28px);
}

.ua-hero__eyebrow {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 14px;
  color: var(--accent-text);
  font-size: 12px;
  font-weight: 800;
  letter-spacing: .025em;
}

.ua-hero__icon {
  width: 17px;
  height: 17px;
  fill: none;
  stroke: currentColor;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 1.8;
}

.ua-hero h1 {
  max-width: 720px;
  margin: 0;
  color: var(--text-primary);
  font-size: clamp(34px, 4.2vw, 51px);
  font-weight: 800;
  letter-spacing: -.055em;
  line-height: 1.08;
  text-wrap: balance;
}

.ua-hero__description {
  max-width: 610px;
  margin: 17px 0 0;
  color: var(--text-secondary);
  font-size: 15px;
  line-height: 1.7;
  text-wrap: pretty;
}

.ua-catalog {
  margin-block-start: clamp(38px, 5vw, 58px);
}

.ua-catalog__heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 18px 28px;
  margin-block-end: 20px;
}

.ua-catalog__heading h2 {
  margin: 0;
  color: var(--text-primary);
  font-size: 20px;
  font-weight: 800;
  letter-spacing: -.025em;
}

.ua-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 380px));
  align-items: stretch;
  gap: 17px;
}

.ua-grid > * { min-width: 0; }

.ua-empty {
  min-height: 118px;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-lg);
  padding: 24px;
  text-align: start;
}

.ua-empty.ua-empty--centered {
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
}

.ua-error {
  display: flex;
  align-items: center;
  gap: 13px;
  border: 1px solid var(--danger);
  border-radius: var(--radius-lg);
  padding: 19px 21px;
  background: color-mix(in srgb, var(--danger) 6%, var(--surface-1));
}

.ua-error__icon { display: grid; width: 34px; height: 34px; flex: 0 0 34px; place-items: center; border-radius: 50%; background: color-mix(in srgb, var(--danger) 12%, transparent); color: var(--danger); }
.ua-error__icon svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.8; }
.ua-error__copy { min-width: 0; flex: 1; }
.ua-error__copy h3 { margin: 0; color: var(--text-primary); font-size: 14px; font-weight: 800; }
.ua-error__copy p { margin: 4px 0 0; color: var(--text-secondary); font-size: 12px; line-height: 1.55; overflow-wrap: anywhere; }
.ua-error button { min-height: 38px; flex: 0 0 auto; border: 1px solid var(--accent-primary); border-radius: 9px; padding: 0 13px; background: var(--accent-primary); color: var(--on-accent); font: inherit; font-size: 11px; font-weight: 750; cursor: pointer; }
.ua-error button:hover { background: var(--accent-hover); }
.ua-error button:focus-visible { outline: 3px solid var(--focus-ring); outline-offset: 2px; }
.ua-error button:disabled { cursor: wait; opacity: .7; }

.ua-purchase-note {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 21px 0 0;
  color: var(--text-muted);
  font-size: 11px;
  line-height: 1.55;
}

.ua-purchase-note svg { width: 15px; height: 15px; flex: 0 0 15px; margin-block-start: 1px; fill: none; color: var(--accent-text); stroke: currentColor; stroke-width: 1.8; }

.ua-skeleton-card {
  display: grid;
  align-content: start;
  gap: 14px;
  min-height: 404px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  padding: 23px;
  background: var(--surface-1);
}

.ua-skeleton {
  display: block;
  height: 11px;
  border-radius: 6px;
  background: color-mix(in srgb, var(--text-muted) 14%, var(--surface-2));
  animation: ua-skeleton-shimmer 1.4s ease-in-out infinite alternate;
}

.ua-skeleton--group { width: 38%; }
.ua-skeleton--name { width: 58%; height: 21px; margin-block-start: 8px; }
.ua-skeleton--description { width: 86%; height: 34px; }
.ua-skeleton--price { width: 66%; height: 45px; margin-block-start: 10px; }
.ua-skeleton--detail { width: 100%; height: 35px; }
.ua-skeleton--button { width: 100%; height: 42px; margin-block-start: 12px; }

.ua-sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; }

@keyframes ua-skeleton-shimmer {
  from { opacity: .55; }
  to { opacity: 1; }
}

@media (max-width: 1020px) {
  .ua-grid { grid-template-columns: repeat(2, minmax(0, 380px)); }
  .ua-catalog__heading { align-items: flex-start; flex-direction: column; }
}

@media (max-width: 680px) {
  .ua-profile, .ua-pending { align-items: flex-start; flex-direction: column; }
  .ua-profile .ua-button { width: 100%; }
  .ua-dialog__actions > button, .ua-dialog__actions > form { flex: 1; }
  .ua-dialog__actions > form .ua-button { width: 100%; }
  .ua-main { padding-block: 33px 48px; padding-inline: 0; }
  .ua-hero { padding-inline-start: 15px; }
  .ua-hero h1 { font-size: clamp(31px, 9vw, 39px); }
  .ua-hero__description { margin-block-start: 13px; font-size: 13px; }
  .ua-catalog { margin-block-start: 36px; }
  .ua-catalog__heading { gap: 13px; margin-block-end: 15px; }
  .ua-catalog__heading h2 { font-size: 18px; }
  .ua-grid { grid-template-columns: minmax(0, 380px); gap: 13px; }
  .ua-empty { justify-content: flex-start; padding: 18px; }
  .ua-error { align-items: flex-start; flex-wrap: wrap; padding: 16px; }
  .ua-error button { margin-inline-start: 47px; }
  .ua-skeleton-card { min-height: 360px; }
  .ua-main { padding-block-end: 82px; }
  .ua-request-card__header { flex-wrap: wrap; gap: 11px; padding: 16px; }
  .ua-request-card__status { margin-inline-start: auto; }
  .ua-request-details { grid-template-columns: minmax(0, 1fr); }
  .ua-request-details > div { padding: 13px 16px; }
  .ua-request-details > div + div { border-inline-start: 0; border-block-start: 1px solid var(--border-subtle); }
  .ua-request-details__reason { grid-column: auto; }
  .ua-plan-card__header, .ua-subscription-row__header { align-items: flex-start; flex-wrap: wrap; gap: 12px; padding: 16px; }
  .ua-status--icon { margin-inline-start: auto; }
  .ua-plan-metrics { grid-template-columns: minmax(0, 1fr); }
  .ua-plan-metric { padding: 12px 16px; }
  .ua-plan-metric dd { margin-block-start: 6px; }
}

@media (prefers-reduced-motion: reduce) {
  .ua-skeleton { transition: none; animation: none; }
}
</style>
