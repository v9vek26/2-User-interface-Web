import type { Request, Response } from 'express';
import { getDashboardOverview, getOnThisDay, getRandomMemory } from '../services/dashboard.service.js';

export async function dashboardOverview(request: Request, response: Response): Promise<void> {
  response.status(200).json(await getDashboardOverview(request.auth!.coupleId, request.auth!.userId));
}

export async function randomMemory(request: Request, response: Response): Promise<void> {
  response.status(200).json(await getRandomMemory(request.auth!.coupleId, request.auth!.userId));
}

export async function onThisDay(request: Request, response: Response): Promise<void> {
  response.status(200).json(await getOnThisDay(request.auth!.coupleId, request.auth!.userId, new Date()));
}
