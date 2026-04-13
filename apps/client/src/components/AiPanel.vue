<script setup lang="ts">
import { ref, computed, nextTick } from 'vue';
import { useAuthStore } from '../stores/auth';

// ── 类型 ────────────────────────────────────────────────────────
interface Message {
  role: 'user' | 'assistant';
  content?: string;
  imageUrl?: string;
  isLoading?: boolean;
}

interface AiModel {
  id: string;
  label: string;
  type: 'chat' | 'vision' | 'imagine';
}

const authStore = useAuthStore();

// ── 模型池 ──────────────────────────────────────────────────────
const ALL_MODELS = ref<AiModel[]>([
  { id: 'deepseek-ai/DeepSeek-V3', label: 'DeepSeek-V3', type: 'chat' },
  { id: 'Qwen/Qwen2.5-72B-Instruct', label: 'Qwen2.5-72B', type: 'chat' },
  { id: 'THUDM/glm-4-9b-chat', label: 'GLM-4-9B', type: 'chat' },
  { id: 'Qwen/Qwen2.5-VL-72B-Instruct', label: 'Qwen2.5-VL-72B (视觉)', type: 'vision' },
  { id: 'Pro/Qwen/Qwen2.5-VL-7B-Instruct', label: 'Qwen2.5-VL-7B (视觉)', type: 'vision' },
  { id: 'black-forest-labs/FLUX.1-schnell', label: 'FLUX.1-schnell (文生图)', type: 'imagine' },
  { id: 'stabilityai/stable-diffusion-3-5-large', label: 'SD3.5-Large (文生图)', type: 'imagine' },
]);

const chatModelId = ref(ALL_MODELS.value[0].id);
const chatModelProxy = computed(() => ALL_MODELS.value.find(m => m.id === chatModelId.value));

const addCustomModel = () => {
  const modelId = prompt('请输入新模型的完整 ID (例如: meta-llama/Llama-3-70b-chat)');
  if (!modelId) return;
  const label = prompt('请输入模型的展示名称', modelId.split('/').pop() || modelId);
  if (!label) return;
  const typeInput = prompt('请输入模型类型 (chat = 对话 / vision = 视觉 / imagine = 画图)', 'chat');
  let type: 'chat' | 'vision' | 'imagine' = 'chat';
  if (typeInput === 'vision' || typeInput === 'imagine') type = typeInput;

  ALL_MODELS.value.push({ id: modelId, label: label + (type === 'chat' ? '' : ` (${type === 'vision' ? '视觉' : '画图'})`), type });
  chatModelId.value = modelId;
};

// ── 对话状态 ────────────────────────────────────────────────────
const messages = ref<Message[]>([]);
const chatInput = ref('');
const isLoading = ref(false);
const messagesEndRef = ref<HTMLElement | null>(null);

// 视觉相关
const stagingImageUrl = ref<string>(''); // 暂存区的图片(base64)
const imageInputRef = ref<HTMLInputElement | null>(null);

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

const newChat = () => {
  messages.value = [];
  chatInput.value = '';
  stagingImageUrl.value = '';
};

// ── 视觉图片选取 ────────────────────────────────────────────────
const triggerImageUpload = () => {
  // 如果选的不是视觉模型，自动提醒或者切换（这里温柔提醒）
  if (chatModelProxy.value?.type !== 'vision') {
    const visionModel = ALL_MODELS.value.find(m => m.type === 'vision');
    if (visionModel) chatModelId.value = visionModel.id;
  }
  imageInputRef.value?.click();
};

const onImageChange = (e: Event) => {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    stagingImageUrl.value = ev.target?.result as string; 
  };
  reader.readAsDataURL(file);
  (e.target as HTMLInputElement).value = ''; // clear
};

// ── SSE 拉取逻辑 ────────────────────────────────────────────────
const readStream = async (url: string, body: object, onChunk: (text: string) => void) => {
  const res = await fetch(url, { method: 'POST', headers: headers.value, body: JSON.stringify(body) });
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
      } catch (_) { }
    }
  }
};

// ── 发送核心 ────────────────────────────────────────────────────
const sendMessage = async () => {
  const text = chatInput.value.trim();
  const type = chatModelProxy.value?.type || 'chat';
  const hasImage = !!stagingImageUrl.value;

  // 校验
  if (isLoading.value) return;
  if (!text && !hasImage && type !== 'imagine') return;
  if (!text && type === 'imagine') return; // 画图必须有提示词

  const userMsgText = text;
  const userMsgImage = stagingImageUrl.value;
  
  messages.value.push({
    role: 'user',
    content: userMsgText,
    imageUrl: userMsgImage,
  });

  // 清理输入框
  chatInput.value = '';
  stagingImageUrl.value = '';
  await scrollBottom();

  const assistantIdx = messages.value.length;
  messages.value.push({ role: 'assistant', content: '', isLoading: true });
  isLoading.value = true;

  try {
    if (type === 'imagine') {
      // 🎨 文生图
      const res = await fetch(`${BASE}/imagine`, {
        method: 'POST',
        headers: headers.value,
        body: JSON.stringify({
          model: chatModelId.value,
          prompt: userMsgText,
          size: '1024x1024',
          steps: 20,
        }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      messages.value[assistantIdx].imageUrl = data.imageUrl;
      // 可选：加个默认文字
      messages.value[assistantIdx].content = '🎨 图片生成完毕！';

    } else if (type === 'vision') {
      // 👁 视觉理解 (只发最新一条，不带历史)
      if (!userMsgImage) throw new Error('视觉模型需要上传图片！');
      await readStream(
        `${BASE}/vision`,
        { model: chatModelId.value, imageUrl: userMsgImage, prompt: userMsgText },
        (chunk) => {
          messages.value[assistantIdx].content += chunk;
          scrollBottom();
        }
      );

    } else {
      // 💬 传统对话
      // 提取历史记录（过滤掉画图或视觉的图片载体，降低干扰，只保留文本包）
      const historyMsg = messages.value.slice(0, assistantIdx).map(m => ({
        role: m.role,
        content: m.content || '',
      }));
      await readStream(
        `${BASE}/chat`,
        { model: chatModelId.value, messages: historyMsg },
        (chunk) => {
          messages.value[assistantIdx].content += chunk;
          scrollBottom();
        }
      );
    }
  } catch (err: any) {
    messages.value[assistantIdx].content = `❌ ${err.message}`;
  } finally {
    messages.value[assistantIdx].isLoading = false;
    isLoading.value = false;
    scrollBottom();
  }
};

const onKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
};
</script>

<template>
  <main class="flex-1 w-full h-screen flex flex-col bg-white select-text text-slate-800">

    <!-- 顶部标题栏 -->
    <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between z-10 sticky top-0 bg-white/80 backdrop-blur">
      <div class="flex items-center gap-3">
        <span class="text-xl">✨</span>
        <span class="font-semibold text-lg text-slate-700">FlowNote AI</span>
        <span class="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 font-medium">预览版</span>
      </div>
      
      <!-- 右上角：新建对话按钮 -->
      <button 
        @click="newChat"
        class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-indigo-600 bg-indigo-50 hover:bg-indigo-100 transition-colors"
      >
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/></svg>
        开启新对话
      </button>
    </div>

    <!-- 消息列表区 -->
    <div class="flex-1 overflow-y-auto px-4 py-8 flex flex-col items-center relative">
      <div class="w-full max-w-4xl space-y-8 flex-1 flex flex-col">
        
        <!-- 空状态介绍 -->
        <div v-if="messages.length === 0" class="flex-1 flex flex-col items-center justify-center text-slate-400 space-y-6 select-none opacity-80 pt-20">
          <div class="w-16 h-16 rounded-3xl bg-slate-100 flex items-center justify-center text-4xl shadow-sm">🤖</div>
          <div class="text-center space-y-2">
            <h2 class="text-xl font-medium text-slate-700">有什么我可以帮你的吗？</h2>
            <p class="text-sm">你可以提问、发送图片或让我帮你生图</p>
          </div>
        </div>

        <!-- 气泡 -->
        <div
          v-for="(msg, idx) in messages"
          :key="idx"
          class="flex"
          :class="msg.role === 'user' ? 'justify-end' : 'justify-start'"
        >
          <!-- 用户气泡 -->
          <div v-if="msg.role === 'user'" class="max-w-[80%] flex flex-col items-end gap-2">
            <img v-if="msg.imageUrl" :src="msg.imageUrl" class="max-w-xs rounded-xl shadow-sm border border-slate-200" />
            <div
              v-if="msg.content"
              class="px-4 py-2.5 rounded-3xl rounded-tr-md bg-slate-100 text-slate-800 text-[15px] leading-relaxed whitespace-pre-wrap"
            >
              {{ msg.content }}
            </div>
          </div>

          <!-- AI 气泡 -->
          <div v-else class="flex flex-col items-start gap-2 max-w-[85%] w-full">
            <div class="flex items-center gap-2 mb-1 pl-1 text-xs text-slate-400 font-medium select-none">
              <span class="text-lg">✨</span>
              FlowNote AI
            </div>
            
            <div class="text-[15px] leading-relaxed text-slate-800 whitespace-pre-wrap w-full">
              <!-- 加载器 -->
              <span v-if="!msg.content && !msg.imageUrl && msg.isLoading" class="inline-flex gap-1.5 h-6 items-center pl-2">
                <span class="w-2 h-2 rounded-full bg-slate-300 animate-pulse"></span>
                <span class="w-2 h-2 rounded-full bg-slate-300 animate-pulse delay-75"></span>
                <span class="w-2 h-2 rounded-full bg-slate-300 animate-pulse delay-150"></span>
              </span>
              <!-- 文本 -->
              <span v-else>{{ msg.content }}</span>
            </div>

            <!-- 返回的图片 -->
            <div v-if="msg.imageUrl" class="mt-2 w-full max-w-sm relative group">
              <img :src="msg.imageUrl" class="w-full rounded-2xl shadow-sm border border-slate-200" />
              <a
                :href="msg.imageUrl"
                download="flownote-imagine.png"
                target="_blank"
                class="absolute bottom-3 right-3 bg-white/90 backdrop-blur p-2 rounded-xl shadow opacity-0 group-hover:opacity-100 transition-opacity text-slate-700 hover:text-indigo-600"
                title="下载原图"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/></svg>
              </a>
            </div>
          </div>
        </div>
        <div ref="messagesEndRef" class="h-4" />
      </div>
    </div>

    <!-- 底部打字输入区 -->
    <div class="px-6 pb-6 pt-2 bg-gradient-to-t from-white via-white to-transparent flex justify-center sticky bottom-0">
      <div class="w-full max-w-4xl relative">
        
        <!-- 待发送图片预览区 -->
        <div v-if="stagingImageUrl" class="absolute -top-16 left-4 z-20">
          <div class="relative inline-block mt-2 ml-2">
            <img :src="stagingImageUrl" class="w-14 h-14 object-cover rounded-xl shadow-md border-2 border-white" />
            <button @click="stagingImageUrl = ''" class="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-slate-800 text-white flex items-center justify-center hover:bg-red-500 transition-colors shadow">
              <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
            </button>
          </div>
        </div>

        <!-- 主输入框容器 -->
        <div class="bg-slate-50 border border-slate-200 rounded-2xl p-3 shadow-sm focus-within:ring-2 focus-within:ring-indigo-100 focus-within:border-indigo-400 transition-all flex flex-col gap-2 relative">
          <input type="file" ref="imageInputRef" accept="image/*" class="hidden" @change="onImageChange" />

          <!-- 原生隐形文本域 -->
          <textarea
            v-model="chatInput"
            @keydown="onKeydown"
            placeholder="与 FlowNote AI 进行探讨... (输入画图指令前，请在左下角切换文生图模型)"
            rows="1"
            class="w-full min-h-[48px] max-h-[200px] resize-none text-[15px] text-slate-800 bg-transparent outline-none placeholder:text-slate-400 leading-relaxed px-2 py-1"
            style="overflow-y: auto;"
          ></textarea>
          
          <!-- 下方操控栏 -->
          <div class="flex items-center justify-between border-t border-slate-200/60 pt-2 mt-1">
            <!-- 左侧：模型选择器 & 上传组件 -->
            <div class="flex items-center gap-1.5 opacity-80 hover:opacity-100 transition-opacity">
              <select v-model="chatModelId" class="text-xs bg-transparent border-none text-slate-600 font-medium py-1 pl-1 pr-6 cursor-pointer focus:outline-none focus:ring-0 truncate max-w-[200px] hover:text-indigo-600 transition-colors appearance-none" style="background: url('data:image/svg+xml;utf8,<svg fill=%22none%22 stroke=%22currentColor%22 viewBox=%220 0 24 24%22 xmlns=%22http://www.w3.org/2000/svg%22><path stroke-linecap=%22round%22 stroke-linejoin=%22round%22 stroke-width=%222%22 d=%22M19 9l-7 7-7-7%22></path></svg>') no-repeat right center / 16px;">
                <option v-for="m in ALL_MODELS" :key="m.id" :value="m.id">{{ m.label }}</option>
              </select>
              
              <button @click="addCustomModel" class="text-xs text-slate-400 hover:text-indigo-600 transition-colors p-1 rounded hover:bg-slate-200" title="自建新模型">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/></svg>
              </button>

              <div class="w-px h-3 bg-slate-300 mx-1"></div>

              <button 
                @click="triggerImageUpload" 
                class="text-xs p-1 rounded transition-colors group flex items-center gap-1"
                :class="chatModelProxy?.type === 'vision' ? 'text-indigo-600 hover:bg-indigo-50' : 'text-slate-400 hover:text-indigo-600 hover:bg-slate-200'"
                :title="chatModelProxy?.type === 'vision' ? '上传需要 AI 识别的图片' : '系统将自动为您切换到视觉模型并上传'"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"/></svg>
              </button>
            </div>

            <!-- 右侧：发送发送 -->
            <button
              @click="sendMessage"
              :disabled="isLoading || (!chatInput.trim() && !stagingImageUrl && chatModelProxy?.type !== 'imagine')"
              class="shrink-0 w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-900 disabled:opacity-30 disabled:hover:bg-slate-800 disabled:cursor-not-allowed flex items-center justify-center transition-colors shadow-sm text-white"
            >
              <svg v-if="isLoading" class="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              <svg v-else class="w-4 h-4 ml-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M12 19V5m0 0l-7 7m7-7l7 7"/>
              </svg>
            </button>
          </div>

        </div>
        <p class="text-[11px] text-slate-400 text-center mt-2 font-medium tracking-wide placeholder-slate-300">
          FlowNote AI 可能会生成不准确的内容，请以实际为准。
        </p>

      </div>
    </div>
  </main>
</template>

<style scoped>
/* 隐藏浏览器原生 select 箭头 */
select {
  -webkit-appearance: none;
  -moz-appearance: none;
  appearance: none;
}
</style>
