<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import http from '../api/http';
import { useAuthStore } from '../stores/auth';

const router = useRouter();
const authStore = useAuthStore();
const username = ref('');
const email = ref('');
const password = ref('');
const confirmPassword = ref('');
const isRegister = ref(false);
const message = ref('');
const isError = ref(false);

const handleSubmit = async () => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const passwordRegex = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[@$!%*#?&])[A-Za-z\d@$!%*#?&]{8,}$/;

  if (isRegister.value) {
    if (!emailRegex.test(email.value)) {
      message.value = '请输入有效的邮箱地址';
      isError.value = true;
      return;
    }
    if (!passwordRegex.test(password.value)) {
      message.value = '密码需至少8位，包含字母、数字及特殊字符';
      isError.value = true;
      return;
    }
    if (password.value !== confirmPassword.value) {
      message.value = '两次密码输入不一致';
      isError.value = true;
      return;
    }
  }

  try {
    const endpoint = isRegister.value ? '/api/auth/register' : '/api/auth/login';
    const payload = isRegister.value 
      ? { username: username.value, email: email.value, password: password.value }
      : { username: username.value, password: password.value };

    const { data } = await http.post(endpoint, payload);
    
    if (data.token) {
      authStore.setUser(data);
      router.push('/');
    }
  } catch (error: any) {
    message.value = error.response?.data?.message || '操作失败';
    isError.value = true;
  }
};

const switchMode = () => {
  isRegister.value = !isRegister.value;
  message.value = '';
  isError.value = false;
  username.value = '';
  email.value = '';
  password.value = '';
  confirmPassword.value = '';
};
</script>

<template>
  <div class="min-h-screen bg-slate-50 flex items-center justify-center p-4">
    <!-- UI层 毛玻璃加渐变动态气泡背景 -->
    <div class="fixed inset-0 overflow-hidden pointer-events-none">
      <div class="absolute -top-[20%] -left-[10%] w-[50%] h-[50%] rounded-full bg-indigo-200/50 blur-3xl mix-blend-multiply opacity-70 animate-pulse"></div>
      <div class="absolute top-[20%] -right-[10%] w-[50%] h-[50%] rounded-full bg-purple-200/50 blur-3xl mix-blend-multiply opacity-70 animate-pulse" style="animation-delay: 1s"></div>
    </div>

    <div class="relative w-full max-w-md z-10 transition-all duration-300">
      <div class="bg-white/80 backdrop-blur-xl rounded-2xl shadow-xl shadow-slate-200/50 p-8 border border-white/50">
        <div class="text-center mb-8">
          <h2 class="text-3xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">FlowNote</h2>
          <p class="text-slate-500 mt-2 text-sm">{{ isRegister ? '创建你的智能知识库' : '登录你的智能工作区' }}</p>
        </div>

        <form @submit.prevent="handleSubmit" class="space-y-4">
          <div class="transition-all duration-300">
            <label class="block text-sm font-medium text-slate-700 mb-1">{{ isRegister ? '用户名' : '用户名 / 邮箱' }}</label>
            <input 
              v-model="username" 
              type="text" 
              required
              class="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
              :placeholder="isRegister ? '请输入酷炫的用户名' : '邮箱 或 用户名'"
            />
          </div>

          <div v-if="isRegister" class="transition-all duration-300">
            <label class="block text-sm font-medium text-slate-700 mb-1">邮箱</label>
            <input 
              v-model="email" 
              type="email" 
              required
              class="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
              placeholder="hello@example.com"
            />
          </div>

          <div class="transition-all duration-300">
            <label class="block text-sm font-medium text-slate-700 mb-1">密码</label>
            <input 
              v-model="password" 
              type="password" 
              required
              class="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
              placeholder="••••••••"
            />
          </div>

          <div v-if="isRegister" class="transition-all duration-300">
            <label class="block text-sm font-medium text-slate-700 mb-1">确认密码</label>
            <input 
              v-model="confirmPassword" 
              type="password" 
              required
              class="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
              placeholder="••••••••"
            />
          </div>

          <p v-if="message" :class="[isError ? 'text-red-500 bg-red-50 border-red-100' : 'text-green-500 bg-green-50 border-green-100']" class="text-sm p-3 rounded-lg border flex items-center transition-all">
            {{ message }}
          </p>

          <button 
            type="submit" 
            class="w-full py-2.5 px-4 mt-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg shadow-md shadow-indigo-200 transition-all active:scale-[0.98]"
          >
            {{ isRegister ? '验证并注册账号' : '立即登录' }}
          </button>
        </form>

        <div class="mt-6 text-center text-sm">
          <span class="text-slate-500 cursor-pointer hover:text-indigo-600 transition-colors" @click="switchMode">
            {{ isRegister ? '已有账号？返回登录' : '没有账号？立即注册' }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
</style>
