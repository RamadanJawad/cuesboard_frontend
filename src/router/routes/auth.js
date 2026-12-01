import LoginView from '../../views/LoginView.vue';
import SignupView from '../../views/SignupView.vue';

export const authRoutes = [
  {
    path: '/auth/facebook/callback',
    name: 'facebook-callback',
    component: () => import('../../views/FacebookCallbackView.vue'),
    meta: { title: 'Facebook Sign In — CueBoard' },
  },
  {
    path: '/auth/google/callback',
    name: 'google-callback',
    component: () => import('../../views/GoogleCallbackView.vue'),
    meta: { title: 'Google Sign In — CueBoard' },
  },
  {
    path: '/login',
    name: 'login',
    component: LoginView,
    meta: { title: 'Sign In — CueBoard' },
  },
  {
    path: '/forgot-password',
    name: 'forgot-password',
    component: LoginView,
    meta: { title: 'Password Recovery — CueBoard' },
  },
  {
    path: '/signup',
    name: 'signup',
    component: SignupView,
    meta: { title: 'Create Account — CueBoard' },
  },
];
