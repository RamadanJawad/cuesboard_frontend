<script setup>
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useStore } from 'vuex';
import CueArenaHeader from '../components/layout/CueArenaHeader.vue';
import AuthVerificationForm from '../components/auth/AuthVerificationForm.vue';
import { authService } from '../services/modules/auth.service';
import { startGoogleLogin } from '../services/googleAuth.js';
import { startFacebookLogin } from '../services/facebookAuth.js';
import '../assets/styles/login.css';

const { t } = useI18n();
const router = useRouter();
const route = useRoute();
const store = useStore();
const email = ref('');
const password = ref('');
const rememberMe = ref(false);
const passwordVisible = ref(false);
const emailError = ref('');
const passwordError = ref('');
const submitError = ref('');
const attemptedSubmit = ref(false);
const isSubmitting = ref(false);
const requiresVerification = ref(false);
const verificationError = ref('');
const isVerifying = ref(false);
const isResending = ref(false);
const resendResetKey = ref(0);
const resendNotice = ref('');
const forgotPasswordOpen = ref(route.name === 'forgot-password');
const recoveryStage = ref('email');
const recoveryCode = ref('');
const newPassword = ref('');
const passwordConfirmation = ref('');
const recoveryLoading = ref(false);
const recoveryError = ref('');
const recoveryNotice = ref('');
const recoveryFieldErrors = ref({ email: '', code: '', password: '', passwordConfirmation: '' });
const newPasswordVisible = ref(false);
const confirmationVisible = ref(false);

watch(() => route.name, (name) => {
  forgotPasswordOpen.value = name === 'forgot-password';
  recoveryStage.value = 'email';
  recoveryCode.value = '';
  recoveryError.value = '';
  recoveryNotice.value = '';
  recoveryFieldErrors.value = { email: '', code: '', password: '', passwordConfirmation: '' };
});

function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function validateEmail() {
  emailError.value = validEmail(email.value) ? '' : t('login.errors.invalidEmail');
  return !emailError.value;
}

function validatePassword() {
  passwordError.value = password.value.trim() ? '' : t('login.errors.passwordRequired');
  return !passwordError.value;
}

async function completeLogin(response) {
  const authenticated = await store.dispatch('auth/establishSession', response);
  if (!authenticated) return false;
  const redirect = typeof route.query.redirect === 'string'
    && route.query.redirect.startsWith('/')
    && !route.query.redirect.startsWith('//')
    ? route.query.redirect
    : { name: 'home' };
  await router.replace(redirect);
  return true;
}

async function submitLogin() {
  if (isSubmitting.value || isVerifying.value || isResending.value) return;
  attemptedSubmit.value = true;
  submitError.value = '';
  const emailIsValid = validateEmail();
  const passwordIsValid = validatePassword();
  if (!email.value.trim()) emailError.value = t('login.errors.invalidEmail');
  if (!emailIsValid || !passwordIsValid) return;

  requiresVerification.value = false;
  isSubmitting.value = true;
  try {
    const response = await authService.login({ email: email.value.trim(), password: password.value });
    if (!response?.data?.token) throw new Error('Login response did not include a token.');
    if (!await completeLogin(response)) submitError.value = t('login.errors.loginFailed');
  } catch (error) {
    if (error?.payload?.errors?.requires_verification === true) {
      requiresVerification.value = true;
      submitError.value = '';
      resendNotice.value = '';
    } else if (error?.status === 401 || /invalid email or password/i.test(error?.payload?.message || '')) {
      submitError.value = t('login.errors.invalidCredentials');
    } else {
      submitError.value = t('login.errors.loginFailed');
    }
  } finally {
    isSubmitting.value = false;
  }
}

function clearSubmitError() {
  submitError.value = '';
  verificationError.value = '';
}

function clearRecoveryFeedback() {
  recoveryError.value = '';
  recoveryNotice.value = '';
}

function normalizeRecoveryCode(value) {
  return value
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/\D/g, '')
    .slice(0, 4);
}

function resetRecoveryFieldErrors() {
  recoveryFieldErrors.value = { email: '', code: '', password: '', passwordConfirmation: '' };
}

function showRecoveryFieldErrors(error) {
  const errors = error?.payload?.errors;
  if (!Array.isArray(errors)) return false;
  const fieldMap = { email: 'email', code: 'code', password: 'password', password_confirmation: 'passwordConfirmation' };
  let applied = false;
  for (const item of errors) {
    const field = fieldMap[item?.field];
    if (!field || !item?.msg) continue;
    recoveryFieldErrors.value[field] = item.msg;
    applied = true;
  }
  return applied;
}

async function requestPasswordReset() {
  if (recoveryLoading.value || isSubmitting.value || isVerifying.value || isResending.value) return;
  clearRecoveryFeedback();
  resetRecoveryFieldErrors();
  if (!validEmail(email.value)) {
    recoveryFieldErrors.value.email = t('login.errors.invalidEmail');
    return;
  }

  recoveryLoading.value = true;
  try {
    const response = await authService.requestPasswordReset({ email: email.value.trim() });
    recoveryStage.value = 'reset';
    recoveryNotice.value = response?.message || t('login.recovery.codeSent');
  } catch (error) {
    const hasFieldError = showRecoveryFieldErrors(error);
    if (!hasFieldError) recoveryError.value = error?.payload?.message || t('login.recovery.requestFailed');
  } finally {
    recoveryLoading.value = false;
  }
}

async function submitPasswordReset() {
  if (recoveryLoading.value || isSubmitting.value || isVerifying.value || isResending.value) return;
  clearRecoveryFeedback();
  resetRecoveryFieldErrors();
  recoveryCode.value = normalizeRecoveryCode(recoveryCode.value);
  if (recoveryCode.value.length !== 4) recoveryFieldErrors.value.code = t('login.recovery.codeRequired');
  if (newPassword.value.length < 8) {
    recoveryFieldErrors.value.password = newPassword.value
      ? t('login.recovery.passwordTooShort')
      : t('login.recovery.passwordRequired');
  }
  if (!passwordConfirmation.value) recoveryFieldErrors.value.passwordConfirmation = t('login.recovery.confirmPasswordRequired');
  else if (passwordConfirmation.value !== newPassword.value) recoveryFieldErrors.value.passwordConfirmation = t('login.recovery.passwordMismatch');
  if (Object.values(recoveryFieldErrors.value).some(Boolean)) return;

  recoveryLoading.value = true;
  try {
    const response = await authService.resetPassword({
      email: email.value.trim(),
      code: recoveryCode.value,
      password: newPassword.value,
      password_confirmation: passwordConfirmation.value,
    });
    recoveryStage.value = 'done';
    recoveryNotice.value = response?.message || t('login.recovery.resetSuccess');
  } catch (error) {
    const hasFieldError = showRecoveryFieldErrors(error);
    if (!hasFieldError) recoveryError.value = error?.payload?.message || t('login.recovery.resetFailed');
  } finally {
    recoveryLoading.value = false;
  }
}

function changeRecoveryEmail() {
  clearRecoveryFeedback();
  resetRecoveryFieldErrors();
  recoveryStage.value = 'email';
  recoveryCode.value = '';
  newPassword.value = '';
  passwordConfirmation.value = '';
}

function returnToLogin() {
  changeRecoveryEmail();
  forgotPasswordOpen.value = false;
  router.replace({ name: 'login' });
}

function changeVerificationEmail() {
  requiresVerification.value = false;
  verificationError.value = '';
  resendNotice.value = '';
  password.value = '';
  passwordError.value = '';
  submitError.value = '';
}

async function verifyEmail(code) {
  if (isSubmitting.value || isVerifying.value || isResending.value) return;
  if (!code || code.length !== 4) {
    verificationError.value = t('login.errors.verificationCodeRequired');
    return;
  }
  isVerifying.value = true;
  verificationError.value = '';
  try {
    const response = await authService.verify({
      email: email.value.trim(),
      verification_code: code,
    });
    if (response?.data?.token) {
      if (!await completeLogin(response)) verificationError.value = t('login.errors.verificationFailed');
    } else {
      await router.replace({ name: 'login' });
    }
  } catch (error) {
    const codeError = error?.payload?.errors?.find?.((item) => item?.field === 'verification_code');
    verificationError.value = codeError
      ? t('login.errors.verificationCodeInvalid')
      : t('login.errors.verificationFailed');
  } finally {
    isVerifying.value = false;
  }
}

async function requestVerificationResend() {
  if (isResending.value || isVerifying.value || isSubmitting.value) return;
  isResending.value = true;
  resendNotice.value = '';
  try {
    const response = await authService.login({ email: email.value.trim(), password: password.value });
    if (response?.data?.token) {
      if (!await completeLogin(response)) resendNotice.value = t('authVerification.resendFailed');
      return;
    }
    throw new Error('Login response did not include a token.');
  } catch (error) {
    if (error?.payload?.errors?.requires_verification === true) {
      resendNotice.value = t('authVerification.resendSuccess');
      resendResetKey.value += 1;
    } else {
      resendNotice.value = t('authVerification.resendFailed');
    }
  } finally {
    isResending.value = false;
  }
}
</script>

<template>
  <div class="login-page">
    <CueArenaHeader auth-minimal container-class="app-container" />

    <main class="login-main">
      <section class="login-promo" :aria-label="t('login.welcomeEyebrow')">
        <div class="login-promo__photo" aria-hidden="true"></div>
        <div class="login-promo__copy">
          <p class="login-promo__eyebrow"><span></span>{{ t('login.welcomeEyebrow') }}</p>
          <h1 class="login-promo__title">
            <span>{{ t('login.heroTitleFirst') }}</span>
            <span>{{ t('login.heroTitleSecond') }}</span>
          </h1>
          <p class="login-promo__description">
            <span>{{ t('login.heroDescriptionStart') }}</span>
            <span>{{ t('login.heroDescriptionMiddle') }}</span>
            <span>{{ t('login.heroDescriptionEnd') }}</span>
          </p>

          <ul class="login-features">
            <li class="login-feature">
              <span class="login-feature__icon"><svg aria-hidden="true"><use href="#i-trophy" /></svg></span>
              <span class="login-feature__copy"><strong>{{ t('login.features.tournaments') }}</strong><small>{{ t('login.features.tournamentsDescription') }}</small></span>
            </li>
            <li class="login-feature">
              <span class="login-feature__icon"><svg aria-hidden="true"><use href="#org-seed-crown" /></svg></span>
              <span class="login-feature__copy"><strong>{{ t('login.features.leagues') }}</strong><small>{{ t('login.features.leaguesDescription') }}</small></span>
            </li>
            <li class="login-feature">
              <span class="login-feature__icon"><svg aria-hidden="true"><use href="#i-bars" /></svg></span>
              <span class="login-feature__copy"><strong>{{ t('login.features.rankings') }}</strong><small>{{ t('login.features.rankingsDescription') }}</small></span>
            </li>
          </ul>
        </div>
      </section>

      <section class="login-card" :aria-labelledby="requiresVerification ? 'auth-verification-title' : forgotPasswordOpen ? 'recovery-title' : 'login-title'">
        <header v-if="forgotPasswordOpen" class="login-card__heading login-recovery__heading">
          <h2 id="recovery-title">{{ t(recoveryStage === 'email' ? 'login.recovery.emailTitle' : recoveryStage === 'reset' ? 'login.recovery.resetTitle' : 'login.recovery.successTitle') }}</h2>
          <p>{{ t(recoveryStage === 'email' ? 'login.recovery.emailDescription' : recoveryStage === 'reset' ? 'login.recovery.resetDescription' : 'login.recovery.successDescription') }}</p>
        </header>
        <header v-else-if="!requiresVerification" class="login-card__heading">
          <h2 id="login-title">{{ t('login.welcomeBack') }}</h2>
          <p>{{ t('login.subtitle') }}</p>
        </header>

        <form v-if="!requiresVerification && !forgotPasswordOpen" class="login-form" autocomplete="off" novalidate @submit.prevent="submitLogin">
          <div class="login-field">
            <label for="login-email">{{ t('login.email') }}</label>
            <div class="login-input-wrap" :class="{ 'has-error': emailError }">
              <svg class="login-input-icon" aria-hidden="true"><use href="#org-mail" /></svg>
              <input
                id="login-email"
                v-model="email"
                type="email"
                name="email"
                dir="ltr"
                autocomplete="off"
                inputmode="email"
                :placeholder="t('login.emailPlaceholder')"
                :aria-invalid="Boolean(emailError)"
                :aria-describedby="emailError ? 'login-email-error' : undefined"
                @input="clearSubmitError(); if (attemptedSubmit) validateEmail()"
                @blur="attemptedSubmit && validateEmail()"
              >
              <p v-if="emailError" id="login-email-error" class="login-field-error">{{ emailError }}</p>
            </div>
          </div>

          <div class="login-field">
            <label for="login-password">{{ t('login.password') }}</label>
            <div class="login-input-wrap login-input-wrap--password" :class="{ 'has-error': passwordError }">
              <svg class="login-input-icon" aria-hidden="true"><use href="#org-lock" /></svg>
              <input
                id="login-password"
                v-model="password"
                :type="passwordVisible ? 'text' : 'password'"
                name="password"
                autocomplete="off"
                :placeholder="t('login.passwordPlaceholder')"
                :aria-invalid="Boolean(passwordError)"
                :aria-describedby="passwordError ? 'login-password-error' : undefined"
                @input="clearSubmitError(); if (attemptedSubmit) validatePassword()"
              >
              <button
                class="login-password-toggle"
                type="button"
                :aria-label="t(passwordVisible ? 'login.hidePassword' : 'login.showPassword')"
                :aria-pressed="passwordVisible"
                @click="passwordVisible = !passwordVisible"
              >
                <svg aria-hidden="true"><use :href="passwordVisible ? '#org-eye' : '#org-eye-off'" /></svg>
              </button>
              <p v-if="passwordError" id="login-password-error" class="login-field-error">{{ passwordError }}</p>
            </div>
          </div>

          <div class="login-options">
            <label class="login-remember" for="login-remember">
              <input id="login-remember" v-model="rememberMe" type="checkbox" name="remember">
              <span class="login-remember__box" aria-hidden="true"><svg><use href="#i-check" /></svg></span>
              <span>{{ t('login.rememberMe') }}</span>
            </label>
            <router-link class="login-text-link" :to="{ name: 'forgot-password' }">{{ t('login.forgotPassword') }}</router-link>
          </div>

          <p v-if="submitError" class="login-submit-error" role="alert">{{ submitError }}</p>
          <button class="login-submit" type="submit" :disabled="isSubmitting" :aria-busy="isSubmitting">
            <span>{{ t(isSubmitting ? 'login.signingIn' : 'login.signIn') }}</span>
            <svg v-if="!isSubmitting" aria-hidden="true"><use href="#i-arrow" /></svg>
            <span v-else class="login-spinner" aria-hidden="true"></span>
          </button>
        </form>

        <AuthVerificationForm
          v-else-if="requiresVerification"
          :email="email"
          :back-label="t('authVerification.backToLogin')"
          :loading="isVerifying"
          :error="verificationError"
          :notice="resendNotice"
          :resend-loading="isResending"
          :resend-reset-key="resendResetKey"
          @verify="verifyEmail"
          @back="changeVerificationEmail"
          @change-email="changeVerificationEmail"
          @resend="requestVerificationResend"
          @clear-error="verificationError = ''; resendNotice = ''"
        />

        <section v-else class="login-recovery" aria-live="polite">
          <button v-if="recoveryStage !== 'done'" class="login-recovery__back" type="button" :disabled="recoveryLoading" @click="returnToLogin">
            <svg aria-hidden="true"><use href="#i-arrow" /></svg>
            <span>{{ t('login.destinations.backToLogin') }}</span>
          </button>

          <form v-if="recoveryStage === 'email'" class="login-form login-recovery__form" novalidate @submit.prevent="requestPasswordReset">
            <div class="login-field">
              <label for="recovery-email">{{ t('login.email') }}</label>
              <div class="login-input-wrap" :class="{ 'has-error': recoveryFieldErrors.email }">
                <svg class="login-input-icon" aria-hidden="true"><use href="#org-mail" /></svg>
                <input id="recovery-email" v-model="email" type="email" name="email" dir="ltr" autocomplete="email" inputmode="email" :placeholder="t('login.emailPlaceholder')" :aria-invalid="Boolean(recoveryFieldErrors.email)" :aria-describedby="recoveryFieldErrors.email ? 'recovery-email-error' : undefined" @input="clearRecoveryFeedback(); recoveryFieldErrors.email = ''">
                <p v-if="recoveryFieldErrors.email" id="recovery-email-error" class="login-field-error">{{ recoveryFieldErrors.email }}</p>
              </div>
            </div>
            <p v-if="recoveryError" class="login-submit-error" role="alert">{{ recoveryError }}</p>
            <button class="login-submit login-recovery__submit" type="submit" :disabled="recoveryLoading" :aria-busy="recoveryLoading">
              <span>{{ t(recoveryLoading ? 'login.recovery.sending' : 'login.recovery.sendCode') }}</span>
              <svg v-if="!recoveryLoading" aria-hidden="true"><use href="#i-arrow" /></svg>
              <span v-else class="login-spinner" aria-hidden="true"></span>
            </button>
          </form>

          <form v-else-if="recoveryStage === 'reset'" class="login-form login-recovery__form" novalidate @submit.prevent="submitPasswordReset">
            <div class="login-recovery__email">
              <span>{{ t('login.recovery.codeSentTo') }}</span>
              <strong dir="ltr">{{ email }}</strong>
              <button type="button" :disabled="recoveryLoading" @click="changeRecoveryEmail">{{ t('authVerification.changeEmail') }}</button>
            </div>

            <div class="login-field">
              <label for="recovery-code">{{ t('login.recovery.code') }}</label>
              <div class="login-input-wrap login-recovery__code-wrap" :class="{ 'has-error': recoveryFieldErrors.code }">
                <svg class="login-input-icon" aria-hidden="true"><use href="#org-lock" /></svg>
                <input id="recovery-code" v-model="recoveryCode" type="text" name="code" dir="ltr" inputmode="numeric" autocomplete="one-time-code" maxlength="4" placeholder="••••" :aria-invalid="Boolean(recoveryFieldErrors.code)" :aria-describedby="recoveryFieldErrors.code ? 'recovery-code-error' : undefined" @input="recoveryCode = normalizeRecoveryCode(recoveryCode); clearRecoveryFeedback(); recoveryFieldErrors.code = ''">
                <p v-if="recoveryFieldErrors.code" id="recovery-code-error" class="login-field-error">{{ recoveryFieldErrors.code }}</p>
              </div>
            </div>

            <div class="login-field">
              <label for="recovery-password">{{ t('login.recovery.newPassword') }}</label>
              <div class="login-input-wrap login-input-wrap--password" :class="{ 'has-error': recoveryFieldErrors.password }">
                <svg class="login-input-icon" aria-hidden="true"><use href="#org-lock" /></svg>
                <input id="recovery-password" v-model="newPassword" :type="newPasswordVisible ? 'text' : 'password'" name="new-password" autocomplete="new-password" :placeholder="t('login.passwordPlaceholder')" :aria-invalid="Boolean(recoveryFieldErrors.password)" :aria-describedby="recoveryFieldErrors.password ? 'recovery-password-error' : undefined" @input="clearRecoveryFeedback(); recoveryFieldErrors.password = newPassword.length >= 8 ? '' : newPassword ? t('login.recovery.passwordTooShort') : ''">
                <button class="login-password-toggle" type="button" :aria-label="t(newPasswordVisible ? 'login.hidePassword' : 'login.showPassword')" :aria-pressed="newPasswordVisible" @click="newPasswordVisible = !newPasswordVisible"><svg aria-hidden="true"><use :href="newPasswordVisible ? '#org-eye' : '#org-eye-off'" /></svg></button>
                <p v-if="recoveryFieldErrors.password" id="recovery-password-error" class="login-field-error">{{ recoveryFieldErrors.password }}</p>
              </div>
            </div>

            <div class="login-field">
              <label for="recovery-password-confirmation">{{ t('signup.confirmPassword') }}</label>
              <div class="login-input-wrap login-input-wrap--password" :class="{ 'has-error': recoveryFieldErrors.passwordConfirmation }">
                <svg class="login-input-icon" aria-hidden="true"><use href="#org-lock" /></svg>
                <input id="recovery-password-confirmation" v-model="passwordConfirmation" :type="confirmationVisible ? 'text' : 'password'" name="new-password-confirmation" autocomplete="new-password" :placeholder="t('signup.confirmPassword')" :aria-invalid="Boolean(recoveryFieldErrors.passwordConfirmation)" :aria-describedby="recoveryFieldErrors.passwordConfirmation ? 'recovery-confirmation-error' : undefined" @input="clearRecoveryFeedback(); recoveryFieldErrors.passwordConfirmation = ''">
                <button class="login-password-toggle" type="button" :aria-label="t(confirmationVisible ? 'login.hidePassword' : 'login.showPassword')" :aria-pressed="confirmationVisible" @click="confirmationVisible = !confirmationVisible"><svg aria-hidden="true"><use :href="confirmationVisible ? '#org-eye' : '#org-eye-off'" /></svg></button>
                <p v-if="recoveryFieldErrors.passwordConfirmation" id="recovery-confirmation-error" class="login-field-error">{{ recoveryFieldErrors.passwordConfirmation }}</p>
              </div>
            </div>

            <p v-if="recoveryNotice" class="login-recovery__notice" role="status">{{ recoveryNotice }}</p>
            <p v-if="recoveryError" class="login-submit-error" role="alert">{{ recoveryError }}</p>
            <button class="login-submit login-recovery__submit" type="submit" :disabled="recoveryLoading" :aria-busy="recoveryLoading">
              <span>{{ t(recoveryLoading ? 'login.recovery.updating' : 'login.recovery.updatePassword') }}</span>
              <svg v-if="!recoveryLoading" aria-hidden="true"><use href="#i-arrow" /></svg>
              <span v-else class="login-spinner" aria-hidden="true"></span>
            </button>
          </form>

          <div v-else class="login-recovery__success">
            <span class="login-recovery__success-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m5 12 4 4L19 6" /></svg></span>
            <p role="status">{{ recoveryNotice }}</p>
            <button class="login-submit login-recovery__submit" type="button" @click="returnToLogin">{{ t('login.destinations.backToLogin') }}</button>
          </div>
        </section>

        <template v-if="!requiresVerification && !forgotPasswordOpen">
        <div class="login-divider"><span></span><b>{{ t('login.continueWith') }}</b><span></span></div>

        <div class="login-socials">
          <button class="login-social" type="button" @click="startGoogleLogin">
            <span class="login-social__google" aria-hidden="true">G</span>
            <span>{{ t('login.google') }}</span>
          </button>
          <button class="login-social" type="button" @click="startFacebookLogin">
            <span class="login-social__facebook" aria-hidden="true">f</span>
            <span>{{ t('login.facebook') }}</span>
          </button>
        </div>

        <p class="login-signup">{{ t('login.noAccount') }} <router-link class="login-text-link" :to="{ name: 'signup' }">{{ t('login.signUp') }}</router-link></p>
        </template>
      </section>
    </main>
  </div>
</template>
