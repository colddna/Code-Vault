import type { Response } from 'express';
import type { Reply } from './vaultReads.js';

/** Sends a Reply from the shared read queries: its status and its JSON. */
export function send(res: Response, reply: Reply) {
  res.status(reply.status).json(reply.body);
}
