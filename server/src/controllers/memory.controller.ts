import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  addMemoryComment,
  createMemory,
  deleteMemory,
  deleteMemoryComment,
  getMemory,
  listMemories,
  memoryInputSchema,
  memoryUpdateSchema,
  setMemoryReaction,
  updateMemory,
} from '../services/memory.service.js';

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid memory id.');
const listQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  mood: z.string().trim().max(40).optional(),
  visibility: z.enum(['private', 'shared']).optional(),
  sort: z.enum(['newest', 'oldest']).default('newest'),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
});
const reactionSchema = z.object({ emoji: z.enum(['♥', '🥹', '😂', '✨', '🔥', '😭']).nullable() });
const commentSchema = z.object({ text: z.string().trim().min(1).max(600) });

export async function list(request: Request, response: Response): Promise<void> {
  response.status(200).json(await listMemories(request.auth!.coupleId, request.auth!.userId, listQuerySchema.parse(request.query)));
}
export async function getOne(request: Request, response: Response): Promise<void> {
  response.status(200).json({ memory: await getMemory(request.auth!.coupleId, request.auth!.userId, objectIdSchema.parse(request.params.id)) });
}
export async function create(request: Request, response: Response): Promise<void> {
  response.status(201).json({ memory: await createMemory(request.auth!.coupleId, request.auth!.userId, memoryInputSchema.parse(request.body)) });
}
export async function update(request: Request, response: Response): Promise<void> {
  response.status(200).json({ memory: await updateMemory(request.auth!.coupleId, request.auth!.userId, objectIdSchema.parse(request.params.id), memoryUpdateSchema.parse(request.body)) });
}
export async function remove(request: Request, response: Response): Promise<void> {
  await deleteMemory(request.auth!.coupleId, request.auth!.userId, objectIdSchema.parse(request.params.id));
  response.status(204).send();
}
export async function react(request: Request, response: Response): Promise<void> {
  const input = reactionSchema.parse(request.body);
  response.status(200).json({ memory: await setMemoryReaction(request.auth!.coupleId, request.auth!.userId, objectIdSchema.parse(request.params.id), input.emoji) });
}
export async function comment(request: Request, response: Response): Promise<void> {
  const input = commentSchema.parse(request.body);
  response.status(201).json({ memory: await addMemoryComment(request.auth!.coupleId, request.auth!.userId, objectIdSchema.parse(request.params.id), input.text) });
}
export async function removeComment(request: Request, response: Response): Promise<void> {
  response.status(200).json({ memory: await deleteMemoryComment(request.auth!.coupleId, request.auth!.userId, objectIdSchema.parse(request.params.id), objectIdSchema.parse(request.params.commentId)) });
}
