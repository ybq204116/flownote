<script setup lang="ts">
import { onMounted, ref } from 'vue';
import DocTree from './DocTree.vue';
import { useDocumentStore, type Document } from '../stores/document';
import { useAuthStore } from '../stores/auth';
import { useRouter } from 'vue-router';

export interface TreeNode extends Document {
  children: TreeNode[];
}

const docStore = useDocumentStore();
const authStore = useAuthStore();
const router = useRouter();

const isMyDocsOpen = ref(true);

onMounted(() => {
  docStore.fetchDocuments();
});

const handleNewDoc = async () => {
  await docStore.createDocument();
};

const logout = () => {
  authStore.logout();
  router.push('/login');
};
</script>

<template>
  <aside class="w-64 flex-shrink-0 h-screen flex flex-col bg-[#fbfbfa] border-r border-slate-200 select-none text-slate-800">
    <!-- 顶部 Logo / 用户名 -->
    <div class="px-4 py-3 border-b border-slate-200 flex items-center justify-between hover:bg-slate-100 cursor-pointer transition-colors">
      <div class="flex items-center gap-2">
        <div class="w-5 h-5 rounded bg-gradient-to-br from-indigo-400 to-purple-400 flex items-center justify-center text-white text-[10px] font-bold">
          {{ authStore.user?.username?.[0]?.toUpperCase() ?? 'U' }}
        </div>
        <span class="text-sm font-medium truncate max-w-[110px]">{{ authStore.user?.username ?? '工作区' }}</span>
      </div>
    </div>

    <!-- 顶层功能区 -->
    <div class="px-2 py-2 space-y-0.5">
      <div @click="$router.push('/')" class="flex items-center gap-2 px-2 py-1 text-sm text-slate-600 hover:bg-slate-200/50 rounded-md cursor-pointer transition-colors" :class="$route.path === '/' ? 'bg-slate-200/50 font-medium' : ''">
        <svg class="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 002-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"/></svg>
        编辑文档
      </div>
      <div @click="$router.push('/ai')" class="flex items-center gap-2 px-2 py-1 text-sm text-slate-600 hover:bg-slate-200/50 rounded-md cursor-pointer transition-colors" :class="$route.path === '/ai' ? 'bg-indigo-50 text-indigo-700 font-medium' : ''">
        <span class="text-base leading-none w-4 text-center">✨</span>
        AI 工作流
      </div>
      <div class="flex items-center gap-2 px-2 py-1 text-sm text-slate-600 hover:bg-slate-200/50 rounded-md cursor-pointer">
        <svg class="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
        搜索
      </div>
      <div class="flex items-center gap-2 px-2 py-1 text-sm text-slate-600 hover:bg-slate-200/50 rounded-md cursor-pointer">
        <svg class="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"/></svg>
        收藏夹
      </div>
    </div>

    <!-- 文档树列表 -->
    <div class="flex-1 overflow-y-auto px-2 mt-2">
      <!-- 列表标题栏 -->
      <div 
        class="flex items-center justify-between px-2 py-1 text-xs font-semibold text-slate-500 group cursor-pointer hover:bg-slate-200/50 rounded-md transition-colors"
        @click="isMyDocsOpen = !isMyDocsOpen"
      >
        <div class="flex items-center gap-1">
          <svg class="w-3.5 h-3.5 transition-transform text-slate-400" :class="!isMyDocsOpen ? '-rotate-90' : ''" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/>
          </svg>
          我的文档
        </div>
        <div class="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <!-- 排序/过滤图标 (截图中的右侧图标) -->
          <button class="hover:bg-slate-300 p-0.5 rounded text-slate-500" @click.stop title="选项">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 4h13M3 8h9m-9 4h6m4 0l4-4m0 0l4 4m-4-4v12"/>
            </svg>
          </button>
        </div>
      </div>

      <!-- 展开的树与新建按钮 -->
      <div v-show="isMyDocsOpen" class="mt-0.5 pb-2">
        <DocTree
          v-for="node in docStore.documentTree"
          :key="node._id"
          :node="node"
          :depth="0"
        />
        
        <!-- 新建文档按钮位于节点下方，还原截图UI -->
        <button
          @click="handleNewDoc"
          class="w-full flex items-center gap-2 px-2 py-1.5 text-sm text-slate-500 hover:bg-slate-200/50 rounded-md transition-colors"
        >
          <span class="text-base text-slate-400 font-light leading-none flex items-center justify-center w-4"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/></svg></span>
          新建文档
        </button>
      </div>

      <!-- 回收站放在底部块 -->
      <div class="mt-4">
        <div class="flex items-center gap-2 px-2 py-1 text-sm text-slate-600 hover:bg-slate-200/50 rounded-md cursor-pointer">
          <svg class="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
          回收站
        </div>
      </div>
    </div>

    <!-- 底部退出 -->
    <div class="border-t border-slate-200 px-4 py-2 bg-[#fbfbfa]">
      <button
        @click="logout"
        class="w-full text-xs text-slate-500 hover:text-slate-800 transition-colors text-left"
      >
        退出账号
      </button>
    </div>
  </aside>
</template>
