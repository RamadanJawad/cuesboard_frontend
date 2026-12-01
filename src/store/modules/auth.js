import { authService } from '../../services/modules/auth.service.js';
import {
  clearAuthSession,
  getAuthSessionSnapshot,
  isCurrentAuthSession,
  saveAuthSession,
} from '../../services/api/client.js';

function profileFromResponse(response) {
  const data = response?.data;
  const user = data?.user || data;
  if (!user || typeof user !== 'object' || Array.isArray(user)) return null;
  if (user.id === undefined || typeof user.name !== 'string' || !user.name.trim()
    || typeof user.email !== 'string' || !user.email.trim()) return null;
  return user;
}

export function createAuthModule({ service = authService, sessions = null } = {}) {
  const session = sessions || {
    snapshot: getAuthSessionSnapshot,
    current: isCurrentAuthSession,
    save: saveAuthSession,
    clear: clearAuthSession,
  };
  let activeValidation = null;

  async function applyProfileUpdate(context, response, snapshot) {
    if (!session.current(snapshot)) return null;
    const updatedUser = profileFromResponse(response);
    if (!updatedUser) throw new Error('The account update response was incomplete.');
    context.commit('SET_AUTHENTICATED', { generation: snapshot.generation, user: updatedUser });

    try {
      const refreshedResponse = await service.getProfile(snapshot);
      if (!session.current(snapshot)) return null;
      const refreshedUser = profileFromResponse(refreshedResponse);
      if (refreshedUser) {
        context.commit('SET_AUTHENTICATED', { generation: snapshot.generation, user: refreshedUser });
        return refreshedUser;
      }
    } catch (error) {
      const current = session.snapshot();
      if (error?.status === 401 || error?.payload?.code === 401) {
        if (session.current(snapshot)) session.clear(snapshot);
        if (!current.token || session.snapshot().generation !== snapshot.generation) {
          const latest = session.snapshot();
          if (!latest.token) context.commit('SET_UNAUTHENTICATED', latest.generation);
        }
        throw error;
      }
      // The update response is authoritative; retain it if the follow-up read is temporarily unavailable.
    }
    return updatedUser;
  }

  async function validate(context, snapshot) {
    context.commit('SET_CHECKING', snapshot.generation);
    try {
      const response = await service.getProfile(snapshot);
      if (!session.current(snapshot)) return false;
      const user = profileFromResponse(response);
      if (!user) {
        context.commit('SET_UNAVAILABLE', { generation: snapshot.generation, message: 'The profile response was incomplete.' });
        return false;
      }
      context.commit('SET_AUTHENTICATED', { generation: snapshot.generation, user });
      return true;
    } catch (error) {
      const current = session.snapshot();
      if (!session.current(snapshot)) {
        if (!current.token) context.commit('SET_UNAUTHENTICATED', current.generation);
        return false;
      }
      if (error?.status === 401 || error?.payload?.code === 401) {
        session.clear(snapshot);
        context.commit('SET_UNAUTHENTICATED', session.snapshot().generation);
      } else {
        context.commit('SET_UNAVAILABLE', {
          generation: snapshot.generation,
          message: error?.message || 'Authentication could not be verified.',
          status: error?.status || error?.payload?.code || null,
        });
      }
      return false;
    }
  }

  return {
    namespaced: true,
    state: () => ({ status: 'checking', currentUser: null, sessionIdentity: 0, error: null }),
    getters: {
      status: (state) => state.status,
      currentUser: (state) => state.currentUser,
      isAuthenticated: (state) => state.status === 'authenticated',
      sessionIdentity: (state) => state.sessionIdentity,
      error: (state) => state.error,
    },
    mutations: {
      SET_CHECKING(state, generation) {
        state.status = 'checking';
        state.currentUser = null;
        state.sessionIdentity = generation;
        state.error = null;
      },
      SET_AUTHENTICATED(state, { generation, user }) {
        state.status = 'authenticated';
        state.currentUser = user;
        state.sessionIdentity = generation;
        state.error = null;
      },
      SET_UNAUTHENTICATED(state, generation) {
        state.status = 'unauthenticated';
        state.currentUser = null;
        state.sessionIdentity = generation;
        state.error = null;
      },
      SET_UNAVAILABLE(state, { generation, message, status = null }) {
        state.status = 'unavailable';
        state.currentUser = null;
        state.sessionIdentity = generation;
        state.error = { message, status };
      },
    },
    actions: {
      async refreshProfile({ commit }) {
        const snapshot = session.snapshot();
        if (!snapshot.token) return false;
        try {
          const response = await service.getProfile(snapshot);
          if (!session.current(snapshot)) return false;
          const user = profileFromResponse(response);
          if (!user) throw new Error('The profile response was incomplete.');
          commit('SET_AUTHENTICATED', { generation: snapshot.generation, user });
          return true;
        } catch (error) {
          if (session.current(snapshot) && (error?.status === 401 || error?.payload?.code === 401)) {
            session.clear(snapshot);
            commit('SET_UNAUTHENTICATED', session.snapshot().generation);
          }
          throw error;
        }
      },
      async initialize({ commit, dispatch }) {
        const snapshot = session.snapshot();
        if (!snapshot.token) {
          commit('SET_UNAUTHENTICATED', snapshot.generation);
          return false;
        }
        return dispatch('validateSession', snapshot);
      },
      async validateSession({ state, commit }, suppliedSnapshot) {
        const snapshot = suppliedSnapshot || session.snapshot();
        if (!snapshot.token) {
          commit('SET_UNAUTHENTICATED', snapshot.generation);
          return false;
        }
        if (activeValidation?.generation === snapshot.generation && activeValidation.token === snapshot.token) {
          return activeValidation.promise;
        }
        if (state.status === 'authenticated' && state.sessionIdentity === snapshot.generation) return true;
        const promise = validate({ commit }, snapshot);
        activeValidation = { generation: snapshot.generation, token: snapshot.token, promise };
        try {
          return await promise;
        } finally {
          if (activeValidation?.promise === promise) activeValidation = null;
        }
      },
      async establishSession({ commit, dispatch }, response) {
        const snapshot = session.save(response);
        commit('SET_CHECKING', snapshot.generation);
        return dispatch('validateSession', snapshot);
      },
      async updateName({ commit }, name) {
        const snapshot = session.snapshot();
        if (!snapshot.token) throw new Error('Sign in is required to update your account.');

        let response;
        try {
          response = await service.updateName({ name }, snapshot);
        } catch (error) {
          const current = session.snapshot();
          if ((error?.status === 401 || error?.payload?.code === 401) && !current.token) {
            commit('SET_UNAUTHENTICATED', current.generation);
          }
          throw error;
        }
        return applyProfileUpdate({ commit }, response, snapshot);
      },
      async requestEmailChange({ commit }, email) {
        const snapshot = session.snapshot();
        if (!snapshot.token) throw new Error('Sign in is required to update your email.');
        try {
          const response = await service.requestEmailChange({ email }, snapshot);
          return session.current(snapshot) ? response : null;
        } catch (error) {
          const current = session.snapshot();
          if ((error?.status === 401 || error?.payload?.code === 401) && !current.token) {
            commit('SET_UNAUTHENTICATED', current.generation);
          }
          throw error;
        }
      },
      async verifyEmailChange({ commit }, verificationCode) {
        const snapshot = session.snapshot();
        if (!snapshot.token) throw new Error('Sign in is required to verify your email.');
        let response;
        try {
          response = await service.verifyEmailChange({ verification_code: verificationCode }, snapshot);
        } catch (error) {
          const current = session.snapshot();
          if ((error?.status === 401 || error?.payload?.code === 401) && !current.token) {
            commit('SET_UNAUTHENTICATED', current.generation);
          }
          throw error;
        }
        return applyProfileUpdate({ commit }, response, snapshot);
      },
      async changePassword({ commit }, passwords) {
        const snapshot = session.snapshot();
        if (!snapshot.token) throw new Error('Sign in is required to change your password.');
        try {
          const response = await service.changePassword(passwords, snapshot);
          return session.current(snapshot) ? response : null;
        } catch (error) {
          const current = session.snapshot();
          if ((error?.status === 401 || error?.payload?.code === 401) && !current.token) {
            commit('SET_UNAUTHENTICATED', current.generation);
          }
          throw error;
        }
      },
      async logout({ commit }) {
        const snapshot = session.snapshot();
        session.clear(snapshot);
        const next = session.snapshot();
        commit('SET_UNAUTHENTICATED', next.generation);
        if (!snapshot.token) return;
        try {
          await service.logout(snapshot);
        } catch {
          // Local logout is complete even if the backend is unavailable.
        }
      },
      syncSession({ commit, dispatch, state }) {
        const snapshot = session.snapshot();
        if (!snapshot.token) {
          commit('SET_UNAUTHENTICATED', snapshot.generation);
          return false;
        }
        if (state.sessionIdentity !== snapshot.generation || state.status === 'unauthenticated') {
          return dispatch('validateSession', snapshot);
        }
        return state.status === 'authenticated';
      },
    },
  };
}

export default createAuthModule();
