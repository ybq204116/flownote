import express from 'express';
import Document from '../models/Document';
import { protect, AuthRequest } from '../middleware/auth';

const router = express.Router();

// 所有文档路由均需要登录
router.use(protect as any);

// 获取当前用户的全部文档（扁平列表，前端负责组织树状）
router.get('/', async (req: AuthRequest, res) => {
  try {
    const docs = await Document.find({ owner: req.userId }).sort({ order: 1, createdAt: 1 });
    res.json(docs);
  } catch {
    res.status(500).json({ message: '服务器错误' });
  }
});

// 新建文档
router.post('/', async (req: AuthRequest, res) => {
  try {
    const { title, parentId } = req.body;
    // 计算同级最大 order，保证排在末尾
    const siblings = await Document.find({ owner: req.userId, parentId: parentId || null });
    const order = siblings.length;
    const doc = await Document.create({
      title: title || '无标题文档',
      owner: req.userId,
      parentId: parentId || null,
      order,
    });
    res.status(201).json(doc);
  } catch {
    res.status(500).json({ message: '服务器错误' });
  }
});

// 更新文档（标题 / 内容）
router.put('/:id', async (req: AuthRequest, res) => {
  try {
    const doc = await Document.findOneAndUpdate(
      { _id: req.params.id, owner: req.userId },
      { $set: req.body },
      { new: true }
    );
    if (!doc) return res.status(404).json({ message: '文档不存在' });
    res.json(doc);
  } catch {
    res.status(500).json({ message: '服务器错误' });
  }
});

// 删除文档（递归删除所有子文档）
router.delete('/:id', async (req: AuthRequest, res) => {
  try {
    const deleteRecursive = async (docId: string) => {
      const children = await Document.find({ parentId: docId });
      for (const child of children) {
        await deleteRecursive(child._id.toString());
      }
      await Document.findByIdAndDelete(docId);
    };
    const doc = await Document.findOne({ _id: req.params.id, owner: req.userId });
    if (!doc) return res.status(404).json({ message: '文档不存在' });
    await deleteRecursive(req.params.id);
    res.json({ message: '删除成功' });
  } catch {
    res.status(500).json({ message: '服务器错误' });
  }
});

export default router;
