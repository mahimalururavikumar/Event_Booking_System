import { NextFunction, Request, Response } from 'express';
import { EventService } from '../services/eventService';
import { CreateEventBody } from '../validators/eventSchemas';

export class EventController {
  constructor(private readonly eventService: EventService) {}

  create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const body = req.body as CreateEventBody;
      const event = await this.eventService.create(body);
      res.status(201).json({ event });
    } catch (err) {
      next(err);
    }
  };
}
