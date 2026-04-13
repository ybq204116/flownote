<script setup lang="ts">
import { ref, computed, nextTick } from 'vue';
import { useAuthStore } from '../stores/auth';

// ── 类型 ────────────────────────────────────────────────────────
interface Message {
  role: 'user' | 'assistant';
  content: string;
  imageUrl?: string;
}

// ── 状态 ────────────────────────────────────────────────────────
const authStore = useAuthStore();
const activeTab = ref<'chat' | 'vision' | 'imagine'>('chat');

// 对话模式
const chatMessages = ref<Message[]>([]);
const chatInput = ref('');
const chatModel = ref('Qwen/Qwen2.5-72B-Instruct');
const chatModels = [
  { id: 'Qwen/Qwen2.5-72B-Instruct', label: 'Qwen2.5-72B' },
  { id: 'deepseek-ai/DeepSeek-V3', label: 'DeepSeek-V3' },
  { id: 'THUDM/glm-4-9b-chat', label: 'GLM-4-9B' },
];

// 视觉模式
const visionModel = ref('Qwen/Qwen2.5-VL-72B-Instruct');
const visionModels = [
  { id: 'Qwen/Qwen2.5-VL-72B-Instruct', label: 'Qwen2.5-VL-72B' },
  { id: 'Pro/Qwen/Qwen2.5-VL-7B-Instruct', label: 'Qwen2.5-VL-7B (Pro)' },
];
const visionPrompt = ref('');
const visionImageUrl = ref('');
const visionPreview = ref('');
const visionResult = ref('');

// 文生图模式
const imagineModel = ref('black-forest-labs/FLUX.1-schnell');
const imagineModels = [
  { id: 'black-forest-labs/FLUX.1-schnell', label: 'FLUX.1-schnell (快)' },
  { id: 'black-forest-labs/FLUX.1-dev', label: 'FLUX.1-dev (精)' },
  { id: 'stabilityai/stable-diffusion-3-5-large', label: 'SD3.5-Large' },
];
const imaginePrompt = ref('');
const imagineSize = ref('1024x1024');
const imagineSteps = ref(20);
const imagineResultUrl = ref('');

// 全局 loading
const isLoading = ref(false);
const messagesEndRef = ref<HTMLElement | null>(null);

// ── 工具 ────────────────────────────────────────────────────────
const BASE = 'http://localhost:5000/api/ai';
const headers = computed(() => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${authStore.token}`,
}));

const scrollBottom = async () => {
  await nextTick();
  messagesEndRef.value?.scrollIntoView({ behavior: 'smooth' });
};

// ── 流式读取 SSE ─────────────────────────────────────────────────
const readStream = async (
  url: string,
  body: object,
  onChunk: (text: string) => void,
) => {
  const res = await fetch(url, {
    method: 'POST',
    headers: headers.value,
    body: JSON.stringify(body),
  });
  if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    const lines = buf.split('\n');
    buf = lines.pop() ?? '';
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const data = trimmed.slice(5).trim();
      if (data === '[DONE]') return;
      try {
        const parsed = JSON.parse(data);
        if (parsed.error) throw new Error(parsed.error);
        if (parsed.text) onChunk(parsed.text);
      } catch (_) { /* 忽略解析失败的行 */ }
    }
  }
};

// ── 发送对话 ─────────────────────────────────────────────────────
const sendChat = async () => {
  const text = chatInput.value.trim();
  if (!text || isLoading.value) return;

  chatMessages.value.push({ role: 'user', content: text });
  chatInput.value = '';
  await scrollBottom();

  chatMessages.value.push({ role: 'assistant', content: '' });
  const assistantIdx = chatMessages.value.length - 1;
  isLoading.value = true;

  try {
    // 只把文本消息传给后端
    const messages = chatMessages.value.slice(0, -1).map(m => ({
      role: m.role,
      content: m.content,
    }));
    await readStream(
      `${BASE}/chat`,
      { model: chatModel.value, messages },
      (chunk) => {
        chatMessages.value[assistantIdx].content += chunk;
        scrollBottom();
      },
    );
  } catch (err: any) {
    chatMessages.value[assistantIdx].content = `❌ ${err.message}`;
  } finally {
    isLoading.value = false;
  }
};

const clearChat = () => {
  chatMessages.value = [];
};

const onChatKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendChat();
  }
};

// ── 视觉理解 ─────────────────────────────────────────────────────
const handleImageFile = (e: Event) => {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    visionPreview.value = ev.target?.result as string;
    visionImageUrl.value = ev.target?.result as string; // base64
  };
  reader.readAsDataURL(file);
};

const sendVision = async () => {
  if (!visionImageUrl.value || isLoading.value) return;
  visionResult.value = '';
  isLoading.value = true;
  try {
    await readStream(
      `${BASE}/vision`,
      { model: visionModel.value, imageUrl: visionImageUrl.value, prompt: visionPrompt.value },
      (chunk) => { visionResult.value += chunk; },
    );
  } catch (err: any) {
    visionResult.value = `❌ ${err.message}`;
  } finally {
    isLoading.value = false;
  }
};

// ── 文生图 ───────────────────────────────────────────────────────
const sendImagine = async () => {
  if (!imaginePrompt.value.trim() || isLoading.value) return;
  imagineResultUrl.value = '';
  isLoading.value = true;
  try {
    const res = await fetch(`${BASE}/imagine`, {
      method: 'POST',
      headers: headers.value,
      body: JSON.stringify({
        model: imagineModel.value,
        prompt: imaginePrompt.value,
        size: imagineSize.value,
        steps: imagineSteps.value,
      }),
    });
    const data = await res.json();
    if (data.error) throw new Error(data.error);
    imagineResultUrl.value = data.imageUrl;
  } catch (err: any) {
    imagineResultUrl.value = '';
    alert(`❌ ${err.message}`);
  } finally {
    isLoading.value = false;
  }
};
</script>

<template>
  <main class="flex-1 w-full h-screen flex flex-col bg-slate-50 select-text text-slate-800">

    <!-- 顶部标题 -->
    <div class="px-4 py-3 border-b border-slate-200 flex items-center gap-2">
      <span class="text-lg">✨</span>
      <span class="font-semibold text-sm text-slate-700">FlowNote AI</span>
      <span class="ml-auto text-[10px] px-1.5 py-0.5 rounded-full bg-indigo-100 text-indigo-600 font-medium">SiliconFlow</span>
    </div>

    <!-- Tab 切换 -->
    <div class="flex border-b border-slate-200 bg-white justify-center">
      <div class="flex max-w-2xl w-full">
      <button
        v-for="tab in [{ key: 'chat', icon: '💬', label: '对话' }, { key: 'vision', icon: '👁', label: '视觉' }, { key: 'imagine', icon: '🎨', label: '文生图' }]"
        :key="tab.key"
        @click="activeTab = tab.key as any"
        :class="activeTab === tab.key
          ? 'border-b-2 border-indigo-500 text-indigo-600 bg-white'
          : 'text-slate-500 hover:text-slate-700 hover:bg-slate-100'"
        class="flex-1 flex items-center justify-center gap-1 py-2.5 text-xs font-medium transition-colors"
      >
        <span>{{ tab.icon }}</span>
        {{ tab.label }}
      </button>
      </div>
    </div>

    <!-- ═══════════════ 对话模式 ═══════════════ -->
    <template v-if="activeTab === 'chat'">
      <!-- 模型选择 -->
      <div class="px-3 py-2 border-b border-slate-100 flex items-center justify-center gap-2 bg-white">
        <div class="max-w-4xl w-full flex items-center gap-2">
          <span class="text-xs text-slate-500 shrink-0">当前模型</span>
          <select v-model="chatModel" class="w-64 text-sm bg-slate-50 border border-slate-200 rounded px-2 py-1.5 focus:outline-none focus:border-indigo-400">
            <option v-for="m in chatModels" :key="m.id" :value="m.id">{{ m.label }}</option>
          </select>
          <button @click="clearChat" class="text-xs text-slate-400 hover:text-red-500 transition-colors shrink-0 ml-auto flex items-center gap-1">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg> 清空新会话
          </button>
        </div>
      </div>

      <!-- 消息列表 -->
      <div class="flex-1 overflow-y-auto px-4 py-8 flex flex-col items-center">
        <div class="w-full max-w-4xl space-y-6 flex-1 flex flex-col">
        <div v-if="chatMessages.length === 0" class="text-center text-slate-400 text-xs pt-10 space-y-2">
          <div class="text-3xl">🤖</div>
          <p>你好！我是你的 AI 助手。</p>
          <p>可以问我任何问题~</p>
        </div>

        <div
          v-for="(msg, idx) in chatMessages"
          :key="idx"
          class="flex"
          :class="msg.role === 'user' ? 'justify-end' : 'justify-start'"
        >
          <!-- 用户气泡 -->
          <div
            v-if="msg.role === 'user'"
            class="max-w-[85%] px-3 py-2 rounded-2xl rounded-tr-sm bg-indigo-500 text-white text-xs leading-relaxed whitespace-pre-wrap"
          >
            {{ msg.content }}
          </div>

          <!-- AI 气泡 -->
          <div v-else class="flex items-start gap-2 max-w-[90%]">
            <span class="text-base shrink-0 mt-0.5">🤖</span>
            <div class="px-3 py-2 rounded-2xl rounded-tl-sm bg-white border border-slate-200 text-xs leading-relaxed text-slate-700 whitespace-pre-wrap shadow-sm">
              <span v-if="!msg.content && isLoading" class="inline-flex gap-1">
                <span class="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce" style="animation-delay:0ms"></span>
                <span class="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce" style="animation-delay:150ms"></span>
                <span class="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce" style="animation-delay:300ms"></span>
              </span>
              <span v-else>{{ msg.content }}</span>
            </div>
          </div>
        </div>
        <div ref="messagesEndRef" />
        </div>
      </div>

      <!-- 输入框 -->
      <div class="p-6 bg-white border-t border-slate-200 flex justify-center">
        <div class="w-full max-w-4xl">
          <div class="flex items-end gap-3 bg-slate-50 rounded-2xl border border-slate-200 px-4 py-3 shadow-sm focus-within:border-indigo-400 focus-within:bg-white transition-colors">
            <textarea
              v-model="chatInput"
              @keydown="onChatKeydown"
              placeholder="输入你想探讨的想法... (Enter 发送，Shift+Enter 换行)"
              rows="3"
              class="flex-1 resize-none text-sm text-slate-800 bg-transparent outline-none placeholder:text-slate-400 leading-relaxed"
            />
          <button
            @click="sendChat"
            :disabled="isLoading || !chatInput.trim()"
            class="shrink-0 w-7 h-7 rounded-lg bg-indigo-500 hover:bg-indigo-600 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-colors"
          >
            <svg class="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M12 19V5m0 0l-7 7m7-7l7 7"/>
            </svg>
          </button>
          </div>
        </div>
      </div>
    </template>

    <!-- ═══════════════ 视觉理解模式 ═══════════════ -->
    <template v-else-if="activeTab === 'vision'">
      <div class="flex-1 overflow-y-auto px-4 py-8 flex flex-col items-center">
        <div class="w-full max-w-4xl space-y-6 flex-1 flex flex-col">
        <!-- 模型选择 -->
        <div class="flex items-center gap-2">
          <span class="text-xs text-slate-500 shrink-0">模型</span>
          <select v-model="visionModel" class="flex-1 text-xs bg-white border border-slate-200 rounded px-1.5 py-1 focus:outline-none focus:border-indigo-400">
            <option v-for="m in visionModels" :key="m.id" :value="m.id">{{ m.label }}</option>
          </select>
        </div>

        <!-- 图片上传区 -->
        <label class="block cursor-pointer">
          <div
            class="border-2 border-dashed border-slate-300 hover:border-indigo-400 rounded-xl p-4 text-center transition-colors overflow-hidden"
          >
            <img v-if="visionPreview" :src="visionPreview" class="max-h-48 mx-auto rounded-lg object-contain" />
            <div v-else class="text-slate-400 text-xs space-y-1 py-4">
              <div class="text-3xl">🖼️</div>
              <p>点击或拖入图片</p>
              <p class="text-slate-300">支持 JPG / PNG / WebP</p>
            </div>
          </div>
          <input type="file" accept="image/*" class="hidden" @change="handleImageFile" />
        </label>

        <!-- 问题输入 -->
        <textarea
          v-model="visionPrompt"
          placeholder="关于这张图你想了解什么？（留空则自动描述）"
          rows="3"
          class="w-full text-xs border border-slate-200 rounded-lg px-3 py-2 resize-none focus:outline-none focus:border-indigo-400 bg-white placeholder:text-slate-300"
        />

        <!-- 发送按钮 -->
        <button
          @click="sendVision"
          :disabled="isLoading || !visionImageUrl"
          class="w-full py-2 rounded-lg bg-indigo-500 hover:bg-indigo-600 disabled:opacity-40 text-white text-xs font-medium transition-colors"
        >
          {{ isLoading ? '识别中…' : '👁 开始识别' }}
        </button>

        <!-- 视觉结果 -->
        <div v-if="visionResult" class="bg-white border border-slate-200 rounded-xl p-3 text-xs text-slate-700 leading-relaxed whitespace-pre-wrap shadow-sm">
          {{ visionResult }}
        </div>
        <div v-else-if="isLoading" class="flex justify-center pt-4">
          <span class="inline-flex gap-1">
            <span class="w-2 h-2 rounded-full bg-indigo-400 animate-bounce" style="animation-delay:0ms"></span>
            <span class="w-2 h-2 rounded-full bg-indigo-400 animate-bounce" style="animation-delay:150ms"></span>
            <span class="w-2 h-2 rounded-full bg-indigo-400 animate-bounce" style="animation-delay:300ms"></span>
          </span>
        </div>
        </div>
      </div>
    </template>

    <!-- ═══════════════ 文生图模式 ═══════════════ -->
    <template v-else-if="activeTab === 'imagine'">
      <div class="flex-1 overflow-y-auto px-4 py-8 flex flex-col items-center">
        <div class="w-full max-w-4xl space-y-6 flex-1 flex flex-col">
        <!-- 模型选择 -->
        <div class="flex items-center gap-2">
          <span class="text-xs text-slate-500 shrink-0">模型</span>
          <select v-model="imagineModel" class="flex-1 text-xs bg-white border border-slate-200 rounded px-1.5 py-1 focus:outline-none focus:border-indigo-400">
            <option v-for="m in imagineModels" :key="m.id" :value="m.id">{{ m.label }}</option>
          </select>
        </div>

        <!-- Prompt 输入 -->
        <div>
          <label class="block text-xs text-slate-500 mb-1">正向提示词（英文效果更好）</label>
          <textarea
            v-model="imaginePrompt"
            placeholder="a futuristic city at night, neon lights, cinematic, 8k..."
            rows="4"
            class="w-full text-xs border border-slate-200 rounded-lg px-3 py-2 resize-none focus:outline-none focus:border-indigo-400 bg-white placeholder:text-slate-300"
          />
        </div>

        <!-- 参数控制 -->
        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="block text-xs text-slate-500 mb-1">尺寸</label>
            <select v-model="imagineSize" class="w-full text-xs bg-white border border-slate-200 rounded px-1.5 py-1 focus:outline-none focus:border-indigo-400">
              <option value="512x512">512×512</option>
              <option value="768x768">768×768</option>
              <option value="1024x1024">1024×1024</option>
              <option value="1280x720">1280×720</option>
              <option value="720x1280">720×1280</option>
            </select>
          </div>
          <div>
            <label class="block text-xs text-slate-500 mb-1">步数 ({{ imagineSteps }})</label>
            <input type="range" v-model.number="imagineSteps" min="10" max="50" step="5" class="w-full accent-indigo-500 mt-1.5" />
          </div>
        </div>

        <!-- 生成按钮 -->
        <button
          @click="sendImagine"
          :disabled="isLoading || !imaginePrompt.trim()"
          class="w-full py-2 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 hover:opacity-90 disabled:opacity-40 text-white text-xs font-medium transition-opacity"
        >
          {{ isLoading ? '生成中…' : '🎨 生成图片' }}
        </button>

        <!-- 进度指示器 -->
        <div v-if="isLoading && !imagineResultUrl" class="text-center py-8 space-y-2">
          <div class="text-3xl animate-spin inline-block">✨</div>
          <p class="text-xs text-slate-400">正在生成，请稍候（约 10~30 秒）</p>
        </div>

        <!-- 结果图片 -->
        <div v-if="imagineResultUrl" class="space-y-2">
          <img :src="imagineResultUrl" class="w-full rounded-xl shadow-md object-contain" />
          <a
            :href="imagineResultUrl"
            download="flownote-ai-image.png"
            target="_blank"
            class="block w-full text-center py-1.5 rounded-lg border border-slate-300 text-xs text-slate-600 hover:bg-slate-100 transition-colors"
          >
            ⬇ 下载图片
          </a>
        </div>
        </div>
      </div>
    </template>

  </main>
</template>
