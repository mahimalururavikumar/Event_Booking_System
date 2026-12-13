import { NextFunction, Request, Response } from 'express';
import { EventService } from '../services/eventService';
import {
  AddSeatsBody,
  CreateEventBody,
  SearchEventsQuery,
  UpdateEventBody,
} from '../validators/eventSchemas';

export class EventController {
  constructor(private readonly eventService: EventService) {}

  listUpcoming = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const events = await this.eventService.listUpcoming();
      res.status(200).json({ events });
    } catch (err) {
      next(err);
    }
  };

  search = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const filters = (req.validatedQuery ?? {}) as SearchEventsQuery;
      const events = await this.eventService.search(filters);
      res.status(200).json({ events });
    } catch (err) {
      next(err);
    }
  };

  create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const body = req.body as CreateEventBody;
      const event = await this.eventService.create(body);
      res.status(201).json({ event });
    } catch (err) {
      next(err);
    }
  };

  update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = String(req.params.id);
      const body = req.body as UpdateEventBody;
      const event = await this.eventService.update(id, body);
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  };

  delete = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = String(req.params.id);
      await this.eventService.delete(id);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  };

  addSeats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = String(req.params.id);
      const { seats } = req.body as AddSeatsBody;
      const event = await this.eventService.addSeats(id, seats);
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  };
}
