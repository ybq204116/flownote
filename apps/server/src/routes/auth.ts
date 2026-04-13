import express from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/User';

const router = express.Router();

const generateToken = (id: string) => {
  return jwt.sign({ id }, process.env.JWT_SECRET || 'flow_note_secret_key', {
    expiresIn: '30d',
  });
};

router.post('/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;

    // 基础验证逻辑
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const passwordRegex = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[@$!%*#?&])[A-Za-z\d@$!%*#?&]{8,}$/;

    if (!emailRegex.test(email)) {
      return res.status(400).json({ message: '请输入有效的邮箱地址' });
    }
    if (!passwordRegex.test(password)) {
      return res.status(400).json({ message: '密码需至少8位，包含字母、数字及特殊字符' });
    }

    const userExists = await User.findOne({ $or: [{ username }, { email }] });
    if (userExists) {
      return res.status(400).json({ message: '用户名或邮箱已存在' });
    }
    const user = await User.create({ username, email, password });
    if (user) {
      res.status(201).json({
        _id: user._id,
        username: user.username,
        email: user.email,
        token: generateToken(user._id.toString()),
      });
    } else {
      res.status(400).json({ message: '无效的用户数据' });
    }
  } catch (error) {
    res.status(500).json({ message: '服务器内部错误' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    // 兼容邮箱或者用户名两种方式登录
    const user = await User.findOne({ 
      $or: [{ username: username }, { email: username }] 
    });

    if (user && (await (user as any).matchPassword(password))) {
      res.json({
        _id: user._id,
        username: user.username,
        email: (user as any).email,
        token: generateToken(user._id.toString()),
      });
    } else {
      res.status(401).json({ message: '用户名或密码错误' });
    }
  } catch (error) {
    res.status(500).json({ message: '服务器内部错误' });
  }
});

export default router;
