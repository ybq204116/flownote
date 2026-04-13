import mongoose from 'mongoose';

const documentSchema = new mongoose.Schema({
  title: { type: String, default: '无标题文档' },
  content: { type: mongoose.Schema.Types.Mixed, default: null },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  parentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', default: null },
  order: { type: Number, default: 0 },
}, { timestamps: true });

const Document = mongoose.model('Document', documentSchema);
export default Document;
