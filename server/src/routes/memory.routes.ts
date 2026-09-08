import { Router } from 'express';
import { comment, create, getOne, list, react, remove, removeComment, update } from '../controllers/memory.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

export const memoryRouter = Router();
memoryRouter.use(requireAuth);
memoryRouter.get('/', list);
memoryRouter.get('/:id', getOne);
memoryRouter.post('/', create);
memoryRouter.put('/:id', update);
memoryRouter.delete('/:id', remove);
memoryRouter.post('/:id/reaction', react);
memoryRouter.post('/:id/comments', comment);
memoryRouter.delete('/:id/comments/:commentId', removeComment);
