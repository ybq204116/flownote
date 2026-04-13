import { Extension } from '@tiptap/core';

export const ListBackspaceHandler = Extension.create({
  name: 'listBackspaceHandler',

  addKeyboardShortcuts() {
    return {
      Backspace: () => {
        const { state, view } = this.editor;
        const { selection } = state;

        // 如果光标不是一个简单的闪烁点（说明框选了内容），走默认删除逻辑
        if (!selection.empty) {
          return false;
        }

        // 光标必须位于当前文本块的最开头
        if (selection.$head.parentOffset !== 0) {
          return false;
        }

        // 检查当前是否在列表项中
        const isActiveList = this.editor.isActive('listItem');
        if (!isActiveList) {
          return false;
        }

        // 核心：如果是列表项的最开头按退格，则将其脱离（Lift）列表变成普通段落，
        // 而不是直接拼接到上位元素（即默认的合并逻辑）
        return this.editor.commands.liftListItem('listItem');
      },
    };
  },
});
