<script setup lang="ts">
import Sidebar from '../components/Sidebar.vue';
</script>

<template>
  <div class="flex h-screen overflow-hidden bg-white">
    <!-- 固定在左部的 Sidebar -->
    <Sidebar />

    <!-- 右侧容器用于渲染当前路由对应的视图 (Editor 或者 AiPanel) -->
    <div class="flex-1 flex flex-col h-screen overflow-hidden bg-white">
      <router-view v-slot="{ Component }">
        <keep-alive>
          <component :is="Component" />
        </keep-alive>
      </router-view>
    </div>
  </div>
</template>
