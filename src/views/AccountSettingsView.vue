<script setup>
import { computed, reactive, ref, watch } from 'vue';
import { useStore } from 'vuex';
import { useI18n } from 'vue-i18n';
import AppToast from '../components/common/AppToast.vue';
import CueArenaFooter from '../components/layout/CueArenaFooter.vue';
import CueArenaHeader from '../components/layout/CueArenaHeader.vue';
import CueArenaMobileNav from '../components/layout/CueArenaMobileNav.vue';
import { useTimedNotice } from '../composables/useTimedNotice';
import '../assets/styles/account-settings.css';

const store = useStore();
const { t } = useI18n();
const { message: toast, showNotice } = useTimedNotice(2600);
const currentUser = computed(() => store.getters['auth/currentUser']);
const authStatus = computed(() => store.getters['auth/status']);
const activeTab = ref('profile');
const accountForm = reactive({ name: '', email: '' });
const originalAccount = ref({ name: '', email: '' });
const accountErrors = reactive({ name: '', email: '' });
const accountFeedback = ref('');
const isSavingAccount = ref(false);
const emailChangeStep = ref('request');
const emailChangeForm = reactive({ email: '', verificationCode: '' });
const emailChangePending = ref('');
const emailChangeDevelopmentCode = ref('');
const emailChangeErrors = reactive({ email: '', verificationCode: '' });
const emailChangeFeedback = ref('');
const emailChangeFeedbackType = ref('error');
const isRequestingEmailChange = ref(false);
const isVerifyingEmailChange = ref(false);
const passwordForm = reactive({ current: '', new: '', confirmation: '' });
const passwordErrors = reactive({ current: '', new: '', confirmation: '' });
const passwordVisible = reactive({ current: false, new: false, confirmation: false });
const passwordFeedback = ref('');
const passwordFeedbackType = ref('error');
const isChangingPassword = ref(false);
const hasProfileChanges = computed(() => (
  accountForm.name.trim() !== originalAccount.value.name
));
const isAccountReady = computed(() => Boolean(currentUser.value?.id));

function clearAccountFeedback() {
  accountFeedback.value = '';
}

function clearPasswordFeedback() {
  passwordFeedback.value = '';
  passwordFeedbackType.value = 'error';
}

function clearEmailChangeFeedback() {
  emailChangeFeedback.value = '';
  emailChangeFeedbackType.value = 'error';
}

function setAccountBaseline(user) {
  const snapshot = { name: user?.name || '', email: user?.email || '' };
  originalAccount.value = snapshot;
  accountForm.name = snapshot.name;
  accountForm.email = snapshot.email;
  accountErrors.name = '';
  accountErrors.email = '';
  accountFeedback.value = '';
}

watch(currentUser, setAccountBaseline, { immediate: true });

function selectTab(tab) {
  if (activeTab.value === 'password' && tab !== 'password') clearPasswordForm();
  if (activeTab.value === 'email' && tab !== 'email') {
    emailChangeForm.verificationCode = '';
    emailChangeErrors.verificationCode = '';
  }
  if (activeTab.value !== tab) {
    accountFeedback.value = '';
    passwordFeedback.value = '';
  }
  activeTab.value = tab;
}

function cancelAccountChanges() {
  accountForm.name = originalAccount.value.name;
  accountForm.email = originalAccount.value.email;
  accountErrors.name = '';
  accountErrors.email = '';
  accountFeedback.value = '';
}

function resetEmailChange() {
  emailChangeStep.value = 'request';
  emailChangeForm.email = '';
  emailChangeForm.verificationCode = '';
  emailChangePending.value = '';
  emailChangeDevelopmentCode.value = '';
  emailChangeErrors.email = '';
  emailChangeErrors.verificationCode = '';
  emailChangeFeedback.value = '';
  emailChangeFeedbackType.value = 'error';
}

async function requestEmailChange() {
  const email = emailChangeForm.email.trim();
  emailChangeErrors.email = !email
    ? t('accountSettings.errors.emailRequired')
    : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? '' : t('accountSettings.errors.emailInvalid');
  emailChangeErrors.verificationCode = '';
  emailChangeFeedback.value = '';
  if (emailChangeErrors.email || isRequestingEmailChange.value) return;
  if (email.toLowerCase() === originalAccount.value.email.toLowerCase()) {
    emailChangeFeedback.value = t('accountSettings.errors.emailSame');
    return;
  }

  isRequestingEmailChange.value = true;
  try {
    const response = await store.dispatch('auth/requestEmailChange', email);
    if (!response) return;
    emailChangePending.value = response?.data?.temp_email || email;
    emailChangeDevelopmentCode.value = import.meta.env.DEV && typeof response?.data?.verification_code === 'string'
      ? response.data.verification_code
      : '';
    emailChangeForm.verificationCode = '';
    emailChangeStep.value = 'verify';
  } catch (error) {
    const emailError = error?.payload?.errors?.find?.((item) => item?.field === 'email')?.msg;
    emailChangeErrors.email = emailError || '';
    emailChangeFeedback.value = emailError ? '' : error?.payload?.message || error?.message || t('accountSettings.emailChangeRequestFailed');
  } finally {
    isRequestingEmailChange.value = false;
  }
}

async function verifyEmailChange() {
  const verificationCode = emailChangeForm.verificationCode.trim();
  emailChangeErrors.verificationCode = verificationCode ? '' : t('accountSettings.errors.verificationCodeRequired');
  emailChangeFeedback.value = '';
  if (emailChangeErrors.verificationCode || isVerifyingEmailChange.value) return;

  isVerifyingEmailChange.value = true;
  try {
    const updatedUser = await store.dispatch('auth/verifyEmailChange', verificationCode);
    if (!updatedUser) return;
    resetEmailChange();
    emailChangeFeedback.value = t('accountSettings.emailChangeSuccess');
    emailChangeFeedbackType.value = 'success';
  } catch (error) {
    const codeError = error?.payload?.errors?.find?.((item) => item?.field === 'verification_code')?.msg;
    emailChangeErrors.verificationCode = codeError || '';
    emailChangeFeedback.value = codeError ? '' : error?.payload?.message || error?.message || t('accountSettings.emailChangeVerificationFailed');
  } finally {
    isVerifyingEmailChange.value = false;
  }
}

async function submitAccountChanges() {
  accountErrors.name = accountForm.name.trim() ? '' : t('accountSettings.errors.nameRequired');
  accountErrors.email = '';
  accountFeedback.value = '';
  if (accountErrors.name || accountErrors.email || isSavingAccount.value) return;
  if (!hasProfileChanges.value) {
    accountFeedback.value = t('accountSettings.noChanges');
    return;
  }

  isSavingAccount.value = true;
  try {
    const updatedUser = await store.dispatch('auth/updateName', accountForm.name.trim());
    if (!updatedUser) return;
    accountFeedback.value = t('accountSettings.accountUpdateSuccess');
  } catch (error) {
    const nameError = error?.payload?.errors?.find?.((item) => item?.field === 'name')?.msg;
    const errorsObject = error?.payload?.errors;
    accountErrors.name = nameError || (typeof errorsObject?.name === 'string' ? errorsObject.name : '');
    accountFeedback.value = accountErrors.name || error?.payload?.message || error?.message || t('accountSettings.accountUpdateFailed');
  } finally {
    isSavingAccount.value = false;
  }
}

function clearPasswordForm() {
  passwordForm.current = '';
  passwordForm.new = '';
  passwordForm.confirmation = '';
  passwordErrors.current = '';
  passwordErrors.new = '';
  passwordErrors.confirmation = '';
  passwordVisible.current = false;
  passwordVisible.new = false;
  passwordVisible.confirmation = false;
  passwordFeedback.value = '';
  passwordFeedbackType.value = 'error';
}

function passwordFieldError(errors, fields) {
  if (Array.isArray(errors)) {
    return errors.find((item) => fields.includes(item?.field))?.msg || '';
  }
  for (const field of fields) {
    const value = errors?.[field];
    if (typeof value === 'string') return value;
    if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
  }
  return '';
}

async function updatePassword() {
  passwordErrors.current = passwordForm.current ? '' : t('accountSettings.errors.currentPasswordRequired');
  passwordErrors.new = !passwordForm.new
    ? t('accountSettings.errors.newPasswordRequired')
    : passwordForm.new.length >= 8 ? '' : t('accountSettings.errors.passwordTooShort');
  passwordErrors.confirmation = !passwordForm.confirmation
    ? t('accountSettings.errors.confirmationRequired')
    : passwordForm.confirmation === passwordForm.new ? '' : t('accountSettings.errors.passwordMismatch');
  passwordFeedback.value = '';
  passwordFeedbackType.value = 'error';
  if (passwordErrors.current || passwordErrors.new || passwordErrors.confirmation || isChangingPassword.value) return;

  isChangingPassword.value = true;
  try {
    const response = await store.dispatch('auth/changePassword', {
      old_password: passwordForm.current,
      password: passwordForm.new,
      password_confirmation: passwordForm.confirmation,
    });
    if (!response) return;
    clearPasswordForm();
    passwordFeedback.value = t('accountSettings.passwordChangeSuccess');
    passwordFeedbackType.value = 'success';
  } catch (error) {
    const errors = error?.payload?.errors;
    passwordErrors.current = passwordFieldError(errors, ['old_password', 'current_password']);
    passwordErrors.new = passwordFieldError(errors, ['password']);
    passwordErrors.confirmation = passwordFieldError(errors, ['password_confirmation']);
    const hasFieldErrors = passwordErrors.current || passwordErrors.new || passwordErrors.confirmation;
    passwordFeedback.value = hasFieldErrors
      ? ''
      : error?.payload?.message || error?.message || t('accountSettings.passwordChangeFailed');
  } finally {
    isChangingPassword.value = false;
  }
}
</script>

<template>
  <div class="as-page app-page">
    <CueArenaHeader prefix="ca" container-class="app-container" />
    <main>
      <section class="as-heading-band">
        <div class="as-shell">
          <nav class="as-breadcrumb" :aria-label="t('accountSettings.breadcrumbLabel')">
            <router-link :to="{ name: 'player-dashboard' }">{{ t('accountSettings.profile') }}</router-link>
            <svg aria-hidden="true" viewBox="0 0 20 20"><path d="m7.5 4.5 5.5 5.5-5.5 5.5" /></svg>
            <span aria-current="page">{{ t('accountSettings.title') }}</span>
          </nav>
          <h1>{{ t('accountSettings.title') }}</h1>
          <p>{{ t('accountSettings.description') }}</p>
        </div>
      </section>

      <section class="as-shell as-content" :aria-label="t('accountSettings.title')">
        <div class="as-tabs" role="tablist" :aria-label="t('accountSettings.tabsLabel')">
          <button id="as-tab-profile" class="as-tab" :class="{ 'is-active': activeTab === 'profile' }" type="button" role="tab" :aria-selected="activeTab === 'profile'" aria-controls="as-panel-profile" @click="selectTab('profile')">
            <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5"/><path d="M5 20c.7-3.5 3.2-5.5 7-5.5s6.3 2 7 5.5"/></svg>
            <span>{{ t('accountSettings.profileDetailsTab') }}</span>
          </button>
          <button id="as-tab-email" class="as-tab" :class="{ 'is-active': activeTab === 'email' }" type="button" role="tab" :aria-selected="activeTab === 'email'" aria-controls="as-panel-email" @click="selectTab('email')">
            <svg aria-hidden="true" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></svg>
            <span>{{ t('accountSettings.changeEmailTab') }}</span>
          </button>
          <button id="as-tab-password" class="as-tab" :class="{ 'is-active': activeTab === 'password' }" type="button" role="tab" :aria-selected="activeTab === 'password'" aria-controls="as-panel-password" @click="selectTab('password')">
            <svg aria-hidden="true" viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg>
            <span>{{ t('accountSettings.changePasswordTab') }}</span>
          </button>
        </div>

        <div v-if="!isAccountReady" class="as-card as-state" role="status">
          <span v-if="authStatus === 'checking'" class="as-spinner" aria-hidden="true"></span>
          <p>{{ t(authStatus === 'checking' ? 'accountSettings.loadingAccount' : 'accountSettings.accountUnavailable') }}</p>
        </div>

        <form v-else-if="activeTab === 'profile'" id="as-panel-profile" class="as-card" role="tabpanel" aria-labelledby="as-tab-profile" novalidate @submit.prevent="submitAccountChanges">
          <header class="as-card-heading">
            <div>
              <h2>{{ t('accountSettings.profileDetailsTitle') }}</h2>
              <p>{{ t('accountSettings.profileDetailsDescription') }}</p>
            </div>
          </header>

          <div class="as-form-fields">
            <label class="as-field" for="as-full-name">
              <span>{{ t('accountSettings.fullName') }} <em>*</em></span>
              <span class="as-input-wrap" :class="{ 'has-error': accountErrors.name }">
                <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5"/><path d="M5 20c.7-3.5 3.2-5.5 7-5.5s6.3 2 7 5.5"/></svg>
                <input id="as-full-name" v-model="accountForm.name" type="text" name="name" autocomplete="name" required :aria-invalid="!!accountErrors.name" :aria-describedby="accountErrors.name ? 'as-name-error' : undefined" @input="accountErrors.name = ''; clearAccountFeedback()">
              </span>
              <small v-if="accountErrors.name" id="as-name-error" class="as-error">{{ accountErrors.name }}</small>
            </label>

            <label class="as-field" for="as-email">
              <span>{{ t('accountSettings.emailAddress') }}</span>
              <span class="as-input-wrap as-input-wrap--readonly">
                <svg aria-hidden="true" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></svg>
                <input id="as-email" v-model="accountForm.email" type="email" name="email" autocomplete="email" inputmode="email" dir="auto" readonly aria-readonly="true" aria-describedby="as-email-note">
              </span>
              <small id="as-email-note" class="as-email-note">{{ t('accountSettings.emailReadOnly') }}</small>
            </label>
          </div>

          <footer class="as-card-actions">
            <p v-if="accountFeedback" class="as-feedback" :class="{ 'is-error': accountFeedback !== t('accountSettings.noChanges') }" role="status">{{ accountFeedback }}</p>
            <div class="as-action-buttons">
              <button class="as-button as-button--secondary" type="button" :disabled="isSavingAccount" @click="cancelAccountChanges">{{ t('common.actions.cancel') }}</button>
              <button class="as-button as-button--primary" type="submit" :disabled="isSavingAccount"><span v-if="isSavingAccount" class="as-spinner" aria-hidden="true"></span>{{ t(isSavingAccount ? 'accountSettings.savingChanges' : 'accountSettings.saveChanges') }}</button>
            </div>
          </footer>
        </form>

        <form v-else-if="activeTab === 'email' && emailChangeStep === 'request'" id="as-panel-email" class="as-card" role="tabpanel" aria-labelledby="as-tab-email" novalidate @submit.prevent="requestEmailChange">
          <header class="as-card-heading as-email-verify-heading">
            <div>
              <h2>{{ t('accountSettings.changeEmailTitle') }}</h2>
              <p>{{ t('accountSettings.changeEmailDescription') }}</p>
            </div>
            <span class="as-email-step" aria-hidden="true">{{ t('accountSettings.stepLabel') }} 1 / 2</span>
          </header>
          <div class="as-form-fields as-email-fields">
            <div class="as-current-email">
              <span>{{ t('accountSettings.currentEmail') }}</span>
              <strong dir="auto">{{ originalAccount.email }}</strong>
            </div>
            <label class="as-field" for="as-new-email">
              <span>{{ t('accountSettings.newEmail') }} <em>*</em></span>
              <span class="as-input-wrap" :class="{ 'has-error': emailChangeErrors.email }">
                <svg aria-hidden="true" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></svg>
                <input id="as-new-email" v-model="emailChangeForm.email" type="email" name="new-email" autocomplete="email" inputmode="email" dir="auto" required :aria-invalid="!!emailChangeErrors.email" :aria-describedby="emailChangeErrors.email ? 'as-new-email-error' : undefined" @input="emailChangeErrors.email = ''; clearEmailChangeFeedback()">
              </span>
              <small v-if="emailChangeErrors.email" id="as-new-email-error" class="as-error">{{ emailChangeErrors.email }}</small>
            </label>
          </div>
          <footer class="as-card-actions">
            <p v-if="emailChangeFeedback" class="as-feedback" :class="{ 'is-error': emailChangeFeedbackType === 'error', 'is-success': emailChangeFeedbackType === 'success' }" :role="emailChangeFeedbackType === 'error' ? 'alert' : 'status'">{{ emailChangeFeedback }}</p>
            <div class="as-action-buttons">
              <button class="as-button as-button--secondary" type="button" :disabled="isRequestingEmailChange" @click="resetEmailChange">{{ t('common.actions.cancel') }}</button>
              <button class="as-button as-button--primary" type="submit" :disabled="isRequestingEmailChange"><span v-if="isRequestingEmailChange" class="as-spinner" aria-hidden="true"></span>{{ t(isRequestingEmailChange ? 'accountSettings.sendingCode' : 'accountSettings.sendVerificationCode') }}</button>
            </div>
          </footer>
        </form>

        <form v-else-if="activeTab === 'email'" id="as-panel-email" class="as-card as-email-verify-card" role="tabpanel" aria-labelledby="as-tab-email" novalidate @submit.prevent="verifyEmailChange">
          <header class="as-card-heading as-email-verify-heading">
            <div>
              <h2>{{ t('accountSettings.verifyNewEmailTitle') }}</h2>
              <p>{{ t('accountSettings.verifyNewEmailDescription') }}</p>
            </div>
            <span class="as-email-step" aria-hidden="true">{{ t('accountSettings.stepLabel') }} 2 / 2</span>
          </header>
          <div class="as-email-destination">
            <span class="as-email-destination__icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></svg></span>
            <span><small>{{ t('accountSettings.codeSentTo') }}</small><strong dir="auto">{{ emailChangePending }}</strong></span>
          </div>
          <div v-if="emailChangeDevelopmentCode" class="as-dev-code-note"><span>{{ t('accountSettings.developmentCode') }}</span><code>{{ emailChangeDevelopmentCode }}</code></div>
          <div class="as-form-fields as-email-fields as-email-code-fields">
            <label class="as-field" for="as-email-verification-code">
              <span>{{ t('accountSettings.verificationCode') }} <em>*</em></span>
              <span class="as-input-wrap as-code-input-wrap" :class="{ 'has-error': emailChangeErrors.verificationCode }">
                <input id="as-email-verification-code" v-model="emailChangeForm.verificationCode" class="as-code-input" type="text" name="verification_code" autocomplete="one-time-code" inputmode="numeric" dir="ltr" required :aria-invalid="!!emailChangeErrors.verificationCode" :aria-describedby="emailChangeErrors.verificationCode ? 'as-email-code-error' : undefined" @input="emailChangeErrors.verificationCode = ''; clearEmailChangeFeedback()">
              </span>
              <small v-if="emailChangeErrors.verificationCode" id="as-email-code-error" class="as-error">{{ emailChangeErrors.verificationCode }}</small>
            </label>
            <aside class="as-email-security-note"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 3 20 6v5c0 5-3.3 8.3-8 10-4.7-1.7-8-5-8-10V6l8-3Z"/><path d="m9 12 2 2 4-4"/></svg><span>{{ t('accountSettings.emailVerifySecurityNote') }}</span></aside>
          </div>
          <footer class="as-card-actions">
            <p v-if="emailChangeFeedback" class="as-feedback" :class="{ 'is-error': emailChangeFeedbackType === 'error', 'is-success': emailChangeFeedbackType === 'success' }" :role="emailChangeFeedbackType === 'error' ? 'alert' : 'status'">{{ emailChangeFeedback }}</p>
            <div class="as-action-buttons">
              <button class="as-button as-button--secondary" type="button" :disabled="isVerifyingEmailChange" @click="emailChangeStep = 'request'; emailChangeErrors.verificationCode = ''; emailChangeFeedback = ''">{{ t('accountSettings.changeEmailAddress') }}</button>
              <button class="as-button as-button--primary" type="submit" :disabled="isVerifyingEmailChange"><span v-if="isVerifyingEmailChange" class="as-spinner" aria-hidden="true"></span>{{ t(isVerifyingEmailChange ? 'accountSettings.verifyingEmail' : 'accountSettings.verifyEmail') }}</button>
            </div>
          </footer>
        </form>

        <form v-else id="as-panel-password" class="as-card as-password-card" role="tabpanel" aria-labelledby="as-tab-password" novalidate @submit.prevent="updatePassword">
          <header class="as-card-heading as-card-heading--password">
            <div>
              <h2>{{ t('accountSettings.changePasswordTitle') }}</h2>
              <p>{{ t('accountSettings.changePasswordDescription') }}</p>
            </div>
            <router-link class="as-forgot-link" :to="{ name: 'forgot-password' }">{{ t('accountSettings.forgotPassword') }}</router-link>
          </header>

          <div class="as-form-fields as-password-fields">
            <label v-for="field in [
              { key: 'current', id: 'as-current-password', label: 'currentPassword', placeholder: 'currentPasswordPlaceholder', autocomplete: 'current-password' },
              { key: 'new', id: 'as-new-password', label: 'newPassword', placeholder: 'newPasswordPlaceholder', autocomplete: 'new-password' },
              { key: 'confirmation', id: 'as-confirm-password', label: 'confirmNewPassword', placeholder: 'confirmPasswordPlaceholder', autocomplete: 'new-password' },
            ]" :key="field.key" class="as-field" :for="field.id">
              <span>{{ t(`accountSettings.${field.label}`) }} <em>*</em></span>
              <span class="as-input-wrap as-input-wrap--password" :class="{ 'has-error': passwordErrors[field.key] }">
                <svg class="as-lock-icon" aria-hidden="true" viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg>
                <input :id="field.id" v-model="passwordForm[field.key]" :type="passwordVisible[field.key] ? 'text' : 'password'" :name="field.key" :autocomplete="field.autocomplete" :placeholder="t(`accountSettings.${field.placeholder}`)" required :aria-invalid="!!passwordErrors[field.key]" :aria-describedby="passwordErrors[field.key] ? `${field.id}-error` : field.key === 'new' ? 'as-password-guidance' : undefined" @input="passwordErrors[field.key] = ''; clearPasswordFeedback()">
                <button class="as-visibility-toggle" type="button" :aria-label="t(passwordVisible[field.key] ? 'login.hidePassword' : 'login.showPassword')" :aria-pressed="passwordVisible[field.key]" @click="passwordVisible[field.key] = !passwordVisible[field.key]">
                  <svg v-if="!passwordVisible[field.key]" aria-hidden="true" viewBox="0 0 24 24"><path d="M2.5 12s3.2-6 9.5-6 9.5 6 9.5 6-3.2 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.7"/></svg>
                  <svg v-else aria-hidden="true" viewBox="0 0 24 24"><path d="m3 3 18 18M10.6 6.2A10.9 10.9 0 0 1 12 6c6.3 0 9.5 6 9.5 6a14 14 0 0 1-3.1 3.7M6.2 6.3C3.8 7.8 2.5 12 2.5 12s3.2 6 9.5 6c1 0 1.9-.2 2.7-.5"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>
                </button>
              </span>
              <small v-if="field.key === 'new'" id="as-password-guidance" class="as-guidance">{{ t('accountSettings.passwordGuidance') }}</small>
              <small v-if="passwordErrors[field.key]" :id="`${field.id}-error`" class="as-error">{{ passwordErrors[field.key] }}</small>
            </label>
          </div>

          <div class="as-password-bottom">
            <aside class="as-security-note">
              <span class="as-security-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3 20 6v5c0 5-3.3 8.3-8 10-4.7-1.7-8-5-8-10V6l8-3Z"/><path d="m9 12 2 2 4-4"/></svg></span>
              <span><strong>{{ t('accountSettings.securityTitle') }}</strong><span>{{ t('accountSettings.securityDescription') }}</span></span>
            </aside>
            <footer class="as-card-actions as-card-actions--password">
              <p v-if="passwordFeedback" class="as-feedback" :class="{ 'is-error': passwordFeedbackType === 'error', 'is-success': passwordFeedbackType === 'success' }" :role="passwordFeedbackType === 'error' ? 'alert' : 'status'">{{ passwordFeedback }}</p>
              <div class="as-action-buttons">
                <button class="as-button as-button--secondary" type="button" :disabled="isChangingPassword" @click="clearPasswordForm">{{ t('common.actions.cancel') }}</button>
                <button class="as-button as-button--primary" type="submit" :disabled="isChangingPassword"><span v-if="isChangingPassword" class="as-spinner" aria-hidden="true"></span>{{ t(isChangingPassword ? 'accountSettings.updatingPassword' : 'accountSettings.updatePassword') }}</button>
              </div>
            </footer>
          </div>
        </form>
      </section>
    </main>
    <CueArenaFooter @notice="showNotice" />
    <CueArenaMobileNav />
    <AppToast :message="toast" show-icon />
  </div>
</template>
