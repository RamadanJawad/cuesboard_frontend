<script setup>
import { reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useStore } from 'vuex';
import CueArenaHeader from '../components/layout/CueArenaHeader.vue';
import AuthVerificationForm from '../components/auth/AuthVerificationForm.vue';
import { authService } from '../services/modules/auth.service';
import { startGoogleLogin } from '../services/googleAuth.js';
import { startFacebookLogin } from '../services/facebookAuth.js';
import '../assets/styles/login.css';
import '../assets/styles/signup.css';

const { t } = useI18n();
const router = useRouter();
const store = useStore();
const fullName = ref('');
const email = ref('');
const password = ref('');
const confirmPassword = ref('');
const termsAccepted = ref(false);
const passwordVisible = ref(false);
const confirmPasswordVisible = ref(false);
const attemptedSubmit = ref(false);
const isSubmitting = ref(false);
const submitError = ref('');
const verificationOpen = ref(false);
const verificationError = ref('');
const isVerifying = ref(false);
const isResending = ref(false);
const resendResetKey = ref(0);
const resendNotice = ref('');
const legalNotice = ref('');
const errors = reactive({ fullName: '', email: '', password: '', confirmPassword: '', terms: '' });

function validateField(field) {
  if (field === 'fullName') {
    errors.fullName = fullName.value.trim().length >= 2 ? '' : t('signup.errors.fullNameRequired');
  }
  if (field === 'email') {
    errors.email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()) ? '' : t('signup.errors.invalidEmail');
  }
  if (field === 'password') {
    errors.password = password.value.length >= 8 ? '' : t('signup.errors.passwordTooShort');
    if (confirmPassword.value) validateField('confirmPassword');
  }
  if (field === 'confirmPassword') {
    errors.confirmPassword = confirmPassword.value && confirmPassword.value === password.value
      ? ''
      : t(confirmPassword.value ? 'signup.errors.passwordMismatch' : 'signup.errors.confirmPasswordRequired');
  }
  if (field === 'terms') {
    errors.terms = termsAccepted.value ? '' : t('signup.errors.termsRequired');
  }
  return !errors[field];
}

function validateForm() {
  const valid = ['fullName', 'email', 'password', 'confirmPassword', 'terms']
    .map((field) => validateField(field))
    .every(Boolean);
  return valid;
}

function clearSubmitError() {
  submitError.value = '';
  legalNotice.value = '';
}

function handleInput(field) {
  clearSubmitError();
  if (attemptedSubmit.value) validateField(field);
}

function applyRegistrationFieldErrors(error) {
  const apiErrors = error?.payload?.errors;
  if (!Array.isArray(apiErrors)) return false;

  const fieldMap = { name: 'fullName', email: 'email', password: 'password', password_confirmation: 'confirmPassword' };
  let applied = false;
  for (const item of apiErrors) {
    const field = fieldMap[item?.field];
    if (!field || !item?.msg) continue;
    errors[field] = field === 'email' && /already been taken/i.test(item.msg)
      ? t('signup.errors.emailTaken')
      : item.msg;
    applied = true;
  }
  return applied;
}

async function submitSignup() {
  if (isSubmitting.value || isVerifying.value || isResending.value) return;
  attemptedSubmit.value = true;
  clearSubmitError();
  if (!validateForm()) return;

  isSubmitting.value = true;
  try {
    const response = await authService.register({
      name: fullName.value.trim(),
      email: email.value.trim(),
      password: password.value,
      password_confirmation: confirmPassword.value,
    });
    if (response?.success !== 1) throw new Error('Registration response did not indicate success.');
    verificationError.value = '';
    resendNotice.value = '';
    verificationOpen.value = true;
  } catch (error) {
    if (!applyRegistrationFieldErrors(error)) {
      submitError.value = t('signup.errors.registrationFailed');
    }
  } finally {
    isSubmitting.value = false;
  }
}

function changeVerificationEmail() {
  verificationOpen.value = false;
  verificationError.value = '';
  resendNotice.value = '';
}

function applyVerificationFieldError(error) {
  if (!Array.isArray(error?.payload?.errors)) return false;
  const codeError = error.payload.errors.find((item) => item?.field === 'verification_code' && item?.msg);
  if (!codeError) return false;

  verificationError.value = /invalid or has expired/i.test(codeError.msg)
    ? t('signup.errors.verificationCodeInvalid')
    : codeError.msg;
  return true;
}

async function submitVerification(code) {
  if (isSubmitting.value || isVerifying.value || isResending.value) return;
  if (!code || code.length !== 4) {
    verificationError.value = t('signup.errors.verificationCodeRequired');
    return;
  }

  isVerifying.value = true;
  verificationError.value = '';
  try {
    const response = await authService.verify({
      email: email.value.trim(),
      verification_code: code,
    });
    if (response?.success !== 1) throw new Error('Email verification did not succeed.');
    if (!response?.data?.token) {
      verificationOpen.value = false;
      await router.replace({ name: 'login' });
      return;
    }
    const authenticated = await store.dispatch('auth/establishSession', response);
    if (!authenticated) {
      verificationError.value = t('signup.errors.verificationFailed');
      return;
    }
    await router.replace({ name: 'home' });
  } catch (error) {
    if (!applyVerificationFieldError(error)) {
      verificationError.value = t('signup.errors.verificationFailed');
    }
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
      const authenticated = await store.dispatch('auth/establishSession', response);
      if (!authenticated) resendNotice.value = t('authVerification.resendFailed');
      else await router.replace({ name: 'home' });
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

function showLegalNotice() {
  legalNotice.value = t('signup.legalUnavailable');
}
</script>

<template>
  <div class="login-page signup-page">
    <CueArenaHeader auth-minimal container-class="app-container" />

    <main class="signup-main">
      <section class="signup-copy" :aria-labelledby="'signup-promo-title'">
        <p class="signup-eyebrow">{{ t('signup.eyebrow') }}</p>
        <h1 id="signup-promo-title" class="signup-title">
          <span>{{ t('signup.titleFirst') }}</span>
          <span>{{ t('signup.titleSecond') }}</span>
        </h1>
        <p class="signup-description">{{ t('signup.description') }}</p>

        <ul class="signup-features">
          <li class="signup-feature">
            <span class="signup-feature__icon"><svg aria-hidden="true"><use href="#org-users" /></svg></span>
            <span class="signup-feature__copy">
              <strong>{{ t('signup.features.leagues') }}</strong>
              <small>{{ t('signup.features.leaguesDescription') }}</small>
            </span>
          </li>
          <li class="signup-feature">
            <span class="signup-feature__icon"><svg aria-hidden="true"><use href="#i-bars" /></svg></span>
            <span class="signup-feature__copy">
              <strong>{{ t('signup.features.rankings') }}</strong>
              <small>{{ t('signup.features.rankingsDescription') }}</small>
            </span>
          </li>
          <li class="signup-feature">
            <span class="signup-feature__icon"><svg aria-hidden="true"><use href="#i-trophy" /></svg></span>
            <span class="signup-feature__copy">
              <strong>{{ t('signup.features.tournaments') }}</strong>
              <small>{{ t('signup.features.tournamentsDescription') }}</small>
            </span>
          </li>
        </ul>
      </section>

      <figure class="signup-photo">
        <img src="/images/background.png" :alt="t('signup.photoAlt')">
      </figure>

      <section class="login-card signup-card" :aria-labelledby="verificationOpen ? 'auth-verification-title' : 'signup-title'">
        <header v-if="!verificationOpen" class="login-card__heading signup-card__heading">
          <h2 id="signup-title">{{ t('signup.createAccount') }}</h2>
          <p>{{ t('signup.subtitle') }}</p>
        </header>

        <form v-if="!verificationOpen" class="login-form signup-form" novalidate @submit.prevent="submitSignup">
          <div class="login-field">
            <label class="signup-sr-only" for="signup-name">{{ t('signup.fullName') }}</label>
            <div class="login-input-wrap" :class="{ 'has-error': errors.fullName }">
              <svg class="login-input-icon" aria-hidden="true"><use href="#i-user" /></svg>
              <input
                id="signup-name"
                v-model="fullName"
                type="text"
                name="name"
                autocomplete="name"
                :placeholder="t('signup.fullName')"
                :aria-invalid="Boolean(errors.fullName)"
                :aria-describedby="errors.fullName ? 'signup-name-error' : undefined"
                @input="handleInput('fullName')"
                @blur="attemptedSubmit && validateField('fullName')"
              >
              <p v-if="errors.fullName" id="signup-name-error" class="login-field-error">{{ errors.fullName }}</p>
            </div>
          </div>

          <div class="login-field">
            <label class="signup-sr-only" for="signup-email">{{ t('signup.email') }}</label>
            <div class="login-input-wrap" :class="{ 'has-error': errors.email }">
              <svg class="login-input-icon" aria-hidden="true"><use href="#org-mail" /></svg>
              <input
                id="signup-email"
                v-model="email"
                type="email"
                name="email"
                dir="ltr"
                autocomplete="email"
                inputmode="email"
                :placeholder="t('signup.email')"
                :aria-invalid="Boolean(errors.email)"
                :aria-describedby="errors.email ? 'signup-email-error' : undefined"
                @input="handleInput('email')"
                @blur="attemptedSubmit && validateField('email')"
              >
              <p v-if="errors.email" id="signup-email-error" class="login-field-error">{{ errors.email }}</p>
            </div>
          </div>

          <div class="login-field">
            <label class="signup-sr-only" for="signup-password">{{ t('signup.password') }}</label>
            <div class="login-input-wrap login-input-wrap--password" :class="{ 'has-error': errors.password }">
              <svg class="login-input-icon" aria-hidden="true"><use href="#org-lock" /></svg>
              <input
                id="signup-password"
                v-model="password"
                :type="passwordVisible ? 'text' : 'password'"
                name="new-password"
                autocomplete="new-password"
                :placeholder="t('signup.password')"
                :aria-invalid="Boolean(errors.password)"
                :aria-describedby="errors.password ? 'signup-password-error' : undefined"
                @input="handleInput('password')"
                @blur="attemptedSubmit && validateField('password')"
              >
              <button
                class="login-password-toggle"
                type="button"
                :aria-label="t(passwordVisible ? 'login.hidePassword' : 'login.showPassword')"
                :aria-pressed="passwordVisible"
                @click="passwordVisible = !passwordVisible"
              ><svg aria-hidden="true"><use :href="passwordVisible ? '#org-eye' : '#org-eye-off'" /></svg></button>
              <p v-if="errors.password" id="signup-password-error" class="login-field-error">{{ errors.password }}</p>
            </div>
          </div>

          <div class="login-field">
            <label class="signup-sr-only" for="signup-confirm-password">{{ t('signup.confirmPassword') }}</label>
            <div class="login-input-wrap login-input-wrap--password" :class="{ 'has-error': errors.confirmPassword }">
              <svg class="login-input-icon" aria-hidden="true"><use href="#org-lock" /></svg>
              <input
                id="signup-confirm-password"
                v-model="confirmPassword"
                :type="confirmPasswordVisible ? 'text' : 'password'"
                name="confirm-password"
                autocomplete="new-password"
                :placeholder="t('signup.confirmPassword')"
                :aria-invalid="Boolean(errors.confirmPassword)"
                :aria-describedby="errors.confirmPassword ? 'signup-confirm-password-error' : undefined"
                @input="handleInput('confirmPassword')"
                @blur="attemptedSubmit && validateField('confirmPassword')"
              >
              <button
                class="login-password-toggle"
                type="button"
                :aria-label="t(confirmPasswordVisible ? 'login.hidePassword' : 'login.showPassword')"
                :aria-pressed="confirmPasswordVisible"
                @click="confirmPasswordVisible = !confirmPasswordVisible"
              ><svg aria-hidden="true"><use :href="confirmPasswordVisible ? '#org-eye' : '#org-eye-off'" /></svg></button>
              <p v-if="errors.confirmPassword" id="signup-confirm-password-error" class="login-field-error">{{ errors.confirmPassword }}</p>
            </div>
          </div>

          <div class="signup-terms-wrap">
            <div class="login-remember signup-terms">
              <label class="signup-terms__label" for="signup-terms">
                <input
                  id="signup-terms"
                  v-model="termsAccepted"
                  type="checkbox"
                  name="terms"
                  :aria-invalid="Boolean(errors.terms)"
                  :aria-describedby="errors.terms ? 'signup-terms-error' : undefined"
                  @change="handleInput('terms'); attemptedSubmit && validateField('terms')"
                >
                <span class="login-remember__box" aria-hidden="true"><svg><use href="#i-check" /></svg></span>
                <span>{{ t('signup.agreeTo') }}</span>
              </label>
              <button class="signup-legal-link" type="button" @click="showLegalNotice">{{ t('signup.termsAndPrivacy') }}</button>
            </div>
            <p v-if="errors.terms" id="signup-terms-error" class="signup-terms-error" role="alert">{{ errors.terms }}</p>
            <p v-if="legalNotice" class="signup-legal-notice" role="status">{{ legalNotice }}</p>
          </div>

          <p v-if="submitError" class="login-submit-error" role="alert">{{ submitError }}</p>
          <button class="login-submit signup-submit" type="submit" :disabled="isSubmitting" :aria-busy="isSubmitting">
            <span>{{ t(isSubmitting ? 'signup.creatingAccount' : 'signup.createAccount') }}</span>
            <svg v-if="!isSubmitting" aria-hidden="true"><use href="#i-arrow" /></svg>
            <span v-else class="signup-spinner" aria-hidden="true"></span>
          </button>
        </form>

        <AuthVerificationForm
          v-if="verificationOpen"
          :email="email"
          :back-label="t('authVerification.backToSignup')"
          :loading="isVerifying"
          :error="verificationError"
          :notice="resendNotice"
          :resend-loading="isResending"
          :resend-reset-key="resendResetKey"
          @verify="submitVerification"
          @back="changeVerificationEmail"
          @change-email="changeVerificationEmail"
          @resend="requestVerificationResend"
          @clear-error="verificationError = ''; resendNotice = ''"
        />

        <template v-if="!verificationOpen">
        <div class="login-divider signup-divider"><span></span><b>{{ t('login.continueWith') }}</b><span></span></div>

        <div class="login-socials signup-socials">
          <button class="login-social" type="button" @click="startGoogleLogin">
            <span class="login-social__google" aria-hidden="true">G</span>
            <span>{{ t('login.google') }}</span>
          </button>
          <button class="login-social" type="button" @click="startFacebookLogin">
            <span class="login-social__facebook" aria-hidden="true">f</span>
            <span>{{ t('login.facebook') }}</span>
          </button>
        </div>

        <p class="login-signup signup-signin">{{ t('signup.haveAccount') }} <router-link class="login-text-link" :to="{ name: 'login' }">{{ t('signup.signIn') }}</router-link></p>
        </template>
      </section>
    </main>

  </div>
</template>
