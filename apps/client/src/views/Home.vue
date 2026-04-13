<script setup lang="ts">
import { useRouter } from 'vue-router';

const router = useRouter();
const logout = () => {
  localStorage.removeItem('token');
  router.push('/login');
};
</script>

<template>
  <div>
    <h1>欢迎来到 FlowNote 智能工作台 👋</h1>
    <p>这是你的第一个大模型协同办公应用底座已搭建就绪！</p>
    <button @click="logout" style="margin-top: 20px;">退出当前账户</button>
  </div>
</template>
