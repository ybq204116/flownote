import { defineStore } from 'pinia';
import http from '../api/http';

export interface Document {
  _id: string;
  title: string;
  content: any;
  parentId: string | null;
  order: number;
  createdAt: string;
}

interface TreeNode extends Document {
  children: TreeNode[];
}

function buildTree(docs: Document[], parentId: string | null = null): TreeNode[] {
  return docs
    .filter((d) => (d.parentId ?? null) === parentId)
    .sort((a, b) => a.order - b.order)
    .map((d) => ({ ...d, children: buildTree(docs, d._id) }));
}

export const useDocumentStore = defineStore('document', {
  state: () => ({
    documents: [] as Document[],
    activeDocId: null as string | null,
  }),
  getters: {
    documentTree: (state) => buildTree(state.documents),
    activeDoc: (state) => state.documents.find((d) => d._id === state.activeDocId) ?? null,
  },
  actions: {
    async fetchDocuments() {
      const { data } = await http.get<Document[]>('/api/documents');
      this.documents = data;
    },
    async createDocument(parentId?: string) {
      const { data } = await http.post<Document>('/api/documents', { parentId: parentId ?? null });
      this.documents.push(data);
      this.activeDocId = data._id;
      return data;
    },
    async updateDocument(id: string, payload: Partial<Document>) {
      const { data } = await http.put<Document>(`/api/documents/${id}`, payload);
      const idx = this.documents.findIndex((d) => d._id === id);
      if (idx !== -1) this.documents[idx] = data;
    },
    async deleteDocument(id: string) {
      await http.delete(`/api/documents/${id}`);
      // 同时删除本地所有属于该父节点的子文档（递归收集）
      const collect = (docId: string): string[] => {
        const children = this.documents.filter((d) => d.parentId === docId).map((d) => d._id);
        return [docId, ...children.flatMap(collect)];
      };
      const toDelete = new Set(collect(id));
      this.documents = this.documents.filter((d) => !toDelete.has(d._id));
      if (this.activeDocId && toDelete.has(this.activeDocId)) {
        this.activeDocId = this.documents[0]?._id ?? null;
      }
    },
    setActiveDoc(id: string) {
      this.activeDocId = id;
    },
  },
});
