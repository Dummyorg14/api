// =============================================================================
// src/shared/guards/tribe-throttler.guard.ts — Per-Tribe Rate Limiting
// =============================================================================
// Custom ThrottlerGuard that buckets rate-limit counters by **tribe ID**
// instead of by client IP.  This prevents a "noisy neighbor" tribe from
// exhausting the global rate-limit pool and starving other tribes.
//
// Tracker resolution order:
//  1. `req.user.tribeId`           (verified JWT claim — cannot be spoofed)
//  2. `x-tribe-id` request header  (unauthenticated endpoints only, e.g. login)
//  3. Client IP                    (anonymous / unauthenticated fallback)
// =============================================================================

import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

@Injectable()
export class TribeThrottlerGuard extends ThrottlerGuard {
  /**
   * Return a unique key that the throttler uses to bucket request counts.
   * By keying on the tribe ID we isolate each tribe's rate-limit pool.
   */
  protected async getTracker(req: Record<string, any>): Promise<string> {
    // 1. tribeId claim from the verified JWT (set by JwtAuthGuard → req.user).
    //    This is the authoritative source — cannot be spoofed by an external caller.
    const user = req.user as Record<string, any> | undefined;
    if (user?.tribeId) return String(user.tribeId);

    // 2. x-tribe-id header — only trusted for unauthenticated endpoints (e.g. login)
    //    where req.user is not yet populated.  Authenticated requests always use the
    //    verified JWT claim above so this header cannot be used to spoof quota.
    const headerTribeId = req.headers?.['x-tribe-id'];
    if (headerTribeId) return String(headerTribeId);

    // 3. Fallback to IP for anonymous callers with no tribe context
    return req.ip ?? req.connection?.remoteAddress ?? 'unknown';
  }
}
