import { createRouter, createWebHistory } from 'vue-router';
import Login from '../views/Login.vue';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/login',
      name: 'Login',
      component: Login,
    },
    {
      path: '/',
      name: 'WorkspaceLayout',
      component: () => import('../views/Workspace.vue'),
      children: [
        {
          path: '',
          name: 'Editor',
          component: () => import('../components/Editor.vue'),
        },
        {
          path: 'ai',
          name: 'AiPage',
          component: () => import('../components/AiPanel.vue'),
        }
      ]
    }
  ],
});

router.beforeEach((to, _from, next) => {
  const token = localStorage.getItem('token');
    if (to.name !== 'Login' && !token) {
    next({ name: 'Login' });
  } else if (to.name === 'Login' && token) {
    next({ name: 'Editor' });
  } else {
    next();
  }
});

export default router;
