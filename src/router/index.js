import { createRouter, createWebHistory } from 'vue-router';
import { routes } from './routes/index.js';
import { store } from '../store';
import { getAdminImpersonationContext } from '../services/api/client.js';

export const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) {
      return savedPosition;
    }
    if (to.hash) {
      return { el: to.hash, behavior: 'smooth' };
    }
    return { top: 0 };
  },
});

router.beforeEach(async (to) => {
  const requiresAuth = to.matched.some((record) => record.meta.requiresAuth);
  const authPage = ['login', 'signup', 'forgot-password'].includes(to.name);
  const guestOnlyPage = ['login', 'signup'].includes(to.name);

  if (requiresAuth || authPage) await store.dispatch('auth/initialize');

  const adminImpersonation = getAdminImpersonationContext();
  const authStatus = store.getters['auth/status'];
  if (adminImpersonation && authPage && authStatus !== 'authenticated') {
    return { name: 'admin-organizer-handoff' };
  }
  if (requiresAuth && authStatus !== 'authenticated') {
    if (adminImpersonation) return { name: 'admin-organizer-handoff' };
    if (authStatus === 'unavailable') return { name: 'home', query: { authUnavailable: '1' } };
    return { name: 'login', query: { redirect: to.fullPath } };
  }
  if (guestOnlyPage && authStatus === 'authenticated') {
    return adminImpersonation ? { name: 'organizer-overview' } : { name: 'home' };
  }
});

router.afterEach((to) => {
  if (to.meta?.title) {
    document.title = to.meta.title;
  }
});
