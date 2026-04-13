<script setup lang="ts">
import { useEditor, EditorContent } from '@tiptap/vue-3';
import { BubbleMenu } from '@tiptap/vue-3/menus';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import Underline from '@tiptap/extension-underline';
import { TextStyle, Color, FontFamily } from '@tiptap/extension-text-style';
import Highlight from '@tiptap/extension-highlight';
import TextAlign from '@tiptap/extension-text-align';
import { watch, computed } from 'vue';
import { useDocumentStore } from '../stores/document';
import { FontSize } from '../extensions/FontSize';
import { LineHeight } from '../extensions/LineHeight';
import { ListBackspaceHandler } from '../extensions/ListBackspaceHandler';

// 内联 debounce 实现
function debounce<T extends (...args: any[]) => any>(fn: T, delay: number) {
  let timer: ReturnType<typeof setTimeout>;
  return (...args: Parameters<T>) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

const docStore = useDocumentStore();
const activeDoc = computed(() => docStore.activeDoc);

const autoSave = debounce(async (content: any) => {
  if (!docStore.activeDocId) return;
  await docStore.updateDocument(docStore.activeDocId, { content });
}, 1500);

const editor = useEditor({
  extensions: [
    StarterKit,
    Placeholder.configure({ placeholder: '开始书写你的想法...' }),
    Underline,
    TextStyle,
    Color,
    Highlight.configure({ multicolor: true }),
    TextAlign.configure({ types: ['heading', 'paragraph'] }),
    FontFamily,
    FontSize,
    LineHeight,
    ListBackspaceHandler,
  ],
  content: activeDoc.value?.content ?? '',
  onUpdate({ editor }) {
    autoSave(editor.getJSON());
  },
  editorProps: {
    attributes: {
      class: 'prose prose-slate max-w-none focus:outline-none min-h-[60vh] text-slate-800',
    },
  },
});

watch(activeDoc, (doc) => {
  if (!editor.value) return;
  const newContent = doc?.content ?? '';
  const current = JSON.stringify(editor.value.getJSON());
  const next = JSON.stringify(newContent);
  if (current !== next) {
    editor.value.commands.setContent(newContent || '');
  }
});

const titleSave = debounce(async (title: string) => {
  if (!docStore.activeDocId) return;
  await docStore.updateDocument(docStore.activeDocId, { title });
}, 800);

const handleTitleInput = (e: Event) => {
  const target = e.target as HTMLInputElement;
  if (activeDoc.value) {
    const doc = docStore.documents.find(d => d._id === activeDoc.value?._id);
    if (doc) doc.title = target.value;
    titleSave(target.value);
  }
};

// ── 工具栏控制 ──────────────────────────────────────────────

const HEADING_OPTIONS = [
  { label: '正文', value: 0 },
  { label: '标题 1', value: 1 },
  { label: '标题 2', value: 2 },
  { label: '标题 3', value: 3 },
  { label: '标题 4', value: 4 },
];

const FONT_FAMILY_OPTIONS = [
  { label: '默认字体', value: '' },
  { label: '宋体', value: 'SimSun, serif' },
  { label: '黑体', value: 'SimHei, sans-serif' },
  { label: '楷体', value: 'KaiTi, cursive' },
  { label: '微软雅黑', value: 'Microsoft YaHei, sans-serif' },
  { label: 'Arial', value: 'Arial, sans-serif' },
  { label: 'Georgia', value: 'Georgia, serif' },
];

const FONT_SIZE_OPTIONS = ['12px', '14px', '16px', '18px', '20px', '24px', '28px', '32px', '36px', '48px'];

const LINE_HEIGHT_OPTIONS = [
  { label: '1.0', value: '1' },
  { label: '1.25', value: '1.25' },
  { label: '1.5', value: '1.5' },
  { label: '1.75', value: '1.75' },
  { label: '2.0', value: '2' },
  { label: '2.5', value: '2.5' },
];

const getHeadingValue = () => {
  if (!editor.value) return 0;
  for (let i = 1; i <= 4; i++) {
    if (editor.value.isActive('heading', { level: i })) return i;
  }
  return 0;
};

const setHeading = (e: Event) => {
  const val = Number((e.target as HTMLSelectElement).value);
  if (!editor.value) return;
  if (val === 0) {
    editor.value.chain().focus().setParagraph().run();
  } else {
    editor.value.chain().focus().toggleHeading({ level: val as 1|2|3|4 }).run();
  }
};

const setFontFamily = (e: Event) => {
  const val = (e.target as HTMLSelectElement).value;
  if (!editor.value) return;
  if (!val) {
    editor.value.chain().focus().unsetFontFamily().run();
  } else {
    editor.value.chain().focus().setFontFamily(val).run();
  }
};

const setFontSize = (e: Event) => {
  const val = (e.target as HTMLSelectElement).value;
  if (!editor.value) return;
  (editor.value as any).chain().focus().setFontSize(val).run();
};

const setLineHeight = (e: Event) => {
  const val = (e.target as HTMLSelectElement).value;
  if (!editor.value) return;
  (editor.value as any).chain().focus().setLineHeight(val).run();
};

const setColor = (e: Event) => {
  const val = (e.target as HTMLInputElement).value;
  (editor.value as any)?.chain().focus().setColor(val).run();
};

const setHighlight = (e: Event) => {
  const val = (e.target as HTMLInputElement).value;
  (editor.value as any)?.chain().focus().setHighlight({ color: val }).run();
};
</script>

<template>
  <div class="flex-1 flex flex-col h-screen overflow-hidden bg-white">
    <!-- 无文档占位 -->
    <div v-if="!activeDoc" class="flex-1 flex flex-col items-center justify-center text-slate-400 gap-4">
      <div class="text-6xl">✦</div>
      <p class="text-lg font-medium">选择或新建一篇文档，开始创作</p>
    </div>

    <template v-else>
      <!-- 顶部标题 -->
      <div class="px-16 pt-10 pb-3">
        <input
          :value="activeDoc.title"
          @input="handleTitleInput"
          class="w-full text-4xl font-bold text-slate-800 bg-transparent border-none outline-none placeholder:text-slate-300"
          placeholder="无标题文档"
        />
        <p class="text-xs text-slate-300 mt-2">自动保存中...</p>
      </div>

      <!-- ── 工具栏 ─────────────────────────────────────────── -->
      <div v-if="editor" class="flex items-center flex-wrap gap-x-1 gap-y-1 px-4 py-2 border-y border-slate-100 bg-slate-50/80 text-slate-600 text-xs">

        <!-- 标题级别 -->
        <select
          :value="getHeadingValue()"
          @change="setHeading"
          class="h-7 px-1.5 rounded border border-slate-200 bg-white text-slate-700 text-xs cursor-pointer focus:outline-none focus:border-indigo-400"
        >
          <option v-for="o in HEADING_OPTIONS" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>

        <span class="w-px h-5 bg-slate-200 mx-0.5"/>

        <!-- 字体 -->
        <select
          @change="setFontFamily"
          class="h-7 px-1.5 rounded border border-slate-200 bg-white text-slate-700 text-xs cursor-pointer focus:outline-none focus:border-indigo-400"
        >
          <option v-for="o in FONT_FAMILY_OPTIONS" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>

        <!-- 字号 -->
        <select
          @change="setFontSize"
          class="h-7 px-1.5 rounded border border-slate-200 bg-white text-slate-700 text-xs cursor-pointer focus:outline-none focus:border-indigo-400"
        >
          <option value="" disabled selected>字号</option>
          <option v-for="s in FONT_SIZE_OPTIONS" :key="s" :value="s">{{ s }}</option>
        </select>

        <span class="w-px h-5 bg-slate-200 mx-0.5"/>

        <!-- 加粗 -->
        <button
          @click="editor.chain().focus().toggleBold().run()"
          :class="editor.isActive('bold') ? 'bg-slate-200 text-slate-900' : 'hover:bg-slate-100'"
          class="w-7 h-7 rounded flex items-center justify-center font-bold transition-colors"
          title="加粗 Ctrl+B"
        >B</button>

        <!-- 斜体 -->
        <button
          @click="editor.chain().focus().toggleItalic().run()"
          :class="editor.isActive('italic') ? 'bg-slate-200 text-slate-900' : 'hover:bg-slate-100'"
          class="w-7 h-7 rounded flex items-center justify-center italic transition-colors"
          title="斜体 Ctrl+I"
        >I</button>

        <!-- 下划线 -->
        <button
          @click="editor.chain().focus().toggleUnderline().run()"
          :class="editor.isActive('underline') ? 'bg-slate-200 text-slate-900' : 'hover:bg-slate-100'"
          class="w-7 h-7 rounded flex items-center justify-center underline transition-colors"
          title="下划线 Ctrl+U"
        >U</button>

        <!-- 删除线 -->
        <button
          @click="editor.chain().focus().toggleStrike().run()"
          :class="editor.isActive('strike') ? 'bg-slate-200 text-slate-900' : 'hover:bg-slate-100'"
          class="w-7 h-7 rounded flex items-center justify-center line-through transition-colors"
          title="删除线"
        >S</button>

        <span class="w-px h-5 bg-slate-200 mx-0.5"/>

        <!-- 字体颜色 -->
        <label class="relative w-7 h-7 rounded flex items-center justify-center hover:bg-slate-100 cursor-pointer transition-colors" title="字体颜色">
          <span class="font-bold text-sm" :style="{ color: (editor.getAttributes('textStyle') as any).color || '#1e293b' }">A</span>
          <input type="color" class="absolute opacity-0 w-0 h-0" @input="setColor" />
        </label>

        <!-- 文本高亮 -->
        <label class="relative w-7 h-7 rounded flex items-center justify-center hover:bg-slate-100 cursor-pointer transition-colors" title="文本高亮">
          <span class="text-sm font-bold px-0.5 rounded" :style="{ backgroundColor: (editor.getAttributes('highlight') as any).color || '#fef08a' }">H</span>
          <input type="color" class="absolute opacity-0 w-0 h-0" @input="setHighlight" />
        </label>

        <span class="w-px h-5 bg-slate-200 mx-0.5"/>

        <!-- 无序列表 -->
        <button
          @click="editor.chain().focus().toggleBulletList().run()"
          :class="editor.isActive('bulletList') ? 'bg-slate-200 text-slate-900' : 'hover:bg-slate-100'"
          class="w-7 h-7 rounded flex items-center justify-center transition-colors"
          title="无序列表"
        >
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 10h16M4 14h16M4 18h16"/></svg>
        </button>

        <!-- 有序列表 -->
        <button
          @click="editor.chain().focus().toggleOrderedList().run()"
          :class="editor.isActive('orderedList') ? 'bg-slate-200 text-slate-900' : 'hover:bg-slate-100'"
          class="w-7 h-7 rounded flex items-center justify-center transition-colors"
          title="有序列表"
        >
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"/></svg>
        </button>

        <span class="w-px h-5 bg-slate-200 mx-0.5"/>

        <!-- 对齐方式 -->
        <button
          v-for="align in ['left','center','right','justify']"
          :key="align"
          @click="editor.chain().focus().setTextAlign(align).run()"
          :class="editor.isActive({ textAlign: align }) ? 'bg-slate-200 text-slate-900' : 'hover:bg-slate-100'"
          class="w-7 h-7 rounded flex items-center justify-center transition-colors"
          :title="{ left:'左对齐', center:'居中', right:'右对齐', justify:'两端对齐' }[align]"
        >
          <!-- Left -->
          <svg v-if="align==='left'" class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 10h10M4 14h16M4 18h10"/></svg>
          <!-- Center -->
          <svg v-else-if="align==='center'" class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M7 10h10M4 14h16M7 18h10"/></svg>
          <!-- Right -->
          <svg v-else-if="align==='right'" class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M10 10h10M4 14h16M10 18h10"/></svg>
          <!-- Justify -->
          <svg v-else class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 10h16M4 14h16M4 18h16"/></svg>
        </button>

        <span class="w-px h-5 bg-slate-200 mx-0.5"/>

        <!-- 行距 -->
        <select
          @change="setLineHeight"
          class="h-7 px-1.5 rounded border border-slate-200 bg-white text-slate-700 text-xs cursor-pointer focus:outline-none focus:border-indigo-400"
          title="行距"
        >
          <option value="" disabled selected>行距</option>
          <option v-for="o in LINE_HEIGHT_OPTIONS" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>

      </div>
      <!-- ── 工具栏 END ──────────────────────────────────────── -->

      <!-- 编辑器正文 -->
      <div class="flex-1 overflow-y-auto px-16 py-6">
        <EditorContent :editor="editor" />
      </div>
      <!-- 悬浮菜单 Bubble Menu -->
      <BubbleMenu
        v-if="editor"
        :editor="editor"
        :tippy-options="{ duration: 100, placement: 'top' }"
        class="flex items-center flex-wrap gap-0.5 px-2 py-1.5 bg-white border border-slate-200 shadow-xl rounded-lg text-slate-700 text-xs w-max max-w-lg"
      >
        <!-- 标题级别 -->
        <select
          :value="getHeadingValue()"
          @change="setHeading"
          class="h-6 px-1 mr-1 rounded border-none bg-transparent hover:bg-slate-100 text-slate-700 text-xs cursor-pointer focus:outline-none"
        >
          <option v-for="o in HEADING_OPTIONS" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>

        <span class="w-px h-4 bg-slate-200 mx-1"></span>

        <!-- 字号 -->
        <select
          @change="setFontSize"
          class="h-6 px-1 rounded border border-transparent bg-transparent hover:bg-slate-100 text-slate-700 text-xs cursor-pointer focus:outline-none"
        >
          <option value="" disabled selected>字号</option>
          <option v-for="s in FONT_SIZE_OPTIONS" :key="s" :value="s">{{ s }}</option>
        </select>

        <span class="w-px h-4 bg-slate-200 mx-1"></span>

        <!-- 文字修饰 -->
        <button @click="editor.chain().focus().toggleBold().run()" :class="editor.isActive('bold') ? 'bg-indigo-50 text-indigo-600' : 'hover:bg-slate-100'" class="w-6 h-6 rounded font-bold transition-colors">B</button>
        <button @click="editor.chain().focus().toggleItalic().run()" :class="editor.isActive('italic') ? 'bg-indigo-50 text-indigo-600' : 'hover:bg-slate-100'" class="w-6 h-6 rounded italic transition-colors">I</button>
        <button @click="editor.chain().focus().toggleUnderline().run()" :class="editor.isActive('underline') ? 'bg-indigo-50 text-indigo-600' : 'hover:bg-slate-100'" class="w-6 h-6 rounded underline transition-colors">U</button>
        <button @click="editor.chain().focus().toggleStrike().run()" :class="editor.isActive('strike') ? 'bg-indigo-50 text-indigo-600' : 'hover:bg-slate-100'" class="w-6 h-6 rounded line-through transition-colors">S</button>
        
        <span class="w-px h-4 bg-slate-200 mx-1"></span>

        <!-- 颜色拾取 -->
        <label class="relative w-6 h-6 rounded flex items-center justify-center hover:bg-slate-100 cursor-pointer transition-colors" title="字体颜色">
          <span class="font-bold text-[10px]" :style="{ color: (editor.getAttributes('textStyle') as any).color || '#1e293b' }">A</span>
          <input type="color" class="absolute opacity-0 w-0 h-0" @input="setColor" />
        </label>
        
        <label class="relative w-6 h-6 rounded flex items-center justify-center hover:bg-slate-100 cursor-pointer transition-colors" title="文本高亮">
          <span class="text-[10px] font-bold px-0.5 rounded" :style="{ backgroundColor: (editor.getAttributes('highlight') as any).color || '#fef08a' }">H</span>
          <input type="color" class="absolute opacity-0 w-0 h-0" @input="setHighlight" />
        </label>

        <span class="w-px h-4 bg-slate-200 mx-1"></span>

        <!-- 列表 -->
        <button @click="editor.chain().focus().toggleBulletList().run()" :class="editor.isActive('bulletList') ? 'bg-indigo-50 text-indigo-600' : 'hover:bg-slate-100'" class="w-6 h-6 rounded flex items-center justify-center transition-colors" title="无序列表">
          <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 10h16M4 14h16M4 18h16"/></svg>
        </button>
        <button @click="editor.chain().focus().toggleOrderedList().run()" :class="editor.isActive('orderedList') ? 'bg-indigo-50 text-indigo-600' : 'hover:bg-slate-100'" class="w-6 h-6 rounded flex items-center justify-center transition-colors" title="有序列表">
          <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"/></svg>
        </button>

        <span class="w-px h-4 bg-slate-200 mx-1"></span>

        <!-- 对齐方式 -->
        <button v-for="align in ['left','center','right','justify']" :key="align" @click="editor.chain().focus().setTextAlign(align).run()" :class="editor.isActive({ textAlign: align }) ? 'bg-indigo-50 text-indigo-600' : 'hover:bg-slate-100'" class="w-6 h-6 rounded flex items-center justify-center transition-colors">
          <svg v-if="align==='left'" class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 10h10M4 14h16M4 18h10"/></svg>
          <svg v-else-if="align==='center'" class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M7 10h10M4 14h16M7 18h10"/></svg>
          <svg v-else-if="align==='right'" class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M10 10h10M4 14h16M10 18h10"/></svg>
          <svg v-else class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 10h16M4 14h16M4 18h16"/></svg>
        </button>
      </BubbleMenu>

    </template>
  </div>
</template>

<style>
.tiptap p.is-editor-empty:first-child::before {
  content: attr(data-placeholder);
  float: left;
  color: #94a3b8;
  pointer-events: none;
  height: 0;
}
/* Tiptap 列表原生样式恢复 (因为 Tailwind 默认抹除了) */
.tiptap ul {
  list-style-type: disc !important;
  padding-left: 1.5rem !important;
  margin-top: 0.5rem !important;
  margin-bottom: 0.5rem !important;
}
.tiptap ol {
  list-style-type: decimal !important;
  padding-left: 1.5rem !important;
  margin-top: 0.5rem !important;
  margin-bottom: 0.5rem !important;
}
.tiptap li p {
  margin: 0;
}

/* 工具栏 select 去箭头美化 */
.toolbar-select {
  -webkit-appearance: none;
  appearance: none;
}
</style>
