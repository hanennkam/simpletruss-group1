import { Router } from 'express';
import { userController } from '../controllers/user.controller.ts';

export const userRouter = Router();
userRouter.get('/', userController.list);
