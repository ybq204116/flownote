<script setup lang="ts">
import { type TreeNode } from './Sidebar.vue';
import { useDocumentStore } from '../stores/document';
import { ref } from 'vue';

const props = defineProps<{
  node: TreeNode;
  depth?: number;
}>();

const docStore = useDocumentStore();
const isOpen = ref(true);
const showActions = ref(false);

const select = () => docStore.setActiveDoc(props.node._id);
const isActive = () => docStore.activeDocId === props.node._id;

const addChild = async (e: Event) => {
  e.stopPropagation();
  await docStore.createDocument(props.node._id);
  isOpen.value = true;
};

const remove = async (e: Event) => {
  e.stopPropagation();
  if (confirm(`删除「${props.node.title}」及其所有子文档？`)) {
    await docStore.deleteDocument(props.node._id);
  }
};
</script>

<template>
  <div>
    <div
      class="group flex items-center py-1.5 px-2 rounded-md cursor-pointer transition-colors"
      :style="{ paddingLeft: `${(depth ?? 0) * 16 + 8}px` }"
      :class="isActive() ? 'bg-[#e5e5e5] text-slate-900 font-medium' : 'hover:bg-slate-200/50 text-slate-600'"
      @click="select"
      @mouseenter="showActions = true"
      @mouseleave="showActions = false"
    >
      <!-- 折叠箭头 -->
      <button
        v-if="node.children.length > 0"
        class="flex-shrink-0 w-4 h-4 flex items-center justify-center text-slate-400 hover:bg-slate-300/50 rounded"
        @click.stop="isOpen = !isOpen"
      >
        <svg class="w-3 h-3 transition-transform" :class="isOpen ? 'rotate-90' : ''" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/>
        </svg>
      </button>
      <span v-else class="flex-shrink-0 w-4 h-4" />

      <!-- 文档图标 -->
      <span class="text-base flex-shrink-0 mx-1.5 opacity-90">
        {{ isActive() ? '🐱' : '📄' }}
      </span>

      <!-- 标题 -->
      <span class="text-sm truncate flex-1">{{ node.title || '无标题文档' }}</span>

      <!-- Hover 操作按钮 -->
      <div v-show="showActions" class="flex items-center gap-0.5 flex-shrink-0">
        <button
          title="新建子文档"
          class="p-0.5 rounded hover:bg-slate-200 text-slate-400 hover:text-slate-700 transition-colors"
          @click="addChild"
        >
          <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/>
          </svg>
        </button>
        <button
          title="删除文档"
          class="p-0.5 rounded hover:bg-red-100 text-slate-400 hover:text-red-500 transition-colors"
          @click="remove"
        >
          <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
          </svg>
        </button>
      </div>
    </div>

    <!-- 递归渲染子节点 -->
    <div v-if="isOpen && node.children.length > 0">
      <DocTree
        v-for="child in node.children"
        :key="child._id"
        :node="child"
        :depth="(depth ?? 0) + 1"
      />
    </div>
  </div>
</template>
