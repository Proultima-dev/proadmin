import { Router, Response } from 'express';
import User from '../models/User';
import { authenticate, authorize } from '../middleware/auth';
import { AuthRequest } from '../types';
import { AppError } from '../middleware/errorHandler';

const router = Router();

router.get(
  '/',
  authenticate,
  authorize('admin'),
  async (_req, res: Response, next) => {
    try {
      const users = await User.find().select('-password');
      res.json({ users });
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/:id',
  authenticate,
  async (req: AuthRequest, res: Response, next) => {
    try {
      const user = await User.findById(req.params.id).select('-password');
      if (!user) {
        throw new AppError('User not found', 404);
      }
      res.json({ user });
    } catch (error) {
      next(error);
    }
  }
);

router.patch(
  '/:id/role',
  authenticate,
  authorize('admin'),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const { role } = req.body;
      if (!['admin', 'user'].includes(role)) {
        throw new AppError('Invalid role', 400);
      }

      const user = await User.findByIdAndUpdate(
        req.params.id,
        { role },
        { new: true }
      ).select('-password');

      if (!user) {
        throw new AppError('User not found', 404);
      }

      res.json({ user });
    } catch (error) {
      next(error);
    }
  }
);

router.delete(
  '/:id',
  authenticate,
  authorize('admin'),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const user = await User.findByIdAndDelete(req.params.id);
      if (!user) {
        throw new AppError('User not found', 404);
      }
      res.json({ message: 'User deleted successfully' });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
