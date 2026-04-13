import { defineStore } from 'pinia';

interface UserInfo {
  _id: string;
  username: string;
  token: string;
}

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: JSON.parse(localStorage.getItem('userInfo') || 'null') as UserInfo | null,
  }),
  getters: {
    isLoggedIn: (state) => !!state.user?.token,
    token: (state) => state.user?.token ?? null,
  },
  actions: {
    setUser(userInfo: UserInfo) {
      this.user = userInfo;
      localStorage.setItem('userInfo', JSON.stringify(userInfo));
      localStorage.setItem('token', userInfo.token);
    },
    logout() {
      this.user = null;
      localStorage.removeItem('userInfo');
      localStorage.removeItem('token');
    },
  },
});
