import { Router, Response } from 'express';
import jwt from 'jsonwebtoken';
import type ms from 'ms';
import User from '../models/User';
import { env } from '../config/env';
import { authenticate } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { AuthRequest, JwtPayload } from '../types';

const router = Router();

const msToStringValue = (str: string): ms.StringValue => str as ms.StringValue;

const generateTokens = (payload: JwtPayload) => {
  const accessToken = jwt.sign(payload, env.jwtSecret, {
    expiresIn: msToStringValue(env.jwtExpiresIn),
  } as jwt.SignOptions);
  const refreshToken = jwt.sign(payload, env.jwtRefreshSecret, {
    expiresIn: msToStringValue(env.jwtRefreshExpiresIn),
  } as jwt.SignOptions);
  return { accessToken, refreshToken };
};

router.post('/register', async (req, res: Response, next) => {
  try {
    const { name, email, password } = req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      throw new AppError('Email already registered', 409);
    }

    const user = await User.create({ name, email, password });
    const payload: JwtPayload = {
      userId: user._id.toString(),
      email: user.email,
      role: user.role,
    };

    const tokens = generateTokens(payload);

    res.cookie('refreshToken', tokens.refreshToken, {
      httpOnly: true,
      secure: env.nodeEnv === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.status(201).json({
      message: 'User registered successfully',
      user: { id: user._id.toString(), name: user.name, email: user.email, role: user.role },
      accessToken: tokens.accessToken,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/login', async (req, res: Response, next) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      throw new AppError('Invalid email or password', 401);
    }

    const payload: JwtPayload = {
      userId: user._id.toString(),
      email: user.email,
      role: user.role,
    };

    const tokens = generateTokens(payload);

    res.cookie('refreshToken', tokens.refreshToken, {
      httpOnly: true,
      secure: env.nodeEnv === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.json({
      message: 'Logged in successfully',
      user: { id: user._id.toString(), name: user.name, email: user.email, role: user.role },
      accessToken: tokens.accessToken,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/refresh', async (req, res: Response, next) => {
  try {
    const token = req.cookies?.refreshToken;
    if (!token) {
      throw new AppError('No refresh token', 401);
    }

    const decoded = jwt.verify(token, env.jwtRefreshSecret) as JwtPayload;
    const user = await User.findById(decoded.userId);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    const payload: JwtPayload = {
      userId: user._id.toString(),
      email: user.email,
      role: user.role,
    };

    const tokens = generateTokens(payload);

    res.cookie('refreshToken', tokens.refreshToken, {
      httpOnly: true,
      secure: env.nodeEnv === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.json({ accessToken: tokens.accessToken });
  } catch (error) {
    next(error);
  }
});

router.post('/logout', (_req, res: Response) => {
  res.clearCookie('refreshToken', {
    httpOnly: true,
    secure: env.nodeEnv === 'production',
    sameSite: 'strict',
  });
  res.json({ message: 'Logged out successfully' });
});

router.get('/me', authenticate, async (req: AuthRequest, res: Response, next) => {
  try {
    const user = await User.findById(req.user!.userId);
    if (!user) {
      throw new AppError('User not found', 404);
    }
    res.json({
      user: { id: user._id.toString(), name: user.name, email: user.email, role: user.role },
    });
  } catch (error) {
    next(error);
  }
});

export default router;
